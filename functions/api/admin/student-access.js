import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireAdminAuth, logAdminAudit } from '../_lib/auth.js';
import { ensureM142Schema, getBillingConfig, getPlatformSettings } from '../_lib/billing_config.js';
import {
  evaluateStudentPortalAccess,
  reconcileTutorBillingState,
  syncStudentPortalAccessFlag
} from '../_lib/reconcile_billing.js';

const VALID_ACCESS_MODES = new Set(['comped', 'standard', 'extend_trial', 'revoke_devices']);

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const auth = await requireAdminAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  const db = env.DB;

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const studentId = String((body && body.studentId) || '').trim();
  const mode = String((body && body.mode) || '').trim().toLowerCase();
  if (!studentId) {
    return jsonResponse({ error: 'studentId is required' }, 400, request, env);
  }
  if (!VALID_ACCESS_MODES.has(mode)) {
    return jsonResponse({ error: 'Invalid mode. Expected comped, standard, extend_trial, or revoke_devices' }, 400, request, env);
  }

  await ensureM142Schema(db);
  const settings = await getPlatformSettings(db);
  const cfg = getBillingConfig(env, settings);
  const nowIso = new Date().toISOString();

  const stuRow = await db.prepare('SELECT * FROM students WHERE id = ?').bind(studentId).first();
  if (!stuRow) {
    return jsonResponse({ error: 'Student not found' }, 404, request, env);
  }

  let subRow = await db.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
  const payerRole = stuRow.learner_type === 'adult_student' ? 'adult_student' : 'parent';
  const tutorUserId = String(stuRow.owner_user_id || auth.user.id || '');
  let nextSubStatus = String((subRow && subRow.status) || stuRow.portal_status || 'not_activated').toLowerCase();
  let nextTrialEndsAt = String((subRow && subRow.trial_ends_at) || '');

  if (mode === 'comped') {
    nextSubStatus = 'comped';
    if (!subRow) {
      await db.prepare(
        `INSERT INTO student_subscriptions (
          student_id, school_id, tutor_user_id, payer_user_id, payer_role, status,
          price_cents, trial_days, trial_ends_at, current_period_end,
          stripe_customer_id, stripe_subscription_id, activated_at, canceled_at, created_at, updated_at
        ) VALUES (?, ?, ?, '', ?, 'comped', ?, ?, '', '', '', '', '', '', ?, ?)`
      ).bind(
        stuRow.id,
        stuRow.school_id,
        tutorUserId,
        payerRole,
        cfg.parentSubscriptionPriceCents,
        cfg.parentTrialDays,
        nowIso,
        nowIso
      ).run();
    } else {
      await db.prepare('UPDATE student_subscriptions SET status = ?, updated_at = ? WHERE student_id = ?')
        .bind('comped', nowIso, stuRow.id).run();
    }
    await db.prepare('UPDATE students SET portal_status = ?, updated_at = ? WHERE id = ?')
      .bind('comped', nowIso, stuRow.id).run();
    subRow = await db.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
    await logAdminAudit(db, auth.user, { id: stuRow.id, email: '' }, 'grant_student_free_access', {
      studentId: stuRow.id,
      studentName: stuRow.name,
      schoolId: stuRow.school_id
    });
  } else if (mode === 'standard') {
    const hasActiveStripe = Boolean(
      subRow &&
      subRow.stripe_subscription_id &&
      subRow.current_period_end &&
      Date.parse(subRow.current_period_end) > Date.now()
    );
    const hasActiveTrial = Boolean(
      subRow &&
      subRow.trial_ends_at &&
      Date.parse(subRow.trial_ends_at) > Date.now()
    );
    if (hasActiveStripe) {
      nextSubStatus = 'active';
    } else if (hasActiveTrial) {
      nextSubStatus = 'trialing';
    } else if (subRow && subRow.activated_at) {
      // Lapsed / expired state satisfies student_subscriptions CHECK constraint and maps to read_only portal_status
      nextSubStatus = 'expired';
    } else {
      nextSubStatus = 'not_activated';
    }

    if (subRow) {
      await db.prepare('UPDATE student_subscriptions SET status = ?, updated_at = ? WHERE student_id = ?')
        .bind(nextSubStatus, nowIso, stuRow.id).run();
      subRow = await db.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
    }
    await syncStudentPortalAccessFlag(db, stuRow.id, subRow || { status: nextSubStatus });
    await logAdminAudit(db, auth.user, { id: stuRow.id, email: '' }, 'revoke_student_free_access', {
      studentId: stuRow.id,
      studentName: stuRow.name,
      restoredSubStatus: nextSubStatus
    });
  } else if (mode === 'extend_trial') {
    const addDays = Math.max(1, Math.min(365, parseInt(String((body && body.extendDays) || '7'), 10) || 7));
    const parsedEnd = (subRow && subRow.trial_ends_at) ? Date.parse(subRow.trial_ends_at) : NaN;
    const baseMs = (!Number.isNaN(parsedEnd) && parsedEnd > Date.now()) ? parsedEnd : Date.now();
    nextTrialEndsAt = new Date(baseMs + addDays * 86400 * 1000).toISOString();
    const nextTrialDays = Math.max(addDays, Number((subRow && subRow.trial_days) || 0));
    const activatedAt = (subRow && subRow.activated_at) || nowIso;
    nextSubStatus = 'trialing';

    if (!subRow) {
      await db.prepare(
        `INSERT INTO student_subscriptions (
          student_id, school_id, tutor_user_id, payer_user_id, payer_role, status,
          price_cents, trial_days, trial_ends_at, current_period_end,
          stripe_customer_id, stripe_subscription_id, activated_at, canceled_at, created_at, updated_at
        ) VALUES (?, ?, ?, '', ?, 'trialing', ?, ?, ?, '', '', '', ?, '', ?, ?)`
      ).bind(
        stuRow.id,
        stuRow.school_id,
        tutorUserId,
        payerRole,
        cfg.parentSubscriptionPriceCents,
        nextTrialDays,
        nextTrialEndsAt,
        activatedAt,
        nowIso,
        nowIso
      ).run();
    } else {
      await db.prepare(
        'UPDATE student_subscriptions SET status = ?, trial_days = ?, trial_ends_at = ?, activated_at = ?, updated_at = ? WHERE student_id = ?'
      ).bind('trialing', nextTrialDays, nextTrialEndsAt, activatedAt, nowIso, stuRow.id).run();
    }
    await db.prepare('UPDATE students SET portal_status = ?, updated_at = ? WHERE id = ?')
      .bind('trialing', nowIso, stuRow.id).run();
    subRow = await db.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(stuRow.id).first();
    await logAdminAudit(db, auth.user, { id: stuRow.id, email: '' }, 'extend_student_trial', {
      studentId: stuRow.id,
      studentName: stuRow.name,
      extendDays: addDays,
      trialEndsAt: nextTrialEndsAt
    });
  } else if (mode === 'revoke_devices') {
    await db.prepare(
      "UPDATE portal_devices SET revoked_at = ? WHERE student_id = ? AND (revoked_at IS NULL OR revoked_at = '')"
    ).bind(nowIso, stuRow.id).run();
    await logAdminAudit(db, auth.user, { id: stuRow.id, email: '' }, 'revoke_student_devices', {
      studentId: stuRow.id,
      studentName: stuRow.name
    });
  }

  if (stuRow.owner_user_id) {
    await reconcileTutorBillingState(db, env, stuRow.owner_user_id);
  }
  const ownerRow = stuRow.owner_user_id
    ? await db.prepare('SELECT id, free_student_portals FROM users WHERE id = ?').bind(stuRow.owner_user_id).first().catch(() => null)
    : null;
  const freshStudent = await db.prepare('SELECT * FROM students WHERE id = ?').bind(stuRow.id).first().catch(() => stuRow);
  const accessEval = evaluateStudentPortalAccess(subRow, freshStudent, ownerRow);

  return jsonResponse({
    ok: true,
    studentId: stuRow.id,
    mode,
    status: accessEval.portalStatus,
    rawSubStatus: nextSubStatus,
    trialEndsAt: accessEval.trialEndsAt || nextTrialEndsAt || ''
  }, 200, request, env);
}
