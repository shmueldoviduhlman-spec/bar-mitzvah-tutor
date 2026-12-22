import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { verifyStudentToken } from '../_lib/crypto.js';
import { requireClerkAuth } from '../_lib/auth.js';
import { ensureM142Schema } from '../_lib/billing_config.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';
import { extractClientDeviceId, verifyPortalDeviceActive, verifyFamilyDeviceIfEnrolled } from '../_lib/devices.js';
import { extractStudentToken } from './me.js';

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

const EXT_FROM_AUDIO_MIME = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav'
};

function isAllowedAudioMime(mime) {
  const clean = String(mime || '').split(';')[0].trim().toLowerCase();
  if (clean === 'video/mp4' || clean === 'audio/m4a' || clean === 'audio/x-m4a') {
    return 'audio/mp4';
  }
  if (clean.startsWith('audio/') && EXT_FROM_AUDIO_MIME[clean]) {
    return clean;
  }
  return '';
}

function base64ToUint8Array(b64) {
  const clean = String(b64 || '').replace(/^data:[^,]+,/i, '').replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  await ensureM142Schema(env.DB);
  const secret = String((env && env.STUDENT_TOKEN_SECRET) || '').trim();
  const token = extractStudentToken(request);
  const claims = token && secret ? await verifyStudentToken(token, secret) : null;

  let body = null;
  let form = null;
  let targetStudentId = '';
  const reqCt = String(request.headers.get('Content-Type') || '').toLowerCase();

  if (reqCt.includes('multipart/form-data')) {
    try {
      form = await request.formData();
      targetStudentId = String(form.get('studentId') || '').trim();
    } catch (_) {
      return jsonResponse({ error: 'Invalid multipart upload payload' }, 400, request, env);
    }
  } else {
    try {
      body = await request.json();
      targetStudentId = String((body && body.studentId) || '').trim();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON or multipart upload payload' }, 400, request, env);
    }
  }

  let row = null;
  if (claims) {
    if (claims.deviceId) {
      const devCheck = await verifyPortalDeviceActive(env.DB, claims.deviceId, claims.studentId);
      if (!devCheck.ok) {
        return jsonResponse({
          error: 'This device was signed out by your tutor. Ask your tutor for a new Student Code.',
          code: 'DEVICE_REVOKED'
        }, 401, request, env);
      }
    }
    row = await env.DB.prepare(
      'SELECT * FROM students WHERE id = ? AND school_id = ? AND archived = 0'
    ).bind(claims.studentId, claims.schoolId).first();
  } else {
    const auth = await requireClerkAuth(context);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    if (targetStudentId) {
      const isSuperAdmin = String((user && user.role) || '').toLowerCase() === 'super_admin';
      row = isSuperAdmin
        ? await env.DB.prepare('SELECT * FROM students WHERE id = ? AND archived = 0').bind(targetStudentId).first()
        : await env.DB.prepare(
            `SELECT s.* FROM students s
             LEFT JOIN student_guardians sg ON sg.student_id = s.id
             WHERE s.id = ? AND s.archived = 0
               AND (s.owner_user_id = ? OR s.adult_user_id = ? OR sg.guardian_user_id = ?)
             LIMIT 1`
          ).bind(targetStudentId, user.id, user.id, user.id).first();
    }
    if (row && row.owner_user_id !== user.id) {
      const clientDevId = extractClientDeviceId(request, body);
      const devRes = await verifyFamilyDeviceIfEnrolled(env.DB, row.id, clientDevId);
      if (!devRes.ok) {
        return jsonResponse({
          error: 'This device is not authorized or was signed out. Ask your tutor for the current Connect Code.',
          code: 'DEVICE_REVOKED'
        }, 401, request, env);
      }
    }
  }

  if (!row) {
    return jsonResponse({ error: 'Student record not found' }, 404, request, env);
  }

  const [subRow, ownerRow] = await Promise.all([
    env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(row.id).first().catch(() => null),
    env.DB.prepare('SELECT id, free_student_portals FROM users WHERE id = ?').bind(row.owner_user_id).first().catch(() => null)
  ]);
  const access = evaluateStudentPortalAccess(subRow, row, ownerRow);
  if (access.readOnly) {
    return jsonResponse({
      error: 'Portal is in Read-Only Mode. Reactivate subscription to upload practice recordings.',
      code: 'SUBSCRIPTION_READ_ONLY',
      readOnly: true
    }, 402, request, env);
  }

  if (!env.MEDIA_BUCKET) {
    return jsonResponse({ error: 'R2 media bucket is not configured' }, 500, request, env);
  }

  let bytes = null;
  let contentType = '';
  let originalName = 'practice-recording';

  if (form) {
    const file = form.get('file');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return jsonResponse({ error: 'Missing audio file in form data' }, 400, request, env);
    }
    originalName = String(file.name || 'practice-recording').slice(0, 180);
    contentType = isAllowedAudioMime(file.type || form.get('contentType') || '');
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    originalName = String((body && body.originalName) || 'practice-recording').slice(0, 180);
    const dataUrl = String((body && body.dataUrl) || '');
    const dataUrlMime = dataUrl.startsWith('data:') ? dataUrl.slice(5).split(/[;,]/)[0] : '';
    contentType = isAllowedAudioMime((body && body.contentType) || dataUrlMime);
    const rawB64 = String((body && body.base64) || dataUrl || '');
    if (!rawB64) {
      return jsonResponse({ error: 'Missing base64 audio payload' }, 400, request, env);
    }
    bytes = base64ToUint8Array(rawB64);
  }

  if (!contentType) {
    return jsonResponse({ error: 'Unsupported audio format. Allowed: webm, ogg, m4a, mp3, wav.' }, 400, request, env);
  }
  if (!bytes || bytes.byteLength === 0) {
    return jsonResponse({ error: 'Empty audio payload' }, 400, request, env);
  }
  if (bytes.byteLength > MAX_AUDIO_BYTES) {
    return jsonResponse({ error: 'Audio recording exceeds 10 MB limit' }, 413, request, env);
  }

  const ext = EXT_FROM_AUDIO_MIME[contentType] || 'webm';
  const safeSchool = String(row.school_id || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeStudent = String(row.id || 'student').replace(/[^a-zA-Z0-9_-]/g, '_');
  const mediaKey = `schools/${safeSchool}/students/${safeStudent}/practice/${crypto.randomUUID()}.${ext}`;
  const nowIso = new Date().toISOString();

  await env.MEDIA_BUCKET.put(mediaKey, bytes, {
    httpMetadata: { contentType },
    customMetadata: {
      schoolId: row.school_id,
      studentId: row.id,
      uploadedBy: `student:${row.id}`
    }
  });

  try {
    await env.DB.prepare(
      `INSERT INTO media_objects (key, school_id, student_id, uploaded_by, content_type, byte_size, original_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      mediaKey,
      row.school_id,
      row.id,
      `student:${row.id}`,
      contentType,
      bytes.byteLength,
      originalName,
      nowIso
    ).run();
  } catch (err) {
    await env.MEDIA_BUCKET.delete(mediaKey).catch(() => {});
    throw err;
  }

  return jsonResponse({
    ok: true,
    mediaKey,
    contentType,
    byteSize: bytes.byteLength,
    url: `/api/media/${mediaKey}`
  }, 201, request, env);
}
