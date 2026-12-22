/**
 * TutorPilot Secure Gemini Edge Proxy, Per-User Key Vault & Governance Gatekeeper
 * Cloudflare Pages Function: POST /api/ai
 */

import { handleOptions, jsonResponse, buildCorsHeaders } from './_lib/cors.js';
import { requireTutorAuth, getPlatformSettings, hasActivePlanAccess } from './_lib/auth.js';
import { reconcileTutorBillingState } from './_lib/reconcile_billing.js';
import { decryptSecret } from './_lib/crypto.js';

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-3-flash-preview',
  'gemini-3.1-pro-preview',
  'gemini-pro-latest',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite'
]);

const PRO_MODELS = new Set([
  'gemini-3.1-pro-preview',
  'gemini-pro-latest',
  'gemini-2.5-pro'
]);

const isolateDailyUsage = new Map();
const isolateTurnState = new Map();
const MAX_TURN_CONTINUATION_STEPS = 5;
const TURN_STATE_TTL_SECONDS = 300;
let platformKeyCursor = 0;

function collectPlatformGeminiKeys(env) {
  if (!env || typeof env !== 'object') return [];
  const rawList = [
    env.GEMINI_API_KEY,
    env.GEMINI_API_KEY_2,
    env.GEMINI_API_KEY_3,
    env.GEMINI_API_KEY_4,
    env.GEMINI_API_KEY_5,
    ...String(env.GEMINI_API_KEYS || '').split(',')
  ];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const clean = String(item || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function getUtcDateKey() {
  return new Date().toISOString().slice(0, 10);
}

async function checkAndIncrementQuota(userId, isProModel, maxDaily, maxProDaily, env) {
  const today = getUtcDateKey();
  const baseKey = `ai_usage:${today}:${userId}`;
  const proKey = `ai_pro:${today}:${userId}`;

  if (env.APP_KV && typeof env.APP_KV.get === 'function') {
    const currentCount = parseInt((await env.APP_KV.get(baseKey)) || '0', 10) || 0;
    if (currentCount >= maxDaily) {
      return { allowed: false, reason: `Daily AI limit (${maxDaily} requests) reached. Add your own Gemini API key in Settings for unlimited personal quota.` };
    }
    if (isProModel) {
      const currentPro = parseInt((await env.APP_KV.get(proKey)) || '0', 10) || 0;
      if (currentPro >= maxProDaily) {
        return { allowed: false, reason: `Daily Deep Pro limit (${maxProDaily} requests) reached. Switch to Standard mode or add your own Gemini API key in Settings.` };
      }
      await env.APP_KV.put(proKey, String(currentPro + 1), { expirationTtl: 95000 });
    }
    await env.APP_KV.put(baseKey, String(currentCount + 1), { expirationTtl: 95000 });
    return { allowed: true, remaining: Math.max(0, maxDaily - (currentCount + 1)) };
  }

  const entry = isolateDailyUsage.get(baseKey) || { total: 0, pro: 0 };
  if (entry.total >= maxDaily) {
    return { allowed: false, reason: `Daily AI limit (${maxDaily} requests) reached for today.` };
  }
  if (isProModel && entry.pro >= maxProDaily) {
    return { allowed: false, reason: `Daily Deep Pro limit (${maxProDaily} requests) reached; switch to Standard mode.` };
  }
  entry.total += 1;
  if (isProModel) entry.pro += 1;
  isolateDailyUsage.set(baseKey, entry);
  return { allowed: true, remaining: Math.max(0, maxDaily - entry.total) };
}

function isValidTurnId(raw) {
  return typeof raw === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(raw.trim());
}

async function loadTurnRecord(turnKey, env) {
  if (env.APP_KV && typeof env.APP_KV.get === 'function') {
    const raw = await env.APP_KV.get(turnKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.expiresAt && Date.now() > Number(parsed.expiresAt)) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }
  const rec = isolateTurnState.get(turnKey) || null;
  if (rec && rec.expiresAt && Date.now() > Number(rec.expiresAt)) {
    isolateTurnState.delete(turnKey);
    return null;
  }
  return rec;
}

async function saveTurnRecord(turnKey, record, env) {
  const payload = {
    ...record,
    expiresAt: record.expiresAt || (Date.now() + TURN_STATE_TTL_SECONDS * 1000)
  };
  if (env.APP_KV && typeof env.APP_KV.put === 'function') {
    await env.APP_KV.put(turnKey, JSON.stringify(payload), { expirationTtl: TURN_STATE_TTL_SECONDS });
    return;
  }
  isolateTurnState.set(turnKey, payload);
}

async function evaluateTurnAwareQuota({
  userId,
  isProModel,
  maxDaily,
  maxProDaily,
  turnId,
  stepIndex,
  enforceDailyQuota,
  env
}) {
  const hasExplicitStep = stepIndex !== undefined && stepIndex !== null && stepIndex !== '';
  const stepNum = hasExplicitStep ? Number(stepIndex) : 0;
  if (!Number.isInteger(stepNum) || stepNum < 0) {
    return { allowed: false, status: 400, reason: 'Invalid stepIndex parameter.' };
  }
  if (stepNum > MAX_TURN_CONTINUATION_STEPS) {
    return {
      allowed: false,
      status: 429,
      turnStepLimitExceeded: true,
      reason: `Maximum multi-step tool depth (${MAX_TURN_CONTINUATION_STEPS} steps) exceeded for this turn.`
    };
  }

  const cleanTurnId = String(turnId || '').trim();
  const hasTurn = isValidTurnId(cleanTurnId);
  const turnKey = hasTurn ? `ai_turn:${userId}:${cleanTurnId}` : '';

  if (stepNum === 0) {
    let remaining = 'custom';
    if (enforceDailyQuota) {
      const quota = await checkAndIncrementQuota(userId, isProModel, maxDaily, maxProDaily, env);
      if (!quota.allowed) {
        return { allowed: false, status: 429, quotaExceeded: true, reason: quota.reason };
      }
      remaining = quota.remaining;
    }
    if (hasTurn) {
      await saveTurnRecord(turnKey, {
        userId,
        isPro: Boolean(isProModel),
        continuationsUsed: 0,
        remaining,
        expiresAt: Date.now() + TURN_STATE_TTL_SECONDS * 1000
      }, env);
    }
    return { allowed: true, remaining, chargedQuota: enforceDailyQuota };
  }

  // Continuation step (stepIndex 1..5): must reference an active turnId registered at stepIndex === 0 by this userId
  if (!hasTurn) {
    return {
      allowed: false,
      status: 400,
      reason: 'A valid turnId is required for multi-step continuation requests.'
    };
  }
  const record = await loadTurnRecord(turnKey, env);
  if (!record || record.userId !== userId) {
    return {
      allowed: false,
      status: 429,
      turnStepLimitExceeded: true,
      reason: 'AI turn expired or unrecognized turnId. Start a new prompt.'
    };
  }
  if (isProModel && !record.isPro) {
    return {
      allowed: false,
      status: 403,
      proRestricted: true,
      reason: 'Model tier cannot be escalated to Deep Pro mid-turn.'
    };
  }
  const used = Number(record.continuationsUsed || 0);
  if (used >= MAX_TURN_CONTINUATION_STEPS) {
    return {
      allowed: false,
      status: 429,
      turnStepLimitExceeded: true,
      reason: `Maximum multi-step tool continuations (${MAX_TURN_CONTINUATION_STEPS}) reached for this turn.`
    };
  }

  await saveTurnRecord(turnKey, {
    ...record,
    continuationsUsed: used + 1
  }, env);

  return {
    allowed: true,
    remaining: record.remaining !== undefined ? record.remaining : 'custom',
    chargedQuota: false
  };
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const clientRole = (request.headers.get('X-TutorPilot-Role') || '').toLowerCase().trim();
  if (clientRole === 'student_portal') {
    return jsonResponse({ error: 'Student portal accounts are not permitted to invoke Tutor AI.' }, 403, request, env);
  }

  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;
  const db = env.DB;

  const settings = await getPlatformSettings(db);
  if (settings.global_ai_enabled === false && user.role !== 'super_admin') {
    return jsonResponse({ error: 'Platform AI is temporarily paused by administrator.' }, 503, request, env);
  }

  const billingState = await reconcileTutorBillingState(db, env, user.id, user).catch(() => null);
  const planOk = billingState ? (billingState.accessMode !== 'read_only') : hasActivePlanAccess(user);
  if (!planOk) {
    return jsonResponse({
      error: 'Your workspace is in Read-Only Mode. Past notes and courses remain visible. Reactivate your subscription (or reach 5 active paying students) to resume AI.',
      code: 'SUBSCRIPTION_READ_ONLY',
      readOnly: true
    }, 402, request, env);
  }

  if (!user.ai_enabled) {
    return jsonResponse({ error: 'AI features are disabled on your account. Contact administrator or check Settings.' }, 403, request, env);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400, request, env);
  }

  const requestedModel = String((body && body.model) || 'gemini-3-flash-preview').trim();
  const model = ALLOWED_GEMINI_MODELS.has(requestedModel) ? requestedModel : 'gemini-3-flash-preview';
  const isProModel = PRO_MODELS.has(model);

  const customKeyRow = await db.prepare('SELECT encrypted_key_b64, iv_b64 FROM user_api_keys WHERE user_id = ?').bind(user.id).first();
  let customKeyPlain = '';
  if (customKeyRow && customKeyRow.encrypted_key_b64 && customKeyRow.iv_b64 && env.API_KEY_ENCRYPTION_SECRET) {
    try {
      customKeyPlain = await decryptSecret(customKeyRow.encrypted_key_b64, customKeyRow.iv_b64, env.API_KEY_ENCRYPTION_SECRET);
    } catch (e) {
      console.error('Custom key decrypt failure:', e);
    }
  }

  const hasCustomKey = !!customKeyPlain;
  const platformKeys = collectPlatformGeminiKeys(env);
  const platformKey = platformKeys[0] || '';

  // Only allow Deep Pro model on shared platform key if user tier is 'pro' or user is super_admin (own custom key can always choose any allowed model)
  if (isProModel && !hasCustomKey && user.role !== 'super_admin' && user.ai_tier_access !== 'pro') {
    return jsonResponse({
      error: 'Deep Pro models require Pro AI access or your own custom Gemini API key in Settings.',
      proRestricted: true
    }, 403, request, env);
  }

  let usingCustomKey = false;
  if (hasCustomKey) {
    usingCustomKey = true;
  } else if (platformKeys.length === 0) {
    return jsonResponse({
      error: 'No Gemini API key configured yet. Add your own free Google AI Studio key inside Settings -> AI Assistant, or wait for administrator key setup.',
      needsApiKey: true
    }, 503, request, env);
  }

  const turnId = body && body.turnId !== undefined ? String(body.turnId || '').trim() : '';
  const stepIndex = body && body.stepIndex !== undefined ? body.stepIndex : 0;

  let remainingQuota = 'custom';
  let chargedQuotaUnit = false;
  if (!usingCustomKey) {
    const defaultDaily = user.role === 'super_admin' ? 500 : (Number(settings.default_ai_daily_limit) || 25);
    const defaultProDaily = user.role === 'super_admin' ? 100 : (Number(settings.default_ai_pro_daily_limit) || 3);
    const userDailyCap = user.ai_daily_limit != null ? Number(user.ai_daily_limit) : defaultDaily;
    const userProCap = user.ai_pro_daily_limit != null ? Number(user.ai_pro_daily_limit) : defaultProDaily;

    const quota = await evaluateTurnAwareQuota({
      userId: user.id,
      isProModel,
      maxDaily: userDailyCap,
      maxProDaily: userProCap,
      turnId,
      stepIndex,
      enforceDailyQuota: true,
      env
    });
    if (!quota.allowed) {
      return jsonResponse({
        error: quota.reason,
        ...(quota.quotaExceeded ? { quotaExceeded: true } : {}),
        ...(quota.turnStepLimitExceeded ? { turnStepLimitExceeded: true } : {}),
        ...(quota.proRestricted ? { proRestricted: true } : {})
      }, quota.status || 429, request, env);
    }
    remainingQuota = String(quota.remaining);
    chargedQuotaUnit = Boolean(quota.chargedQuota);
  } else if (user.ai_daily_limit != null) {
    // Honor explicit admin cap even on assigned custom keys if admin set one
    const userDailyCap = Number(user.ai_daily_limit);
    const userProCap = user.ai_pro_daily_limit != null ? Number(user.ai_pro_daily_limit) : userDailyCap;
    const quota = await evaluateTurnAwareQuota({
      userId: user.id,
      isProModel,
      maxDaily: userDailyCap,
      maxProDaily: userProCap,
      turnId,
      stepIndex,
      enforceDailyQuota: true,
      env
    });
    if (!quota.allowed) {
      return jsonResponse({
        error: quota.reason,
        ...(quota.quotaExceeded ? { quotaExceeded: true } : {}),
        ...(quota.turnStepLimitExceeded ? { turnStepLimitExceeded: true } : {}),
        ...(quota.proRestricted ? { proRestricted: true } : {})
      }, quota.status || 429, request, env);
    }
    remainingQuota = String(quota.remaining);
    chargedQuotaUnit = Boolean(quota.chargedQuota);
  } else {
    // Personal unrestricted custom key: still enforce stepIndex <= 5 turn loop safety cap
    const stepGuard = await evaluateTurnAwareQuota({
      userId: user.id,
      isProModel,
      maxDaily: Number.MAX_SAFE_INTEGER,
      maxProDaily: Number.MAX_SAFE_INTEGER,
      turnId,
      stepIndex,
      enforceDailyQuota: false,
      env
    });
    if (!stepGuard.allowed) {
      return jsonResponse({
        error: stepGuard.reason,
        ...(stepGuard.turnStepLimitExceeded ? { turnStepLimitExceeded: true } : {}),
        ...(stepGuard.proRestricted ? { proRestricted: true } : {})
      }, stepGuard.status || 429, request, env);
    }
    chargedQuotaUnit = Number(stepIndex || 0) === 0;
  }

  const geminiPayload = body && body.payload && typeof body.payload === 'object' ? body.payload : {};
  const callUpstream = async (keyToUse) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(keyToUse)}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiPayload)
    });
  };

  try {
    // Rotate starting platform key across requests so traffic distributes evenly when backup keys exist
    const rotatedPlatformKeys = [];
    if (platformKeys.length > 0) {
      const startIdx = platformKeyCursor % platformKeys.length;
      platformKeyCursor = (platformKeyCursor + 1) % 1000000;
      for (let i = 0; i < platformKeys.length; i++) {
        rotatedPlatformKeys.push(platformKeys[(startIdx + i) % platformKeys.length]);
      }
    }

    let upstream = null;
    if (usingCustomKey) {
      upstream = await callUpstream(customKeyPlain);
      const shouldFailoverToPlatform = !upstream.ok &&
        (upstream.status === 429 || upstream.status === 503 || upstream.status === 401 || upstream.status === 403) &&
        (user.ai_allow_platform_fallback || user.role === 'super_admin') &&
        rotatedPlatformKeys.length > 0;
      if (shouldFailoverToPlatform) {
        const fallbackDaily = user.role === 'super_admin' ? 500 : (Number(settings.default_ai_daily_limit) || 25);
        const fallbackProDaily = user.role === 'super_admin' ? 100 : (Number(settings.default_ai_pro_daily_limit) || 3);
        const q = await checkAndIncrementQuota(user.id, isProModel, fallbackDaily, fallbackProDaily, env);
        if (q.allowed) {
          usingCustomKey = false;
          remainingQuota = String(q.remaining);
          for (let i = 0; i < rotatedPlatformKeys.length; i++) {
            upstream = await callUpstream(rotatedPlatformKeys[i]);
            if (upstream.ok || ![429, 503, 500, 502].includes(upstream.status)) break;
          }
        }
      }
    } else {
      for (let i = 0; i < rotatedPlatformKeys.length; i++) {
        upstream = await callUpstream(rotatedPlatformKeys[i]);
        if (upstream.ok || ![429, 503, 500, 502].includes(upstream.status)) break;
      }
    }

    if (chargedQuotaUnit) {
      const todayUtc = getUtcDateKey();
      const nowIso = new Date().toISOString();
      await db.prepare(
        `INSERT INTO ai_usage_daily (user_id, date_utc, standard_count, pro_count, used_custom_key_count, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, date_utc) DO UPDATE SET
           standard_count = standard_count + excluded.standard_count,
           pro_count = pro_count + excluded.pro_count,
           used_custom_key_count = used_custom_key_count + excluded.used_custom_key_count,
           updated_at = excluded.updated_at`
      ).bind(
        user.id,
        todayUtc,
        isProModel ? 0 : 1,
        isProModel ? 1 : 0,
        usingCustomKey ? 1 : 0,
        nowIso
      ).run().catch(() => {});
    }

    const responseText = await upstream.text();
    const cors = buildCorsHeaders(request, env, 'POST, OPTIONS');
    return new Response(responseText, {
      status: upstream.status,
      headers: {
        ...cors,
        'Content-Type': 'application/json',
        'X-TutorPilot-Proxy': 'cloudflare-pages',
        'X-TutorPilot-Model': model,
        'X-TutorPilot-Key-Source': usingCustomKey ? 'user-custom' : 'platform-shared',
        'X-TutorPilot-Remaining': remainingQuota
      }
    });
  } catch (err) {
    return jsonResponse({ error: err && err.message ? err.message : 'Upstream Gemini proxy error' }, 502, request, env);
  }
}
