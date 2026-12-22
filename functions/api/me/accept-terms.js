import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireClerkAuth } from '../_lib/auth.js';
import { verifyStudentToken } from '../_lib/crypto.js';
import { ensureM142Schema } from '../_lib/billing_config.js';
import { verifyPortalDeviceActive } from '../_lib/devices.js';
import { extractStudentToken } from '../student-portal/me.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body = {};
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400, request, env);
  }

  const version = String((body && body.version) || '').trim();
  const role = String((body && body.role) || '').trim();
  if (!version) {
    return jsonResponse({ error: 'Terms version is required' }, 400, request, env);
  }

  await ensureM142Schema(env.DB);
  const nowIso = new Date().toISOString();

  // 1. Check Student Portal token first if provided
  const studentTok = extractStudentToken(request);
  const secret = String((env && env.STUDENT_TOKEN_SECRET) || '').trim();
  if (studentTok && secret) {
    const claims = await verifyStudentToken(studentTok, secret);
    if (claims && claims.studentId && claims.schoolId) {
      if (claims.deviceId) {
        const devCheck = await verifyPortalDeviceActive(env.DB, claims.deviceId, claims.studentId);
        if (!devCheck.ok) {
          return jsonResponse({ error: 'Device revoked', code: 'DEVICE_REVOKED' }, 401, request, env);
        }
      }
      await env.DB.prepare(
        `UPDATE students
         SET terms_accepted_version = ?, terms_accepted_at = ?, terms_accepted_role = ?
         WHERE id = ? AND school_id = ?`
      ).bind(version, nowIso, role || 'student', claims.studentId, claims.schoolId).run();

      return jsonResponse({
        ok: true,
        termsAcceptedVersion: version,
        termsAcceptedAt: nowIso,
        termsAcceptedRole: role || 'student'
      }, 200, request, env);
    }
  }

  // 2. Otherwise authenticate as Clerk user (Tutor, Parent, or Independent Student)
  const auth = await requireClerkAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user;
  if (!user) {
    return jsonResponse({ error: 'User account not found' }, 404, request, env);
  }

  const resolvedRole = role || user.account_type || 'tutor';
  await env.DB.prepare(
    `UPDATE users
     SET terms_accepted_version = ?, terms_accepted_at = ?, terms_accepted_role = ?
     WHERE id = ?`
  ).bind(version, nowIso, resolvedRole, user.id).run();

  return jsonResponse({
    ok: true,
    termsAcceptedVersion: version,
    termsAcceptedAt: nowIso,
    termsAcceptedRole: resolvedRole
  }, 200, request, env);
}
