import { buildCorsHeaders, handleOptions, jsonResponse } from '../_lib/cors.js';
import { verifyClerkJwt, requireTutorWriteAccess } from '../_lib/auth.js';
import { verifyStudentToken, verifyMediaToken } from '../_lib/crypto.js';

function resolveKeyParam(params, urlStr) {
  const seg = params && params.key;
  if (Array.isArray(seg) && seg.length > 0) {
    return seg.map(s => decodeURIComponent(s)).join('/');
  }
  if (typeof seg === 'string' && seg) {
    return decodeURIComponent(seg);
  }
  try {
    const u = new URL(urlStr);
    const idx = u.pathname.indexOf('/api/media/');
    if (idx >= 0) return decodeURIComponent(u.pathname.slice(idx + '/api/media/'.length));
  } catch (_) {}
  return '';
}

const MIME_BY_EXT = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif'
};

export function resolveMediaContentType(metaType, objType, mediaKey) {
  const raw = String(metaType || objType || '').split(';')[0].trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream') {
    if (raw === 'audio/x-m4a' || raw === 'audio/m4a') return 'audio/mp4';
    return raw;
  }
  const keyStr = String(mediaKey || '').trim().toLowerCase();
  const dotIdx = keyStr.lastIndexOf('.');
  if (dotIdx >= 0) {
    const ext = keyStr.slice(dotIdx + 1).replace(/[^a-z0-9]/g, '');
    if (MIME_BY_EXT[ext]) return MIME_BY_EXT[ext];
  }
  return raw || 'application/octet-stream';
}

async function isMediaAssignedToStudents(db, schoolId, studentIds, mediaKey) {
  if (!db || !schoolId || !mediaKey || !Array.isArray(studentIds) || studentIds.length === 0) return false;
  const cleanIds = studentIds.map(id => String(id || '').trim()).filter(Boolean);
  if (cleanIds.length === 0) return false;
  const encodedSeg = mediaKey.split('/').map(encodeURIComponent).join('/');
  const fullEncoded = encodeURIComponent(mediaKey);
  const placeholders = cleanIds.map(() => '?').join(', ');
  const rowsRes = await db.prepare(
    `SELECT skills_json FROM students WHERE id IN (${placeholders}) AND school_id = ? AND archived = 0`
  ).bind(...cleanIds, schoolId).all().catch(() => null);
  const rows = (rowsRes && Array.isArray(rowsRes.results)) ? rowsRes.results : [];
  return rows.some(r => {
    const s = String((r && r.skills_json) || '');
    return s && (s.includes(mediaKey) || s.includes(encodedSeg) || s.includes(fullEncoded));
  });
}

