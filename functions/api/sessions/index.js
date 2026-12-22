import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireTutorAuth, requireTutorWriteAccess } from '../_lib/auth.js';
import { ensureM142Schema, safeJsonParse, parseRateStringToCents, normalizeSessionStatus, normalizeSessionTimeKey } from '../_lib/billing_config.js';
import { getTutorPolicyForUserId, loadStudentBillingSnapshot } from '../_lib/ledger_ops.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, POST, DELETE, OPTIONS');
}

export async function onRequestGet(context) {
  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  await ensureM142Schema(env.DB);

  const u = new URL(request.url);
  const studentId = String(u.searchParams.get('studentId') || '').trim();
  const fromDate = String(u.searchParams.get('from') || '').trim();
  const toDate = String(u.searchParams.get('to') || '').trim();
  const fullScan = u.searchParams.get('full') === '1';
  const includeLedger = u.searchParams.get('includeLedger') === '1';
  const rowLimit = fullScan ? 10000 : 500;

  const where = ['school_id = ?'];
  const binds = [auth.user.school_id];
  if (studentId) {
    where.push('student_id = ?');
    binds.push(studentId);
  }
  if (fromDate) {
    where.push('session_date >= ?');
    binds.push(fromDate);
  }
  if (toDate) {
    where.push('session_date <= ?');
    binds.push(toDate);
  }

  const rows = await env.DB.prepare(
    `SELECT * FROM calendar_sessions WHERE ${where.join(' AND ')} ORDER BY session_date DESC, start_time ASC LIMIT ${rowLimit}`
  ).bind(...binds).all();

  if (!includeLedger) {
    return jsonResponse({
      ok: true,
      sessions: (rows && rows.results) || []
    }, 200, request, env);
  }

  const payWhere = ['school_id = ?'];
  const payBinds = [auth.user.school_id];
  const stuWhere = ['school_id = ?', 'archived = 0'];
  const stuBinds = [auth.user.school_id];
  if (studentId) {
    payWhere.push('student_id = ?');
    payBinds.push(studentId);
    stuWhere.push('id = ?');
    stuBinds.push(studentId);
  }

  const [payRes, reqRes, stuRes, tutorPolicy] = await Promise.all([
    env.DB.prepare(
      `SELECT id, student_id, payment_request_id, amount_cents, lessons_settled, currency, method, confirmed_by_tutor, reference_note, paid_at, created_at
       FROM lesson_payments WHERE ${payWhere.join(' AND ')} ORDER BY paid_at DESC, created_at DESC LIMIT 10000`
    ).bind(...payBinds).all().catch(() => ({ results: [] })),
    env.DB.prepare(
      `SELECT id, student_id, lessons_count, amount_cents, currency, description, status, reported_method, paid_at, created_at
       FROM payment_requests WHERE ${payWhere.join(' AND ')} ORDER BY created_at DESC LIMIT 5000`
    ).bind(...payBinds).all().catch(() => ({ results: [] })),
    env.DB.prepare(
      `SELECT id, name, status, archived, lesson_rate_cents, lesson_currency, custom_billing_policy_json, opening_lessons_taught, opening_balance_cents, profile_json
       FROM students WHERE ${stuWhere.join(' AND ')} ORDER BY sort_order ASC, name ASC`
    ).bind(...stuBinds).all().catch(() => ({ results: [] })),
    getTutorPolicyForUserId(env.DB, auth.user.id)
  ]);

  // Strict PII boundary: strip guardian contacts, emails, phones, and codes before returning billing metadata
  const safeStudentMeta = ((stuRes && stuRes.results) || []).map(sr => {
    const prof = safeJsonParse(sr.profile_json, {});
    const parsedRate = parseRateStringToCents(prof.hourlyRate || '', sr.lesson_currency || tutorPolicy.currency);
    const effectiveRateCents = Number(sr.lesson_rate_cents || 0) || parsedRate.rateCents || tutorPolicy.defaultRateCents || 0;
    return {
      id: sr.id,
      name: sr.name,
      status: sr.status || 'active',
      effectiveRateCents,
      currency: String(sr.lesson_currency || parsedRate.currency || tutorPolicy.currency || 'USD').toUpperCase(),
      openingLessonsTaught: Number(sr.opening_lessons_taught || 0),
      openingBalanceCents: Number(sr.opening_balance_cents || 0),
      customBillingPolicy: safeJsonParse(sr.custom_billing_policy_json, {})
    };
  });

  return jsonResponse({
    ok: true,
    fullScan,
    sessions: (rows && rows.results) || [],
    payments: (payRes && payRes.results) || [],
    paymentRequests: (reqRes && reqRes.results) || [],
    studentsBillingMeta: safeStudentMeta,
    tutorPolicy
  }, 200, request, env);
}

