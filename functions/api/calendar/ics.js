import { ensureM142Schema, normalizeSessionStatus, safeJsonParse } from '../_lib/billing_config.js';
import { timingSafeEqualStr } from '../_lib/crypto.js';

const icsTextEncoder = new TextEncoder();

function escapeIcsText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function parseStartTimeTo24h(timeStr) {
  const s = String(timeStr || '4:30 PM').trim();
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const mins = parseInt(m12[2], 10);
    const ap = m12[3].toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return { h, mins };
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return { h: parseInt(m24[1], 10), mins: parseInt(m24[2], 10) };
  }
  return { h: 16, mins: 30 };
}

function formatIcsLocalStamp(dateStr, timeStr, offsetMinutes = 0) {
  const clean = String(dateStr || '').replace(/[^0-9]/g, '');
  if (clean.length !== 8) return '20260101T160000';
  const y = parseInt(clean.slice(0, 4), 10);
  const mo = parseInt(clean.slice(4, 6), 10) - 1;
  const d = parseInt(clean.slice(6, 8), 10);
  const { h, mins } = parseStartTimeTo24h(timeStr);
  const dt = new Date(Date.UTC(y, mo, d, h, mins + offsetMinutes, 0));
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`;
}

function resolveValidTimeZone(rawTz) {
  const clean = String(rawTz || '').trim();
  if (!clean || clean.length > 64) return '';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: clean });
    return clean;
  } catch (_) {
    return '';
  }
}

function formatUtcCompactStamp(dt) {
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}${pad(dt.getUTCSeconds())}Z`;
}

function getTimeZoneOffsetMs(utcMs, timeZone) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  const parts = dtf.formatToParts(new Date(utcMs));
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
  }
  let hr = map.hour;
  if (hr === 24) hr = 0;
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, hr, map.minute, map.second);
  return asUtc - utcMs;
}

function formatIcsDateTime(dateStr, timeStr, offsetMinutes = 0, timeZone = '') {
  if (!timeZone) {
    return formatIcsLocalStamp(dateStr, timeStr, offsetMinutes);
  }
  const clean = String(dateStr || '').replace(/[^0-9]/g, '');
  if (clean.length !== 8) return formatIcsLocalStamp(dateStr, timeStr, offsetMinutes);
  const y = parseInt(clean.slice(0, 4), 10);
  const mo = parseInt(clean.slice(4, 6), 10) - 1;
  const d = parseInt(clean.slice(6, 8), 10);
  const { h, mins } = parseStartTimeTo24h(timeStr);
  const wallUtcMs = Date.UTC(y, mo, d, h, mins + offsetMinutes, 0);
  try {
    const off1 = getTimeZoneOffsetMs(wallUtcMs, timeZone);
    const guessMs = wallUtcMs - off1;
    const off2 = getTimeZoneOffsetMs(guessMs, timeZone);
    const finalMs = wallUtcMs - off2;
    return formatUtcCompactStamp(new Date(finalMs));
  } catch (_) {
    return formatIcsLocalStamp(dateStr, timeStr, offsetMinutes);
  }
}

function formatStudentLessonTitle(stu) {
  const profile = safeJsonParse(stu && stu.profile_json, {});
  const rawSubject = String((profile && profile.subject) || (stu && stu.subject) || '').trim();
  const cleanSubject = rawSubject.replace(/\s*lessons?\s*$/i, '').trim();
  return cleanSubject ? `${cleanSubject} Lesson` : 'Tutoring Lesson';
}

function isHiddenCanceledStatus(rawStatus) {
  const st = normalizeSessionStatus(rawStatus);
  return st === 'canceled' || st === 'late_canceled' || st === 'no_show';
}

