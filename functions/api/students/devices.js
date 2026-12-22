/**
 * Tutor Active Device Inspection & Remote Device Sign-Out API
 * GET  /api/students/devices?studentId=...
 * POST /api/students/devices  { action: 'revoke_device' | 'revoke_all', studentId, deviceId?, portalRole? }
 */

import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireTutorAuth, requireTutorWriteAccess } from '../_lib/auth.js';
import { ensureM142Schema } from '../_lib/billing_config.js';
import { formatDeviceForClient } from '../_lib/devices.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';
import { generateUniqueConnectCode, generateUniqueStudentAccessCode } from './index.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, POST, OPTIONS');
}

async function listActiveDevicesForStudent(db, schoolId, studentId) {
  const res = await db.prepare(
    "SELECT * FROM portal_devices WHERE school_id = ? AND student_id = ? AND (revoked_at IS NULL OR revoked_at = '') ORDER BY last_seen_at DESC"
  ).bind(schoolId, studentId).all().catch(() => ({ results: [] }));
  return ((res && res.results) || []).map(formatDeviceForClient).filter(Boolean);
}

export async function onRequestGet(context) {
  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  const { user } = auth;
  await ensureM142Schema(env.DB);

  const url = new URL(request.url);
  const studentId = String(url.searchParams.get('studentId') || '').trim();
  if (!studentId) {
    return jsonResponse({ error: 'studentId is required' }, 400, request, env);
  }

  const stuRow = await env.DB.prepare('SELECT id FROM students WHERE id = ? AND school_id = ?')
    .bind(studentId, user.school_id).first();
  if (!stuRow) {
    return jsonResponse({ error: 'Student not found in your workspace' }, 404, request, env);
  }

  const activeDevices = await listActiveDevicesForStudent(env.DB, user.school_id, studentId);
  return jsonResponse({ ok: true, studentId, activeDevices }, 200, request, env);
}

export async function executeStudentDevicesAction({ env, request, user, body }) {
  await ensureM142Schema(env.DB);
  const action = String((body && body.action) || '').trim();
  const studentId = String((body && body.studentId) || '').trim();
  if (!studentId) {
    return jsonResponse({ error: 'studentId is required' }, 400, request, env);
  }

  const stuRow = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?')
    .bind(studentId, user.school_id).first();
  if (!stuRow) {
    return jsonResponse({ error: 'Student not found in your workspace' }, 404, request, env);
  }

  const nowIso = new Date().toISOString();

  if (action === 'revoke_device') {
    const deviceId = String((body && body.deviceId) || '').trim();
    if (!deviceId) {
      return jsonResponse({ error: 'deviceId is required' }, 400, request, env);
    }
    await env.DB.prepare(
      "UPDATE portal_devices SET revoked_at = ? WHERE id = ? AND student_id = ? AND school_id = ? AND (revoked_at IS NULL OR revoked_at = '')"
    ).bind(nowIso, deviceId, studentId, user.school_id).run();

    const activeDevices = await listActiveDevicesForStudent(env.DB, user.school_id, studentId);
    return jsonResponse({ ok: true, studentId, revokedDeviceId: deviceId, activeDevices }, 200, request, env);
  }

  if (action === 'revoke_all') {
    const portalRole = String((body && body.portalRole) || '').trim();
    if (portalRole) {
      await env.DB.prepare(
        "UPDATE portal_devices SET revoked_at = ? WHERE student_id = ? AND school_id = ? AND portal_role = ? AND (revoked_at IS NULL OR revoked_at = '')"
      ).bind(nowIso, studentId, user.school_id, portalRole).run();
    } else {
      await env.DB.prepare(
        "UPDATE portal_devices SET revoked_at = ? WHERE student_id = ? AND school_id = ? AND (revoked_at IS NULL OR revoked_at = '')"
      ).bind(nowIso, studentId, user.school_id).run();
    }

    const subRow = await env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?')
      .bind(stuRow.id).first().catch(() => null);
    const stuAccess = evaluateStudentPortalAccess(subRow, stuRow, user);
    const portalUnlocked = Boolean(user.free_student_portals || (stuAccess && stuAccess.canLogin));

    let nextAccessCode = String(stuRow.access_code || '');
    if (!portalRole || portalRole === 'student') {
      nextAccessCode = await generateUniqueStudentAccessCode(env.DB, stuRow.id);
    }
    let nextConnectCode = String(stuRow.parent_connect_code || '');
    if (!portalRole || portalRole === 'parent' || portalRole === 'adult_student') {
      const learnerType = stuRow.learner_type === 'adult_student' ? 'adult_student' : 'child';
      nextConnectCode = await generateUniqueConnectCode(env.DB, learnerType, stuRow.id);
    }

    await env.DB.prepare(
      'UPDATE students SET access_code = ?, parent_connect_code = ?, updated_at = ? WHERE id = ?'
    ).bind(nextAccessCode, nextConnectCode, nowIso, stuRow.id).run();

    const activeDevices = await listActiveDevicesForStudent(env.DB, user.school_id, studentId);
    return jsonResponse({
      ok: true,
      studentId,
      revokedAll: true,
      activeDevices,
      studentAccessCode: portalUnlocked ? nextAccessCode : '',
      parentConnectCode: nextConnectCode
    }, 200, request, env);
  }

  return jsonResponse({ error: 'Unsupported device management action' }, 400, request, env);
}

export async function onRequestPost(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;

  let body;
  try {
    body = await context.request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, context.request, context.env);
  }
  return executeStudentDevicesAction({ env: context.env, request: context.request, user: auth.user, body });
}
