/**
 * Portal Device Session Registry, Friendly UA Parser & Single-Use Code Helpers
 */

import { generateRandomCode } from './crypto.js';

export function parseFriendlyDeviceLabel(userAgent = '', explicitLabel = '') {
  const cleanExplicit = String(explicitLabel || '').trim().slice(0, 60);
  if (cleanExplicit) return cleanExplicit;
  const ua = String(userAgent || '');
  if (!ua) return 'Web Device';

  let os = 'Web';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/CrOS/i.test(ua)) os = 'Chromebook';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = '';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\/|CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\/|CriOS\//i.test(ua)) browser = 'Safari';

  return browser ? `${os} · ${browser}` : os;
}

export function sanitizeDeviceId(raw) {
  const s = String(raw || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120);
  return s;
}

export function buildScopedDeviceId(clientDeviceId, studentId) {
  const cleanDev = sanitizeDeviceId(clientDeviceId)
    || ('dev_' + generateRandomCode(14, 'abcdefghijklmnopqrstuvwxyz0123456789'));
  const cleanStu = String(studentId || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
  if (!cleanStu) return cleanDev;
  if (cleanDev.endsWith(`__${cleanStu}`)) return cleanDev.slice(0, 120);
  return `${cleanDev}__${cleanStu}`.slice(0, 120);
}

export function extractClientDeviceId(request, body = null) {
  const bodyId = body && typeof body === 'object' ? sanitizeDeviceId(body.deviceId) : '';
  if (bodyId) return bodyId;
  try {
    const hdr = request && request.headers && request.headers.get
      ? (request.headers.get('X-Device-Id') || request.headers.get('x-device-id') || '')
      : '';
    return sanitizeDeviceId(hdr);
  } catch (_) {
    return '';
  }
}

export function buildIpHint(request) {
  try {
    const ip = request && request.headers && request.headers.get
      ? String(request.headers.get('CF-Connecting-IP') || '').trim()
      : '';
    if (!ip) return '';
    if (ip.includes('.')) {
      const parts = ip.split('.');
      return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip.slice(0, 16);
    }
    return ip.slice(0, 16);
  } catch (_) {
    return '';
  }
}

export async function registerPortalDevice(db, opts = {}) {
  if (!db) return null;
  const nowIso = new Date().toISOString();
  const studentId = String(opts.studentId || '').trim();
  const schoolId = String(opts.schoolId || '').trim();
  if (!studentId || !schoolId) return null;

  const portalRole = ['student', 'parent', 'adult_student'].includes(opts.portalRole)
    ? opts.portalRole
    : 'student';
  const deviceId = sanitizeDeviceId(opts.deviceId)
    || ('dev_' + generateRandomCode(14, 'abcdefghijklmnopqrstuvwxyz0123456789'));
  const userId = String(opts.userId || '').trim();
  const userEmail = String(opts.userEmail || '').trim().toLowerCase();
  const userAgent = String(opts.userAgent || '').trim().slice(0, 280);
  const ipHint = String(opts.ipHint || '').trim().slice(0, 48);
  const deviceLabel = parseFriendlyDeviceLabel(userAgent, opts.deviceLabel);

  // Use composite key when sharing same browser deviceId across different student portals if needed,
  // or keep per-deviceId when unique (for student login we always mint a fresh deviceId per login!).
  await db.prepare(
    `INSERT INTO portal_devices (
      id, school_id, student_id, portal_role, user_id, user_email,
      device_label, user_agent, ip_hint, revoked_at, last_seen_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      school_id = excluded.school_id,
      student_id = excluded.student_id,
      portal_role = excluded.portal_role,
      user_id = CASE WHEN excluded.user_id != '' THEN excluded.user_id ELSE portal_devices.user_id END,
      user_email = CASE WHEN excluded.user_email != '' THEN excluded.user_email ELSE portal_devices.user_email END,
      device_label = excluded.device_label,
      user_agent = excluded.user_agent,
      ip_hint = excluded.ip_hint,
      revoked_at = '',
      last_seen_at = excluded.last_seen_at`
  ).bind(
    deviceId,
    schoolId,
    studentId,
    portalRole,
    userId,
    userEmail,
    deviceLabel,
    userAgent,
    ipHint,
    nowIso,
    nowIso
  ).run().catch(() => {});

  return {
    id: deviceId,
    studentId,
    schoolId,
    portalRole,
    userId,
    userEmail,
    deviceLabel,
    lastSeenAt: nowIso,
    createdAt: nowIso
  };
}

export async function verifyPortalDeviceActive(db, deviceId, studentId) {
  const cleanId = sanitizeDeviceId(deviceId);
  if (!cleanId || !db) return { ok: true, legacy: true };
  try {
    const row = await db.prepare(
      'SELECT id, student_id, revoked_at FROM portal_devices WHERE id = ? AND student_id = ? LIMIT 1'
    ).bind(cleanId, studentId).first();
    if (!row) return { ok: false, revoked: true };
    if (row.revoked_at && String(row.revoked_at).trim() !== '') {
      return { ok: false, revoked: true };
    }
    await db.prepare('UPDATE portal_devices SET last_seen_at = ? WHERE id = ?')
      .bind(new Date().toISOString(), cleanId).run().catch(() => {});
    return { ok: true };
  } catch (_) {
    return { ok: true };
  }
}

export async function verifyFamilyDeviceIfEnrolled(db, studentId, clientDevId) {
  if (!db || !studentId) return { ok: true };
  const cleanClient = sanitizeDeviceId(clientDevId);
  try {
    const res = await db.prepare(
      "SELECT id, revoked_at FROM portal_devices WHERE student_id = ? AND portal_role IN ('parent', 'adult_student')"
    ).bind(studentId).all();
    const devs = (res && res.results) || [];
    if (devs.length === 0) {
      return { ok: true, hasDevices: false };
    }
    if (!cleanClient) {
      return { ok: false, reason: 'NEW_DEVICE_CODE_REQUIRED' };
    }
    const scopedId = buildScopedDeviceId(cleanClient, studentId);
    const matched = devs.find(d => d && (d.id === scopedId || d.id === cleanClient));
    if (!matched) {
      return { ok: false, reason: 'NEW_DEVICE_CODE_REQUIRED' };
    }
    if (matched.revoked_at && String(matched.revoked_at).trim() !== '') {
      return { ok: false, reason: 'DEVICE_REVOKED' };
    }
    return { ok: true, hasDevices: true, deviceRowId: matched.id };
  } catch (_) {
    return { ok: true };
  }
}

export function formatDeviceForClient(row) {
  if (!row) return null;
  return {
    id: String(row.id || ''),
    studentId: String(row.student_id || ''),
    portalRole: String(row.portal_role || 'student'),
    userEmail: String(row.user_email || ''),
    deviceLabel: String(row.device_label || 'Web Device'),
    lastSeenAt: String(row.last_seen_at || ''),
    createdAt: String(row.created_at || '')
  };
}