export async function onRequestPost(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  await ensureM142Schema(env.DB);

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const studentId = String((body && body.studentId) || '').trim();
  const sessionDate = String((body && (body.sessionDate || body.date)) || '').trim();
  if (!studentId || !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
    return jsonResponse({ error: 'studentId and valid sessionDate (YYYY-MM-DD) are required' }, 400, request, env);
  }

  const stu = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?')
    .bind(studentId, auth.user.school_id).first();
  if (!stu) return jsonResponse({ error: 'Student not found in workspace' }, 404, request, env);

  const policy = await getTutorPolicyForUserId(env.DB, auth.user.id);
  const profile = safeJsonParse(stu.profile_json, {});
  const parsedProf = parseRateStringToCents(profile.hourlyRate || '', policy.currency);
  const currency = String(stu.lesson_currency || parsedProf.currency || policy.currency || 'USD').toUpperCase();

  const csId = String(body.id || ('cs_' + crypto.randomUUID().replace(/-/g, '').slice(0, 18))).trim();
  if (body.id) {
    const existingSession = await env.DB.prepare('SELECT id, school_id FROM calendar_sessions WHERE id = ?').bind(csId).first().catch(() => null);
    if (existingSession && existingSession.school_id !== auth.user.school_id) {
      return jsonResponse({ error: 'Forbidden: session belongs to another school' }, 403, request, env);
    }
  }
  const startTime = String(body.startTime || body.time || '4:30 PM').trim();
  const durationMinutes = Math.min(240, Math.max(15, Math.round(Number(body.durationMinutes || policy.defaultDurationMins || 60))));
  const topic = String(body.topic || stu.parsha_or_date || 'Tutoring Session').trim();
  const repeatWeekly = Boolean(body.repeatWeekly);
  const seriesId = String(body.seriesScheduleId || (repeatWeekly ? ('ser_' + csId) : '')).trim();
  const status = normalizeSessionStatus(body.status || 'scheduled');
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO calendar_sessions (
      id, school_id, tutor_user_id, student_id, series_schedule_id, course_id, lesson_id,
      session_date, start_time, duration_minutes, topic, status, counts_as_taught,
      charge_cents, charge_overridden, currency, recap_summary, homework_assigned,
      next_to_teach, tutor_private_note, cancel_reason, recap_source,
      completed_at, canceled_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, '', '', '', '', '', 'calendar', '', '', ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      session_date = excluded.session_date,
      start_time = excluded.start_time,
      duration_minutes = excluded.duration_minutes,
      topic = excluded.topic,
      updated_at = excluded.updated_at
    WHERE calendar_sessions.school_id = excluded.school_id`
  ).bind(
    csId,
    auth.user.school_id,
    auth.user.id,
    stu.id,
    seriesId,
    String(body.courseId || ''),
    String(body.lessonId || ''),
    sessionDate,
    startTime,
    durationMinutes,
    topic,
    status,
    currency,
    nowIso,
    nowIso
  ).run();

  const schedule = safeJsonParse(stu.schedule_json, []).map(item => ({ ...(item || {}) }));
  const dateObj = new Date(`${sessionDate}T12:00:00`);
  const dayOfWeek = isNaN(dateObj.getDay()) ? 0 : dateObj.getDay();

  const existingSlotIdx = schedule.findIndex(s => s && (s.id === csId || (seriesId && s.id === seriesId)));
  const slotObj = {
    id: repeatWeekly ? (seriesId || csId) : csId,
    dateStr: sessionDate,
    dayOfWeek,
    time: startTime,
    durationMinutes,
    repeatWeekly,
    topic,
    status: status === 'canceled' ? 'cancelled' : status,
    completedAt: null
  };
  if (existingSlotIdx >= 0) schedule[existingSlotIdx] = { ...schedule[existingSlotIdx], ...slotObj };
  else schedule.push(slotObj);

  await env.DB.prepare('UPDATE students SET schedule_json = ?, updated_at = ? WHERE id = ? AND school_id = ?')
    .bind(JSON.stringify(schedule), nowIso, stu.id, auth.user.school_id).run();

  const saved = await env.DB.prepare('SELECT * FROM calendar_sessions WHERE id = ? AND school_id = ?').bind(csId, auth.user.school_id).first();
  return jsonResponse({ ok: true, session: saved }, 201, request, env);
}

export async function onRequestDelete(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  await ensureM142Schema(env.DB);

  const u = new URL(request.url);
  let body = {};
  try {
    if (request.headers.get('content-type')?.includes('application/json')) {
      body = await request.json();
    }
  } catch (_) {}

  const studentId = String(u.searchParams.get('studentId') || (body && body.studentId) || '').trim();
  const sessionDate = String(u.searchParams.get('sessionDate') || u.searchParams.get('date') || (body && (body.sessionDate || body.date)) || '').trim();
  const sessionId = String(u.searchParams.get('sessionId') || (body && body.sessionId) || '').trim();
  const rawStartTime = String(u.searchParams.get('startTime') || u.searchParams.get('timeSlot') || (body && (body.startTime || body.timeSlot)) || '').trim();
  const targetTimeKey = normalizeSessionTimeKey(rawStartTime);

  if (!studentId && !sessionId) {
    return jsonResponse({ error: 'studentId or sessionId is required' }, 400, request, env);
  }

  let deleted = 0;
  if (sessionId) {
    const delSql = 'DELETE FROM calendar_sessions WHERE school_id = ?'
      + (studentId ? ' AND student_id = ?' : '')
      + ' AND (id = ? OR series_schedule_id = ?)'
      + (sessionDate ? ' AND session_date = ?' : '');
    const delBinds = [
      auth.user.school_id,
      ...(studentId ? [studentId] : []),
      sessionId,
      sessionId,
      ...(sessionDate ? [sessionDate] : [])
    ];
    const res1 = await env.DB.prepare(delSql).bind(...delBinds).run();
    deleted += Number((res1 && res1.meta && res1.meta.changes) || 0);
  } else if (studentId && sessionDate && /^\d{4}-\d{2}-\d{2}$/.test(sessionDate) && targetTimeKey) {
    const dayRows = await env.DB.prepare(
      'SELECT id, start_time FROM calendar_sessions WHERE school_id = ? AND student_id = ? AND session_date = ?'
    ).bind(auth.user.school_id, studentId, sessionDate).all().catch(() => ({ results: [] }));
    const matchedIds = ((dayRows && dayRows.results) || [])
      .filter(r => r && normalizeSessionTimeKey(r.start_time || '') === targetTimeKey)
      .map(r => r.id);
    for (const delId of matchedIds) {
      const rDel = await env.DB.prepare('DELETE FROM calendar_sessions WHERE school_id = ? AND student_id = ? AND id = ?')
        .bind(auth.user.school_id, studentId, delId).run();
      deleted += Number((rDel && rDel.meta && rDel.meta.changes) || 0);
    }
  } else if (studentId && sessionDate && /^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
    const res2 = await env.DB.prepare(
      'DELETE FROM calendar_sessions WHERE school_id = ? AND student_id = ? AND session_date = ?'
    ).bind(auth.user.school_id, studentId, sessionDate).run();
    deleted += Number((res2 && res2.meta && res2.meta.changes) || 0);
  }

  let ledger = null;
  let sessions = null;
  let payments = null;
  if (studentId) {
    const stuRow = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?')
      .bind(studentId, auth.user.school_id).first().catch(() => null);
    if (stuRow) {
      const snap = await loadStudentBillingSnapshot(env.DB, stuRow).catch(() => null);
      if (snap) {
        ledger = snap.ledger;
        sessions = snap.sessions;
        payments = snap.payments;
      }
    }
  }

  return jsonResponse({ ok: true, deleted, ledger, sessions, payments }, 200, request, env);
}
