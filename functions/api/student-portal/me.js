import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { verifyStudentToken } from '../_lib/crypto.js';
import { ensureM142Schema } from '../_lib/billing_config.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';
import { verifyPortalDeviceActive } from '../_lib/devices.js';
import { buildStudentCalendarFeedSignature } from '../calendar/ics.js';
import { sanitizeStudentForPortal } from './login.js';

export function extractStudentToken(request) {
  const hdr = (request && request.headers && (request.headers.get('X-Student-Token') || request.headers.get('Authorization'))) || '';
  if (hdr.startsWith('Bearer ')) return hdr.slice(7).trim();
  if (hdr && !hdr.includes(' ')) return hdr.trim();
  try {
    const u = new URL(request.url);
    return (u.searchParams.get('st') || '').trim();
  } catch (_) {
    return '';
  }
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, OPTIONS');
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const secret = String((env && env.STUDENT_TOKEN_SECRET) || '').trim();
  const token = extractStudentToken(request);
  const claims = token && secret ? await verifyStudentToken(token, secret) : null;
  if (!claims) {
    return jsonResponse({ error: 'Student session expired or invalid' }, 401, request, env);
  }

  await ensureM142Schema(env.DB);
  if (claims.deviceId) {
    const devCheck = await verifyPortalDeviceActive(env.DB, claims.deviceId, claims.studentId);
    if (!devCheck.ok) {
      return jsonResponse({
        error: 'This device was signed out by your tutor. Ask your tutor for a new Student Code.',
        code: 'DEVICE_REVOKED'
      }, 401, request, env);
    }
  }
  const row = await env.DB.prepare(
    'SELECT * FROM students WHERE id = ? AND school_id = ? AND archived = 0'
  ).bind(claims.studentId, claims.schoolId).first();
  if (!row) {
    return jsonResponse({ error: 'Student record not found' }, 404, request, env);
  }

  const [subRow, sessRes, ownerRow] = await Promise.all([
    env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(row.id).first().catch(() => null),
    env.DB.prepare('SELECT id, session_date, start_time, topic, status, recap_summary, homework_assigned FROM calendar_sessions WHERE student_id = ? ORDER BY session_date DESC LIMIT 15').bind(row.id).all().catch(() => ({ results: [] })),
    env.DB.prepare('SELECT id, free_student_portals FROM users WHERE id = ?').bind(row.owner_user_id).first().catch(() => null)
  ]);
  const portalAccess = evaluateStudentPortalAccess(subRow, row, ownerRow);
  const feedSecret = String((env && (env.STUDENT_TOKEN_SECRET || env.API_KEY_ENCRYPTION_SECRET)) || '').trim();
  const calSig = feedSecret ? await buildStudentCalendarFeedSignature(row.id, feedSecret).catch(() => '') : '';
  const appOrigin = (() => {
    try { return new URL(request.url).origin; } catch (_) { return 'https://tutorpilot.us'; }
  })();
  const calendarIcsUrl = calSig ? `${appOrigin}/api/calendar/ics?s=${encodeURIComponent(row.id)}&sig=${calSig}` : '';

  return jsonResponse({
    ok: true,
    student: sanitizeStudentForPortal(row, { subRow, portalAccess, calendarIcsUrl, sessions: (sessRes && sessRes.results) || [] })
  }, 200, request, env);
}