export async function authorizeMediaRequest(request, env, mediaMeta) {
  const u = new URL(request.url);
  const authHeader = request.headers.get('Authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const studentToken = (
    request.headers.get('X-Student-Token') ||
    u.searchParams.get('st') ||
    ''
  ).trim();

  if (studentToken && env.STUDENT_TOKEN_SECRET) {
    const stClaims = await verifyStudentToken(studentToken, env.STUDENT_TOKEN_SECRET);
    if (stClaims && stClaims.schoolId === mediaMeta.school_id) {
      let stuDevOk = true;
      if (env && env.DB) {
        try {
          const stuDevsRes = await env.DB.prepare(
            "SELECT id, revoked_at FROM portal_devices WHERE student_id = ? AND portal_role = 'student'"
          ).bind(stClaims.studentId).all();
          const stuDevs = (stuDevsRes && stuDevsRes.results) || [];
          if (stuDevs.length > 0) {
            const matched = stClaims.deviceId ? stuDevs.find(d => d && d.id === stClaims.deviceId) : null;
            if (!matched || (matched.revoked_at && String(matched.revoked_at).trim() !== '')) {
              stuDevOk = false;
            }
          }
        } catch (_) {}
      }
      if (stuDevOk) {
        if (!mediaMeta.student_id || mediaMeta.student_id === stClaims.studentId) {
          return { authorized: true, actorType: 'student' };
        }
        if (await isMediaAssignedToStudents(env.DB, stClaims.schoolId, [stClaims.studentId], mediaMeta.key)) {
          return { authorized: true, actorType: 'student' };
        }
      }
    }
  }

  const mediaToken = (u.searchParams.get('mt') || '').trim();
  const mediaSecret = String((env && (env.STUDENT_TOKEN_SECRET || env.API_KEY_ENCRYPTION_SECRET)) || '').trim();
  if (mediaToken && mediaSecret) {
    const mtClaims = await verifyMediaToken(mediaToken, mediaSecret);
    if (mtClaims) {
      const allowedSchools = Array.isArray(mtClaims.schoolIds)
        ? mtClaims.schoolIds
        : (mtClaims.schoolId ? [mtClaims.schoolId] : []);
      if (allowedSchools.includes(mediaMeta.school_id)) {
        const allowedStudents = Array.isArray(mtClaims.studentIds) ? mtClaims.studentIds : null;
        if (!allowedStudents || !mediaMeta.student_id || allowedStudents.includes(mediaMeta.student_id)) {
          return { authorized: true, actorType: allowedStudents ? 'family' : 'tutor' };
        }
        if (await isMediaAssignedToStudents(env.DB, mediaMeta.school_id, allowedStudents, mediaMeta.key)) {
          return { authorized: true, actorType: 'family' };
        }
      }
    }
  }

  const tutorToken = bearer || (u.searchParams.get('t') || '').trim();
  if (tutorToken) {
    const clerkProfile = await verifyClerkJwt(tutorToken, env);
    if (clerkProfile && env && env.DB) {
      const user = await env.DB.prepare(
        'SELECT id, email, school_id, role, account_type, account_status FROM users WHERE id = ?'
      ).bind(clerkProfile.sub).first().catch(() => null);
      if (user && user.account_status !== 'suspended') {
        if (user.school_id === mediaMeta.school_id) {
          return { authorized: true, actorType: 'tutor', user };
        }
        const targetStudentId = String(mediaMeta.student_id || '').trim();
        if (targetStudentId) {
          const directLink = await env.DB.prepare(
            `SELECT s.id FROM students s
             LEFT JOIN student_guardians sg ON sg.student_id = s.id
             WHERE s.id = ? AND s.archived = 0
               AND (s.adult_user_id = ? OR sg.guardian_user_id = ?)
             LIMIT 1`
          ).bind(targetStudentId, user.id, user.id).first().catch(() => null);
          if (directLink) {
            return { authorized: true, actorType: 'family', user };
          }
          const linkedRowsRes = await env.DB.prepare(
            `SELECT DISTINCT s.id FROM students s
             LEFT JOIN student_guardians sg ON sg.student_id = s.id
             WHERE s.school_id = ? AND s.archived = 0
               AND (s.adult_user_id = ? OR sg.guardian_user_id = ?)`
          ).bind(mediaMeta.school_id, user.id, user.id).all().catch(() => null);
          const linkedIds = ((linkedRowsRes && linkedRowsRes.results) || []).map(r => r.id).filter(Boolean);
          if (await isMediaAssignedToStudents(env.DB, mediaMeta.school_id, linkedIds, mediaMeta.key)) {
            return { authorized: true, actorType: 'family', user };
          }
        } else {
          const schoolLink = await env.DB.prepare(
            `SELECT s.id FROM students s
             LEFT JOIN student_guardians sg ON sg.student_id = s.id
             WHERE s.school_id = ? AND s.archived = 0
               AND (s.adult_user_id = ? OR sg.guardian_user_id = ?)
             LIMIT 1`
          ).bind(mediaMeta.school_id, user.id, user.id).first().catch(() => null);
          if (schoolLink) {
            return { authorized: true, actorType: 'family', user };
          }
        }
      }
    }
  }

  return { authorized: false };
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, HEAD, DELETE, OPTIONS');
}

function parseSingleByteRange(rangeHeader) {
  if (!rangeHeader || typeof rangeHeader !== 'string') return null;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!m || (!m[1] && !m[2])) return null;
  if (m[1] && m[2]) {
    const start = parseInt(m[1], 10);
    const end = parseInt(m[2], 10);
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
    return { type: 'bounded', offset: start, length: end - start + 1, start, end };
  }
  if (m[1]) {
    const start = parseInt(m[1], 10);
    if (Number.isNaN(start)) return null;
    return { type: 'open', offset: start, start };
  }
  const suffix = parseInt(m[2], 10);
  if (Number.isNaN(suffix) || suffix <= 0) return null;
  return { type: 'suffix', suffix };
}

