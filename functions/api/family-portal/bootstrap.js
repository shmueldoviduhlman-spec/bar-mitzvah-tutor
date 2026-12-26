import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireClerkAuth } from '../_lib/auth.js';
import {
  ensureM142Schema,
  getBillingConfig,
  getPlatformSettings,
  normalizePayoutMethods,
  normalizeTutorBillingPolicy,
  computeStudentLedgerSummary,
  safeJsonParse
} from '../_lib/billing_config.js';
import { signMediaToken } from '../_lib/crypto.js';
import { buildStudentCalendarFeedSignature } from '../calendar/ics.js';
import { buildIpHint, buildScopedDeviceId, extractClientDeviceId, registerPortalDevice } from '../_lib/devices.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, OPTIONS');
}

function groupRowsByKey(rows, keyField) {
  const map = new Map();
  for (const r of (rows || [])) {
    const k = r && r[keyField];
    if (!k) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return map;
}

export async function onRequestGet(context) {
  const auth = await requireClerkAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  const { user } = auth;
  await ensureM142Schema(env.DB);

  const settings = await getPlatformSettings(env.DB);
  const cfg = getBillingConfig(env, settings);

  // Resolve all non-archived students explicitly overseen as a Parent or Adult Self-Payer (C2)
  const linkedRes = await env.DB.prepare(
    `SELECT DISTINCT s.*
     FROM students s
     LEFT JOIN student_guardians sg ON sg.student_id = s.id
     WHERE s.archived = 0
       AND (s.adult_user_id = ? OR sg.guardian_user_id = ?)
     ORDER BY s.name ASC`
  ).bind(user.id, user.id).all();

  const linkedRows = (linkedRes && linkedRes.results) || [];
  const linkedStudents = [];
  const pendingDeviceAuthStudents = [];
  let revokedCount = 0;
  const clientDevId = extractClientDeviceId(request);
  const ua = request && request.headers && request.headers.get ? (request.headers.get('User-Agent') || '') : '';
  const nowIso = new Date().toISOString();
  const appOrigin = (() => {
    try { return new URL(request.url).origin; } catch (_) { return 'https://tutorpilot.us'; }
  })();
  const feedSecret = String((env && (env.STUDENT_TOKEN_SECRET || env.API_KEY_ENCRYPTION_SECRET)) || '').trim();

  // Batch-load all tutors, devices, subscriptions, sessions, payments, and requests upfront (H6)
  const studentIds = [...new Set(linkedRows.map(s => s && s.id).filter(Boolean))];
  const ownerIds = [...new Set(linkedRows.map(s => s && s.owner_user_id).filter(Boolean))];
  const tutorsById = new Map();
  let devicesByStu = new Map();
  let subsByStu = new Map();
  let sessionsByStu = new Map();
  let paymentsByStu = new Map();
  let requestsByStu = new Map();

  if (studentIds.length > 0) {
    const stuPlaceholders = studentIds.map(() => '?').join(',');
    const ownerPlaceholders = ownerIds.map(() => '?').join(',');
    const [tutorsRes, famDevsRes, subsRes, sessionsRes, paymentsRes, requestsRes] = await Promise.all([
      ownerIds.length > 0
        ? env.DB.prepare(
            `SELECT id, full_name, organization, free_student_portals, billing_policy_json, payout_methods_json, stripe_connect_account_id, stripe_connect_onboarded
             FROM users WHERE id IN (${ownerPlaceholders})`
          ).bind(...ownerIds).all().catch(() => ({ results: [] }))
        : Promise.resolve({ results: [] }),
      env.DB.prepare(
        `SELECT id, student_id, revoked_at FROM portal_devices WHERE student_id IN (${stuPlaceholders}) AND portal_role IN ('parent', 'adult_student')`
      ).bind(...studentIds).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        `SELECT * FROM student_subscriptions WHERE student_id IN (${stuPlaceholders})`
      ).bind(...studentIds).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        `SELECT * FROM calendar_sessions WHERE student_id IN (${stuPlaceholders}) ORDER BY session_date DESC, start_time ASC`
      ).bind(...studentIds).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        `SELECT * FROM lesson_payments WHERE student_id IN (${stuPlaceholders}) ORDER BY paid_at DESC`
      ).bind(...studentIds).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        `SELECT * FROM payment_requests WHERE student_id IN (${stuPlaceholders}) ORDER BY created_at DESC`
      ).bind(...studentIds).all().catch(() => ({ results: [] }))
    ]);
    for (const t of ((tutorsRes && tutorsRes.results) || [])) {
      if (t && t.id) tutorsById.set(t.id, t);
    }
    devicesByStu = groupRowsByKey(famDevsRes && famDevsRes.results, 'student_id');
    for (const sub of ((subsRes && subsRes.results) || [])) {
      if (sub && sub.student_id) subsByStu.set(sub.student_id, sub);
    }
    sessionsByStu = groupRowsByKey(sessionsRes && sessionsRes.results, 'student_id');
    paymentsByStu = groupRowsByKey(paymentsRes && paymentsRes.results, 'student_id');
    requestsByStu = groupRowsByKey(requestsRes && requestsRes.results, 'student_id');
  }

  const seenDeviceIdsToTouch = [];
  const registerPromises = [];

  for (const stu of linkedRows) {
    const tutorRow = tutorsById.get(stu.owner_user_id) || null;
    const tutorName = (tutorRow && (tutorRow.organization || tutorRow.full_name)) || 'TutorPilot Studio';
    const famDevs = devicesByStu.get(stu.id) || [];

    if (famDevs.length > 0) {
      if (!clientDevId) {
        pendingDeviceAuthStudents.push({
          id: stu.id,
          name: stu.name,
          learnerType: stu.learner_type || 'child',
          tutorName,
          reason: 'NEW_DEVICE_CODE_REQUIRED'
        });
        continue;
      }
      const scopedId = buildScopedDeviceId(clientDevId, stu.id);
      const matchedDev = famDevs.find(d => d && (d.id === scopedId || d.id === clientDevId));
      if (matchedDev) {
        if (matchedDev.revoked_at && String(matchedDev.revoked_at).trim() !== '') {
          revokedCount++;
          pendingDeviceAuthStudents.push({
            id: stu.id,
            name: stu.name,
            learnerType: stu.learner_type || 'child',
            tutorName,
            reason: 'DEVICE_REVOKED'
          });
          continue;
        }
        seenDeviceIdsToTouch.push(matchedDev.id);
      } else {
        pendingDeviceAuthStudents.push({
          id: stu.id,
          name: stu.name,
          learnerType: stu.learner_type || 'child',
          tutorName,
          reason: 'NEW_DEVICE_CODE_REQUIRED'
        });
        continue;
      }
    } else if (clientDevId) {
      const scopedId = buildScopedDeviceId(clientDevId, stu.id);
      registerPromises.push(
        registerPortalDevice(env.DB, {
          deviceId: scopedId,
          studentId: stu.id,
          schoolId: stu.school_id,
          portalRole: stu.learner_type === 'adult_student' ? 'adult_student' : 'parent',
          userId: user.id,
          userEmail: user.email || '',
          userAgent: ua,
          ipHint: buildIpHint(request)
        }).catch(() => {})
      );
    }

    const stuSessions = sessionsByStu.get(stu.id) || [];
    const stuPayments = paymentsByStu.get(stu.id) || [];
    const stuRequests = requestsByStu.get(stu.id) || [];
    const stuSub = subsByStu.get(stu.id) || null;
    const tutorPolicy = normalizeTutorBillingPolicy(tutorRow && tutorRow.billing_policy_json);
    const ledger = computeStudentLedgerSummary({
      studentRow: stu,
      sessions: stuSessions,
      payments: stuPayments,
      paymentRequests: stuRequests,
      tutorPolicy
    });
    const portalAccess = evaluateStudentPortalAccess(stuSub, stu, tutorRow);
    const skills = safeJsonParse(stu.skills_json, {});
    const profile = safeJsonParse(stu.profile_json, {});
    const sharedNotes = safeJsonParse(stu.shared_notes_json, []);
    const schedule = safeJsonParse(stu.schedule_json, []);
    const mediaKey = String(stu.avatar_media_key || '');
    const avatarUrl = mediaKey
      ? (mediaKey.startsWith('/') || mediaKey.startsWith('http') || mediaKey.startsWith('data:')
          ? mediaKey
          : `/api/media/${mediaKey.split('/').map(encodeURIComponent).join('/')}`)
      : '';

    const famPayMap = (ledger && ledger.sessionPaymentMap) || {};
    const sanitizedSessions = stuSessions.slice(0, 60).map(cs => {
      const fifoEntry = famPayMap[cs.id] || {};
      return {
        id: cs.id,
        sessionDate: cs.session_date,
        startTime: cs.start_time,
        topic: cs.topic || '',
        status: cs.status,
        countsAsTaught: !!cs.counts_as_taught,
        chargeCents: Number(cs.charge_cents || 0),
        effectiveChargeCents: Number(fifoEntry.effectiveChargeCents ?? cs.charge_cents ?? 0),
        paymentStatus: fifoEntry.paymentStatus || (cs.status === 'scheduled' ? 'scheduled' : 'no_charge'),
        paidCents: Number(fifoEntry.paidCents || 0),
        unpaidCents: Number(fifoEntry.unpaidCents || 0),
        waived: Boolean(fifoEntry.waived),
        currency: cs.currency || ledger.currency,
        recapSummary: cs.recap_summary || '',
        homeworkAssigned: cs.homework_assigned || '',
        nextToTeach: cs.next_to_teach || '',
        cancelReason: cs.cancel_reason || ''
      };
    });

    const stuCalSig = feedSecret ? await buildStudentCalendarFeedSignature(stu.id, feedSecret).catch(() => '') : '';
    const studentCalendarIcsUrl = stuCalSig
      ? `${appOrigin}/api/calendar/ics?s=${encodeURIComponent(stu.id)}&sig=${stuCalSig}`
      : '';

    linkedStudents.push({
      id: stu.id,
      name: stu.name,
      nameHe: profile.nameHe || '',
      subject: profile.subject || stu.parsha_or_date || '',
      avatar: avatarUrl,
      learnerType: stu.learner_type || 'child',
      studentAccessCode: stu.access_code || '',
      calendarIcsUrl: studentCalendarIcsUrl,
      tutorName,
      portalAccess,
      skills,
      sharedNotes: Array.isArray(sharedNotes) ? sharedNotes : [],
      parentMessages: Array.isArray(profile.parentMessages) ? profile.parentMessages : [],
      parentContact: profile.parentContact || { name: '', phone: '', email: '' },
      studentContact: profile.studentContact || { phone: '', email: '' },
      shortNote: profile.shortNote || '',
      targetEndDate: profile.targetEndDate || '',
      parentIntakeNotes: profile.parentIntakeNotes || '',
      parentProfileUpdatedAt: profile.parentProfileUpdatedAt || '',
      schedule: Array.isArray(schedule) ? schedule : [],
      sessions: sanitizedSessions,
      ledger,
      payments: stuPayments.slice(0, 20),
      payoutMethods: normalizePayoutMethods(tutorRow && tutorRow.payout_methods_json),
      stripeCardAvailable: Boolean(tutorRow && tutorRow.stripe_connect_account_id && tutorRow.stripe_connect_onboarded && env.STRIPE_SECRET_KEY)
    });
  }

  if (seenDeviceIdsToTouch.length > 0 && typeof env.DB.batch === 'function') {
    await env.DB.batch(
      seenDeviceIdsToTouch.map(id => env.DB.prepare('UPDATE portal_devices SET last_seen_at = ? WHERE id = ?').bind(nowIso, id))
    ).catch(() => {});
  }
  if (registerPromises.length > 0) {
    await Promise.all(registerPromises).catch(() => {});
  }

  if (linkedRows.length > 0 && linkedStudents.length === 0 && revokedCount > 0 && pendingDeviceAuthStudents.every(p => p.reason === 'DEVICE_REVOKED')) {
    return jsonResponse({
      ok: false,
      error: 'This device was signed out by your tutor. Ask your tutor for a new Connect Code.',
      code: 'DEVICE_REVOKED',
      pendingDeviceAuthStudents
    }, 401, request, env);
  }

  const mediaSecret = String((env && (env.STUDENT_TOKEN_SECRET || env.API_KEY_ENCRYPTION_SECRET)) || '').trim();
  const linkedSchoolIds = [...new Set((linkedRows || []).map(r => String(r.school_id || '').trim()).filter(Boolean))];
  const linkedStudentIds = (linkedStudents || []).map(s => String(s.id || '').trim()).filter(Boolean);
  const mediaToken = (mediaSecret && linkedSchoolIds.length > 0 && linkedStudentIds.length > 0)
    ? await signMediaToken({ schoolIds: linkedSchoolIds, studentIds: linkedStudentIds, userId: user.id }, mediaSecret).catch(() => '')
    : '';

  return jsonResponse({
    ok: true,
    mediaToken,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      accountType: user.account_type || 'parent',
      termsAcceptedVersion: String(user.terms_accepted_version || ''),
      termsAcceptedAt: String(user.terms_accepted_at || ''),
      termsAcceptedRole: String(user.terms_accepted_role || '')
    },
    billingConfig: cfg,
    linkedStudents,
    pendingDeviceAuthStudents
  }, 200, request, env);
}