export async function buildUserCalendarFeedSignature(userId, secret) {
  const cleanSecret = String(secret || '').trim();
  if (!cleanSecret) return '';
  const key = await crypto.subtle.importKey(
    'raw',
    icsTextEncoder.encode(cleanSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, icsTextEncoder.encode(`${userId || ''}:ics`));
  return Array.from(new Uint8Array(sigBuf)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export async function buildStudentCalendarFeedSignature(studentId, secret) {
  const cleanSecret = String(secret || '').trim();
  if (!cleanSecret) return '';
  const key = await crypto.subtle.importKey(
    'raw',
    icsTextEncoder.encode(cleanSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, icsTextEncoder.encode(`student:${studentId || ''}:ics`));
  return Array.from(new Uint8Array(sigBuf)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env || !env.DB) {
    return new Response('Database unavailable', { status: 500 });
  }
  await ensureM142Schema(env.DB);
  const feedSecret = String((env && (env.STUDENT_TOKEN_SECRET || env.API_KEY_ENCRYPTION_SECRET)) || '').trim();
  if (!feedSecret) {
    return new Response('Calendar feed signing secret is not configured', { status: 503 });
  }
  const u = new URL(request.url);
  const sid = String(u.searchParams.get('s') || '').trim();
  const uid = String(u.searchParams.get('u') || '').trim();
  const sig = String(u.searchParams.get('sig') || '').trim();
  const timeZone = resolveValidTimeZone(u.searchParams.get('tz'));
  const isStudentMode = Boolean(sid);

  if ((!sid && !uid) || !sig) {
    return new Response('Calendar feed signature required', { status: 401 });
  }

  let calName = 'TutorPilot Lessons';
  let studentsById = new Map();
  let sessionsList = [];

  if (isStudentMode) {
    const expected = await buildStudentCalendarFeedSignature(sid, feedSecret);
    if (!expected || !timingSafeEqualStr(sig.toLowerCase(), expected.toLowerCase())) {
      return new Response('Invalid calendar feed signature', { status: 403 });
    }
    const [stuRow, sessionsRes] = await Promise.all([
      env.DB.prepare('SELECT id, name, profile_json, schedule_json FROM students WHERE id = ? AND archived = 0').bind(sid).first(),
      env.DB.prepare('SELECT id, student_id, session_date, start_time, duration_minutes, topic, status FROM calendar_sessions WHERE student_id = ? ORDER BY session_date DESC LIMIT 250').bind(sid).all()
    ]);
    if (!stuRow) return new Response('Student not found', { status: 404 });
    studentsById.set(stuRow.id, stuRow);
    sessionsList = (sessionsRes && sessionsRes.results) || [];
    calName = formatStudentLessonTitle(stuRow);
  } else {
    const expected = await buildUserCalendarFeedSignature(uid, feedSecret);
    if (!expected || !timingSafeEqualStr(sig.toLowerCase(), expected.toLowerCase())) {
      return new Response('Invalid calendar feed signature', { status: 403 });
    }
    const user = await env.DB.prepare('SELECT id, school_id, full_name, account_status FROM users WHERE id = ?').bind(uid).first();
    if (!user) return new Response('Workspace not found', { status: 404 });
    if (user.account_status === 'suspended') {
      return new Response('Account suspended', { status: 403 });
    }
    const [studentsRes, sessionsRes] = await Promise.all([
      env.DB.prepare('SELECT id, name, profile_json, schedule_json FROM students WHERE school_id = ? AND archived = 0').bind(user.school_id).all(),
      env.DB.prepare('SELECT id, student_id, session_date, start_time, duration_minutes, topic, status FROM calendar_sessions WHERE school_id = ? ORDER BY session_date DESC LIMIT 250').bind(user.school_id).all()
    ]);
    for (const s of ((studentsRes && studentsRes.results) || [])) {
      studentsById.set(s.id, s);
    }
    sessionsList = (sessionsRes && sessionsRes.results) || [];
    calName = `${user.full_name || 'TutorPilot'} Lessons`;
  }

  const nowStamp = formatUtcCompactStamp(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TutorPilot//Schedule Sync//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H'
  ];
  if (timeZone) {
    lines.push(`X-WR-TIMEZONE:${timeZone}`);
  }

  const concreteKeys = new Set();
  for (const cs of sessionsList) {
    const stu = studentsById.get(cs.student_id);
    if (!stu) continue;
    const startTime = cs.start_time || '4:30 PM';
    // Always record concrete session key BEFORE skipping canceled ones so schedule_json does not resurrect canceled slots
    concreteKeys.add(`${cs.student_id}:${cs.session_date}:${startTime}`);
    if (isHiddenCanceledStatus(cs.status)) continue;

    const dtStart = formatIcsDateTime(cs.session_date, startTime, 0, timeZone);
    const dtEnd = formatIcsDateTime(cs.session_date, startTime, Number(cs.duration_minutes || 60), timeZone);
    const summary = isStudentMode ? formatStudentLessonTitle(stu) : `Lesson with ${stu.name}`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(cs.id)}@tutorpilot.us`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push('STATUS:CONFIRMED');
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (cs.topic) lines.push(`DESCRIPTION:${escapeIcsText(`Topic: ${cs.topic}`)}`);
    lines.push('END:VEVENT');
  }

  for (const stu of studentsById.values()) {
    const sched = safeJsonParse(stu.schedule_json, []);
    for (const slot of (Array.isArray(sched) ? sched : [])) {
      if (!slot || !slot.dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(slot.dateStr)) continue;
      const startTime = slot.time || '4:30 PM';
      if (concreteKeys.has(`${stu.id}:${slot.dateStr}:${startTime}`)) continue;
      const dateOverride = slot.dateStatuses && typeof slot.dateStatuses === 'object' ? slot.dateStatuses[slot.dateStr] : '';
      if (isHiddenCanceledStatus(dateOverride || slot.status || 'scheduled')) continue;

      const dtStart = formatIcsDateTime(slot.dateStr, startTime, 0, timeZone);
      const dtEnd = formatIcsDateTime(slot.dateStr, startTime, Number(slot.durationMinutes || 60), timeZone);
      const summary = isStudentMode ? formatStudentLessonTitle(stu) : `Lesson with ${stu.name}`;

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${escapeIcsText(`${stu.id}_${slot.id || slot.dateStr}`)}@tutorpilot.us`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART:${dtStart}`);
      lines.push(`DTEND:${dtEnd}`);
      if (slot.repeatWeekly) lines.push('RRULE:FREQ=WEEKLY');
      lines.push('STATUS:CONFIRMED');
      lines.push(`SUMMARY:${escapeIcsText(summary)}`);
      if (slot.topic) lines.push(`DESCRIPTION:${escapeIcsText(`Topic: ${slot.topic}`)}`);
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return new Response(lines.join('\r\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="tutorpilot-schedule.ics"',
      'Cache-Control': 'no-cache'
    }
  });
}