export async function onRequestHead(context) {
  const { request, env, params } = context;
  const mediaKey = resolveKeyParam(params, request.url);
  if (!mediaKey) return jsonResponse({ error: 'Media key required' }, 400, request, env);

  const mediaMeta = await env.DB.prepare('SELECT * FROM media_objects WHERE key = ?').bind(mediaKey).first();
  if (!mediaMeta) return jsonResponse({ error: 'Media not found' }, 404, request, env);

  const authCheck = await authorizeMediaRequest(request, env, mediaMeta);
  if (!authCheck.authorized) {
    return jsonResponse({ error: 'Unauthorized media access' }, 403, request, env);
  }

  const headObj = await env.MEDIA_BUCKET.head(mediaKey);
  if (!headObj) return jsonResponse({ error: 'Media object missing from storage' }, 404, request, env);

  const cors = buildCorsHeaders(request, env, 'GET, HEAD, DELETE, OPTIONS');
  const headers = new Headers({
    ...cors,
    'Content-Type': resolveMediaContentType(mediaMeta.content_type, headObj.httpMetadata && headObj.httpMetadata.contentType, mediaKey),
    'Cache-Control': 'private, max-age=31536000, immutable',
    'Accept-Ranges': 'bytes',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range, ETag',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff'
  });
  if (headObj.httpEtag) {
    headers.set('ETag', headObj.httpEtag);
  }
  if (typeof headObj.size === 'number') {
    headers.set('Content-Length', String(headObj.size));
  }
  return new Response(null, { status: 200, headers });
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const mediaKey = resolveKeyParam(params, request.url);
  if (!mediaKey) return jsonResponse({ error: 'Media key required' }, 400, request, env);

  const mediaMeta = await env.DB.prepare('SELECT * FROM media_objects WHERE key = ?').bind(mediaKey).first();
  if (!mediaMeta) return jsonResponse({ error: 'Media not found' }, 404, request, env);

  const authCheck = await authorizeMediaRequest(request, env, mediaMeta);
  if (!authCheck.authorized) {
    return jsonResponse({ error: 'Unauthorized media access' }, 403, request, env);
  }

  const rangeHdr = request.headers.get('Range');
  const parsedRange = parseSingleByteRange(rangeHdr);
  let r2GetOpt = undefined;
  if (parsedRange) {
    if (parsedRange.type === 'bounded') {
      r2GetOpt = { range: { offset: parsedRange.offset, length: parsedRange.length } };
    } else if (parsedRange.type === 'open') {
      r2GetOpt = { range: { offset: parsedRange.offset } };
    } else if (parsedRange.type === 'suffix') {
      r2GetOpt = { range: { suffix: parsedRange.suffix } };
    }
  } else if (rangeHdr) {
    r2GetOpt = { range: request.headers };
  } else {
    r2GetOpt = { onlyIf: request.headers };
  }

  const r2Obj = await env.MEDIA_BUCKET.get(mediaKey, r2GetOpt);
  if (!r2Obj) return jsonResponse({ error: 'Media object missing from storage' }, 404, request, env);

  const cors = buildCorsHeaders(request, env, 'GET, HEAD, DELETE, OPTIONS');
  const headers = new Headers({
    ...cors,
    'Content-Type': resolveMediaContentType(mediaMeta.content_type, r2Obj.httpMetadata && r2Obj.httpMetadata.contentType, mediaKey),
    'Cache-Control': 'private, max-age=31536000, immutable',
    'Accept-Ranges': 'bytes',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range, ETag',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff'
  });
  if (r2Obj.httpEtag) {
    headers.set('ETag', r2Obj.httpEtag);
  }
  if (!rangeHdr && !('body' in r2Obj)) {
    return new Response(null, { status: 304, headers });
  }

  if (typeof r2Obj.size === 'number') {
    if (rangeHdr && r2Obj.size > 0) {
      let start = 0;
      let end = r2Obj.size - 1;
      if (r2Obj.range && typeof r2Obj.range.offset === 'number') {
        start = r2Obj.range.offset;
        const len = typeof r2Obj.range.length === 'number'
          ? r2Obj.range.length
          : Math.max(0, r2Obj.size - start);
        end = Math.min(r2Obj.size - 1, start + len - 1);
      } else if (r2Obj.range && typeof r2Obj.range.suffix === 'number') {
        const len = Math.min(r2Obj.size, r2Obj.range.suffix);
        start = Math.max(0, r2Obj.size - len);
        end = r2Obj.size - 1;
      } else if (parsedRange) {
        if (parsedRange.type === 'bounded') {
          start = parsedRange.start;
          end = Math.min(r2Obj.size - 1, parsedRange.end);
        } else if (parsedRange.type === 'open') {
          start = parsedRange.start;
          end = r2Obj.size - 1;
        } else if (parsedRange.type === 'suffix') {
          start = Math.max(0, r2Obj.size - parsedRange.suffix);
          end = r2Obj.size - 1;
        }
      }

      if (start >= r2Obj.size || start > end) {
        headers.set('Content-Range', `bytes */${r2Obj.size}`);
        return new Response(null, { status: 416, headers });
      }

      headers.set('Content-Range', `bytes ${start}-${end}/${r2Obj.size}`);
      headers.set('Content-Length', String(end - start + 1));
      return new Response(r2Obj.body, { status: 206, headers });
    }
    headers.set('Content-Length', String(r2Obj.size));
  }

  return new Response(r2Obj.body, { status: 200, headers });
}

export async function onRequestDelete(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env, params } = context;
  const mediaKey = resolveKeyParam(params, request.url);
  if (!mediaKey) return jsonResponse({ error: 'Media key required' }, 400, request, env);

  const mediaMeta = await env.DB.prepare('SELECT * FROM media_objects WHERE key = ?').bind(mediaKey).first();
  if (!mediaMeta) return jsonResponse({ error: 'Media not found' }, 404, request, env);

  if (mediaMeta.school_id !== auth.user.school_id) {
    return jsonResponse({ error: 'Tutor authorization required to delete media' }, 403, request, env);
  }

  if (env.MEDIA_BUCKET) await env.MEDIA_BUCKET.delete(mediaKey).catch(() => {});
  await env.DB.prepare('DELETE FROM media_objects WHERE key = ? AND school_id = ?').bind(mediaKey, mediaMeta.school_id).run();
  return jsonResponse({ ok: true, deletedKey: mediaKey }, 200, request, env);
}
