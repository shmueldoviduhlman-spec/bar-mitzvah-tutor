import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { isTutorOrAdminUser, requireClerkAuth } from '../_lib/auth.js';
import { ensureM142Schema, getBillingConfig, getPlatformSettings, safeJsonParse } from '../_lib/billing_config.js';
import { generateRandomCode, sha256Hex } from '../_lib/crypto.js';
import { buildIpHint, buildScopedDeviceId, extractClientDeviceId, registerPortalDevice } from '../_lib/devices.js';
import { evaluateStudentPortalAccess, reconcileTutorBillingState, syncStudentPortalAccessFlag } from '../_lib/reconcile_billing.js';
import { generateUniqueConnectCode, generateUniqueStudentAccessCode } from '../students/index.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const auth = await requireClerkAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }
  return executeFamilyPortalActivate({ env, request, user: auth.user, body });
}

export async function executeFamilyPortalActivate({ env, request, user, body }) {
  await ensureM142Schema(env.DB);
  const action = String((body && body.action) || '').trim();
  const settings = await getPlatformSettings(env.DB);
  const cfg = getBillingConfig(env, settings);
  const nowIso = new Date().toISOString();

  // Tutor creates an activation invite link for a Parent (child student) or Adult Student
  if (action === 'create_invite') {
    if (!isTutorOrAdminUser(user)) {
      return jsonResponse({ error: 'Tutor workspace access required', code: 'TUTOR_ROLE_REQUIRED' }, 403, request, env);
    }
    const studentId = String((body && body.studentId) || '').trim();
    const stuRow = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?')
      .bind(studentId, user.school_id).first();
    if (!stuRow) return jsonResponse({ error: 'Student not found in your workspace' }, 404, request, env);

    const learnerType = (body.learnerType === 'adult_student' || stuRow.learner_type === 'adult_student') ? 'adult_student' : 'child';
    const profile = safeJsonParse(stuRow.profile_json, {});
    const contactEmail = String(
      body.email ||
      (learnerType === 'adult_student' ? (profile.studentContact && profile.studentContact.email) : (profile.parentContact && profile.parentContact.email)) ||
      ''
    ).trim().toLowerCase();
    const contactName = String(
      body.name ||
      (learnerType === 'adult_student' ? stuRow.name : (profile.parentContact && profile.parentContact.name)) ||
      ''
    ).trim();
    const contactPhone = String(
      body.phone ||
      (learnerType === 'adult_student' ? (profile.studentContact && profile.studentContact.phone) : (profile.parentContact && profile.parentContact.phone)) ||
      ''
    ).trim();

    let rawToken = String(stuRow.activation_invite_token || '').trim();
    if (!rawToken || body.regenerate === true) {
      rawToken = 'act_' + generateRandomCode(22, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
    }
    let parentConnectCode = String(stuRow.parent_connect_code || '').toUpperCase().trim();
    if (!parentConnectCode || body.regenerate === true) {
      parentConnectCode = await generateUniqueConnectCode(env.DB, learnerType, stuRow.id);
    }

    const curSub = await env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
    const nextPortalStatus = (!stuRow.portal_status || stuRow.portal_status === 'not_activated') ? 'invited' : stuRow.portal_status;

    await env.DB.prepare(
      'UPDATE students SET learner_type = ?, portal_status = ?, activation_invite_token = ?, parent_connect_code = ?, updated_at = ? WHERE id = ?'
    ).bind(learnerType, nextPortalStatus, rawToken, parentConnectCode, nowIso, stuRow.id).run();

    if (!curSub) {
      await env.DB.prepare(
        `INSERT INTO student_subscriptions (
          student_id, school_id, tutor_user_id, payer_user_id, payer_role, status,
          price_cents, trial_days, trial_ends_at, current_period_end,
          stripe_customer_id, stripe_subscription_id, activated_at, canceled_at, created_at, updated_at
        ) VALUES (?, ?, ?, '', ?, 'not_activated', ?, ?, '', '', '', '', '', '', ?, ?)`
      ).bind(
        stuRow.id,
        stuRow.school_id,
        stuRow.owner_user_id || user.id,
        learnerType === 'adult_student' ? 'adult_student' : 'parent',
        cfg.parentSubscriptionPriceCents,
        cfg.parentTrialDays,
        nowIso,
        nowIso
      ).run();
    }

    if (contactEmail && contactEmail.includes('@')) {
      const gId = 'grd_' + (await sha256Hex(`${stuRow.id}:${contactEmail}`)).slice(0, 16);
      const tokenHash = await sha256Hex(rawToken);
      await env.DB.prepare(
        `INSERT INTO student_guardians (
          id, school_id, student_id, guardian_user_id, guardian_email, guardian_name,
          guardian_phone, relationship, is_primary_payer, invite_token_hash, linked_at, created_at
        ) VALUES (?, ?, ?, '', ?, ?, ?, ?, 1, ?, '', ?)
        ON CONFLICT(student_id, guardian_email) DO UPDATE SET
          guardian_name = CASE WHEN excluded.guardian_name != '' THEN excluded.guardian_name ELSE student_guardians.guardian_name END,
          guardian_phone = CASE WHEN excluded.guardian_phone != '' THEN excluded.guardian_phone ELSE student_guardians.guardian_phone END,
          relationship = excluded.relationship,
          invite_token_hash = excluded.invite_token_hash`
      ).bind(
        gId,
        stuRow.school_id,
        stuRow.id,
        contactEmail,
        contactName,
        contactPhone,
        learnerType === 'adult_student' ? 'self_adult' : 'parent',
        tokenHash,
        nowIso
      ).run();
    }

    const origin = String((env && env.APP_ORIGIN) || new URL(request.url).origin).replace(/\/+$/, '');
    const roleParam = learnerType === 'adult_student' ? 'adult_student' : 'parent';
    const activateUrl = `${origin}/?activate=${encodeURIComponent(rawToken)}&role=${roleParam}`;

    return jsonResponse({
      ok: true,
      studentId: stuRow.id,
      learnerType,
      portalStatus: nextPortalStatus,
      inviteToken: rawToken,
      parentConnectCode,
      activateUrl,
      trialDays: cfg.parentTrialDays,
      monthlyPriceCents: cfg.parentSubscriptionPriceCents
    }, 200, request, env);
  }

  // Tutor regenerates Connect Code (PAR-XXXXXX or ADU-XXXXXX) to invalidate an old/leaked code
  if (action === 'regenerate_connect_code') {
    if (!isTutorOrAdminUser(user)) {
      return jsonResponse({ error: 'Tutor workspace access required', code: 'TUTOR_ROLE_REQUIRED' }, 403, request, env);
    }
    const studentId = String((body && body.studentId) || '').trim();
    const stuRow = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?')
      .bind(studentId, user.school_id).first();
    if (!stuRow) return jsonResponse({ error: 'Student not found in your workspace' }, 404, request, env);
    const learnerType = stuRow.learner_type === 'adult_student' ? 'adult_student' : 'child';
    const nextCode = await generateUniqueConnectCode(env.DB, learnerType, stuRow.id);
    if (body && body.resetAccess === true && learnerType === 'adult_student') {
      await env.DB.prepare('UPDATE students SET parent_connect_code = ?, adult_user_id = ?, updated_at = ? WHERE id = ?')
        .bind(nextCode, '', nowIso, stuRow.id).run();
      await env.DB.prepare("UPDATE portal_devices SET revoked_at = ? WHERE student_id = ? AND portal_role IN ('parent', 'adult_student') AND (revoked_at IS NULL OR revoked_at = '')")
        .bind(nowIso, stuRow.id).run().catch(() => {});
    } else {
      await env.DB.prepare('UPDATE students SET parent_connect_code = ?, updated_at = ? WHERE id = ?')
        .bind(nextCode, nowIso, stuRow.id).run();
    }
    return jsonResponse({
      ok: true,
      studentId: stuRow.id,
      learnerType,
      parentConnectCode: nextCode
    }, 200, request, env);
  }

  // Parent or Adult Student redeems activation invite OR Connect Code -> starts 7-day free trial & links account
  if (action === 'redeem_invite') {
    const inviteToken = String((body && body.inviteToken) || '').trim();
    const rawConnect = String((body && (body.parentConnectCode || body.connectCode)) || '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .trim();

    if (!inviteToken && !rawConnect) {
      return jsonResponse({ error: 'Activation invite token or Parent Connect Code is required' }, 400, request, env);
    }

    if (rawConnect && env.APP_KV && typeof env.APP_KV.get === 'function') {
      const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
      const rlKey = `pc_rl:${clientIp}`;
      const attempts = parseInt((await env.APP_KV.get(rlKey)) || '0', 10) || 0;
      if (attempts >= 15) {
        return jsonResponse({ error: 'Too many code attempts. Please wait 10 minutes and try again.' }, 429, request, env);
      }
      await env.APP_KV.put(rlKey, String(attempts + 1), { expirationTtl: 600 });
    }

    let stuRow = null;
    if (inviteToken) {
      stuRow = await env.DB.prepare('SELECT * FROM students WHERE activation_invite_token = ? AND archived = 0')
        .bind(inviteToken).first();
    }
    if (!stuRow && rawConnect) {
      const bare = rawConnect.replace(/^(PAR|ADU)-/, '');
      const parPrefixed = `PAR-${bare}`;
      const aduPrefixed = `ADU-${bare}`;
      stuRow = await env.DB.prepare(
        'SELECT * FROM students WHERE archived = 0 AND (upper(trim(parent_connect_code)) = ? OR upper(trim(parent_connect_code)) = ? OR upper(trim(parent_connect_code)) = ? OR upper(trim(parent_connect_code)) = ?)'
      ).bind(rawConnect, parPrefixed, aduPrefixed, bare).first();
    }
    if (!stuRow) {
      return jsonResponse({ error: rawConnect ? 'Connect Code not found. Check the code with your tutor.' : 'Invalid or expired activation invite link.' }, 404, request, env);
    }

    if (stuRow.owner_user_id && stuRow.owner_user_id === user.id) {
      return jsonResponse({
        error: "You are the tutor for this student. Use Super Admin Preview instead of redeeming your own student's code.",
        code: 'TUTOR_SELF_REDEEM_BLOCKED'
      }, 400, request, env);
    }

    const isAdult = stuRow.learner_type === 'adult_student';
    if (isAdult && stuRow.adult_user_id && stuRow.adult_user_id !== user.id) {
      return jsonResponse({
        error: 'This Adult Student profile is already linked to another account. Ask your tutor to reset access.',
        code: 'ADULT_ACCOUNT_ALREADY_CLAIMED'
      }, 409, request, env);
    }
    if (!isAdult) {
      const existingGuardiansRes = await env.DB.prepare(
        "SELECT COUNT(DISTINCT guardian_user_id) AS cnt FROM student_guardians WHERE student_id = ? AND guardian_user_id != '' AND guardian_user_id != ?"
      ).bind(stuRow.id, user.id).first().catch(() => null);
      if (Number((existingGuardiansRes && existingGuardiansRes.cnt) || 0) >= 2) {
        return jsonResponse({
          error: 'This student profile already has 2 parent accounts linked. Ask your tutor to manage parent access.',
          code: 'PARENT_LINK_LIMIT_REACHED'
        }, 409, request, env);
      }
    }

    const relationship = isAdult ? 'self_adult' : 'parent';
    const nextAccountType = isAdult ? 'adult_student' : 'parent';

    // Preserve tutor role if user already owns tutor students; otherwise set Parent / Adult Student role
    const ownedTutorStudents = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM students WHERE owner_user_id = ?')
      .bind(user.id).first();
    if (user.role !== 'super_admin' && Number((ownedTutorStudents && ownedTutorStudents.cnt) || 0) === 0) {
      await env.DB.prepare("UPDATE users SET account_type = ?, role = 'tutor', updated_at = ? WHERE id = ?")
        .bind(nextAccountType, nowIso, user.id).run();
    }

    if (isAdult) {
      await env.DB.prepare('UPDATE students SET adult_user_id = ?, updated_at = ? WHERE id = ?')
        .bind(user.id, nowIso, stuRow.id).run();
    }

    const gId = 'grd_' + (await sha256Hex(`${stuRow.id}:${user.email || user.id}`)).slice(0, 16);
    await env.DB.prepare(
      `INSERT INTO student_guardians (
        id, school_id, student_id, guardian_user_id, guardian_email, guardian_name,
        guardian_phone, relationship, is_primary_payer, invite_token_hash, linked_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, '', ?, 1, '', ?, ?)
      ON CONFLICT(student_id, guardian_email) DO UPDATE SET
        guardian_user_id = excluded.guardian_user_id,
        relationship = excluded.relationship,
        linked_at = excluded.linked_at`
    ).bind(
      gId,
      stuRow.school_id,
      stuRow.id,
      user.id,
      String(user.email || `${user.id}@clerk.local`).toLowerCase(),
      user.full_name || '',
      relationship,
      nowIso,
      nowIso
    ).run();

    // Auto-sync parent / adult contact fields into students.profile_json so tutor never enters them manually
    const curProfile = safeJsonParse(stuRow.profile_json, {});
    const existingPc = (curProfile.parentContact && typeof curProfile.parentContact === 'object')
      ? curProfile.parentContact
      : { name: '', phone: '', email: '' };
    const existingSc = (curProfile.studentContact && typeof curProfile.studentContact === 'object')
      ? curProfile.studentContact
      : { phone: '', email: '' };
    const syncedEmail = String((body && body.guardianEmail) || user.email || existingPc.email || '').trim().toLowerCase();
    const syncedName = String((body && body.guardianName) || user.full_name || existingPc.name || '').trim();
    const syncedPhone = String((body && body.guardianPhone) || existingPc.phone || '').trim();
    const nextProfile = {
      ...curProfile,
      parentContact: {
        name: existingPc.name || syncedName,
        phone: existingPc.phone || syncedPhone,
        email: existingPc.email || syncedEmail
      },
      studentContact: isAdult ? {
        phone: existingSc.phone || syncedPhone,
        email: existingSc.email || syncedEmail
      } : existingSc
    };
    await env.DB.prepare('UPDATE students SET profile_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(nextProfile), nowIso, stuRow.id).run();

    let subRow = await env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
    const curStatus = String((subRow && subRow.status) || 'not_activated');

    // Only start fresh 7-day free trial if never activated yet (prevents resetting an expired trial!)
    if (!subRow || curStatus === 'not_activated') {
      const trialEndsAt = new Date(Date.now() + cfg.parentTrialDays * 86400 * 1000).toISOString();
      await env.DB.prepare(
        `INSERT INTO student_subscriptions (
          student_id, school_id, tutor_user_id, payer_user_id, payer_role, status,
          price_cents, trial_days, trial_ends_at, current_period_end,
          stripe_customer_id, stripe_subscription_id, activated_at, canceled_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'trialing', ?, ?, ?, '', '', '', ?, '', ?, ?)
        ON CONFLICT(student_id) DO UPDATE SET
          payer_user_id = excluded.payer_user_id,
          payer_role = excluded.payer_role,
          status = 'trialing',
          price_cents = excluded.price_cents,
          trial_days = excluded.trial_days,
          trial_ends_at = excluded.trial_ends_at,
          activated_at = excluded.activated_at,
          updated_at = excluded.updated_at`
      ).bind(
        stuRow.id,
        stuRow.school_id,
        stuRow.owner_user_id,
        user.id,
        nextAccountType,
        cfg.parentSubscriptionPriceCents,
        cfg.parentTrialDays,
        trialEndsAt,
        nowIso,
        nowIso,
        nowIso
      ).run();
      subRow = await env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
    } else if (!subRow.payer_user_id) {
      await env.DB.prepare('UPDATE student_subscriptions SET payer_user_id = ?, updated_at = ? WHERE student_id = ?')
        .bind(user.id, nowIso, stuRow.id).run();
      subRow.payer_user_id = user.id;
    }

    await syncStudentPortalAccessFlag(env.DB, stuRow.id, subRow);
    await reconcileTutorBillingState(env.DB, env, stuRow.owner_user_id);

    let finalAccessCode = String(stuRow.access_code || '').toUpperCase().trim();
    if (!isAdult && !finalAccessCode) {
      finalAccessCode = await generateUniqueStudentAccessCode(env.DB, stuRow.id);
      await env.DB.prepare('UPDATE students SET access_code = ?, updated_at = ? WHERE id = ?')
        .bind(finalAccessCode, nowIso, stuRow.id).run();
      stuRow.access_code = finalAccessCode;
    }

    const clientDevId = extractClientDeviceId(request, body);
    const scopedDevId = buildScopedDeviceId(clientDevId, stuRow.id);
    const ua = request && request.headers && request.headers.get ? (request.headers.get('User-Agent') || '') : '';
    const regDevice = await registerPortalDevice(env.DB, {
      deviceId: scopedDevId,
      studentId: stuRow.id,
      schoolId: stuRow.school_id,
      portalRole: isAdult ? 'adult_student' : 'parent',
      userId: user.id,
      userEmail: user.email || '',
      deviceLabel: body && body.deviceLabel,
      userAgent: ua,
      ipHint: buildIpHint(request)
    });

    // Single-use Connect Code & Invite Link: rotate immediately on the tutor's end after each device authorization
    const rotatedConnectCode = await generateUniqueConnectCode(env.DB, stuRow.learner_type === 'adult_student' ? 'adult_student' : 'child', stuRow.id);
    const rotatedInviteToken = inviteToken
      ? ('act_' + generateRandomCode(22, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'))
      : String(stuRow.activation_invite_token || '');
    await env.DB.prepare(
      'UPDATE students SET parent_connect_code = ?, activation_invite_token = ?, updated_at = ? WHERE id = ?'
    ).bind(rotatedConnectCode, rotatedInviteToken, nowIso, stuRow.id).run().catch(() => {});

    const ownerRow = await env.DB.prepare('SELECT id, free_student_portals FROM users WHERE id = ?')
      .bind(stuRow.owner_user_id).first().catch(() => null);
    const access = evaluateStudentPortalAccess(subRow, stuRow, ownerRow);
    return jsonResponse({
      ok: true,
      studentId: stuRow.id,
      studentName: stuRow.name,
      studentAccessCode: finalAccessCode,
      learnerType: stuRow.learner_type,
      accountType: nextAccountType,
      deviceId: regDevice ? regDevice.id : scopedDevId,
      codeRotated: true,
      portalAccess: access
    }, 200, request, env);
  }

  return jsonResponse({ error: 'Unsupported family portal activation action' }, 400, request, env);
}
