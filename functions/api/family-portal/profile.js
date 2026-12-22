import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireClerkAuth } from '../_lib/auth.js';
import { ensureM142Schema, safeJsonParse } from '../_lib/billing_config.js';
import { extractClientDeviceId, verifyFamilyDeviceIfEnrolled } from '../_lib/devices.js';

export async function applyParentProfileSyncToDb(db, user, body) {
  await ensureM142Schema(db);
  const studentId = String((body && body.studentId) || '').trim();
  if (!studentId) {
    return { status: 400, data: { error: 'studentId is required' } };
  }

  // Verify the authenticated Parent, Adult Self-Payer, or Super Admin is authorized for this student
  const isSuperAdmin = String((user && user.role) || '').toLowerCase() === 'super_admin';
  const stuRow = isSuperAdmin
    ? await db.prepare('SELECT * FROM students WHERE id = ? AND archived = 0').bind(studentId).first()
    : await db.prepare(
        `SELECT DISTINCT s.*
         FROM students s
         LEFT JOIN student_guardians sg ON sg.student_id = s.id
         WHERE s.id = ?
           AND s.archived = 0
           AND (
             s.adult_user_id = ?
             OR sg.guardian_user_id = ?
             OR (lower(sg.guardian_email) = lower(?) AND sg.guardian_email != '')
           )`
      ).bind(studentId, user.id, user.id, user.email || '').first();

  if (!stuRow) {
    return { status: 403, data: { error: 'Forbidden: student is not linked to your account' } };
  }

  const nowIso = new Date().toISOString();
  const profile = safeJsonParse(stuRow.profile_json, {});
  const curPc = (profile.parentContact && typeof profile.parentContact === 'object')
    ? profile.parentContact
    : { name: '', phone: '', email: '' };
  const curSc = (profile.studentContact && typeof profile.studentContact === 'object')
    ? profile.studentContact
    : { phone: '', email: '' };

  const pickStr = (val, fallback, maxLen = 200) => {
    if (val === undefined || val === null) return String(fallback || '').trim().slice(0, maxLen);
    return String(val).trim().slice(0, maxLen);
  };

  const reqChannel = body.preferredChannel === 'sms' ? 'sms' : (body.preferredChannel === 'whatsapp' ? 'whatsapp' : '');
  const nextPc = {
    name: pickStr(body.parentName, curPc.name, 120),
    phone: pickStr(body.parentPhone, curPc.phone, 60),
    email: pickStr(body.parentEmail, curPc.email || user.email || '', 160).toLowerCase(),
    preferredChannel: reqChannel || curPc.preferredChannel || 'whatsapp'
  };
  const nextSc = {
    phone: pickStr(body.studentPhone, curSc.phone, 60),
    email: pickStr(body.studentEmail, curSc.email, 160).toLowerCase(),
    preferredChannel: reqChannel || curSc.preferredChannel || 'whatsapp'
  };

  const nextNameHe = body.studentNameHe !== undefined
    ? String(body.studentNameHe || '').trim().slice(0, 120)
    : String(profile.nameHe || '').trim();

  let nextTargetEndDate = String(profile.targetEndDate || '').trim();
  if (body.targetEndDate !== undefined) {
    const rawDate = String(body.targetEndDate || '').trim();
    if (rawDate === '' || /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      nextTargetEndDate = rawDate;
    } else {
      return { status: 400, data: { error: 'targetEndDate must be YYYY-MM-DD' } };
    }
  }

  const nextShortNote = body.shortNote !== undefined
    ? String(body.shortNote || '').trim().slice(0, 200)
    : String(profile.shortNote || '').trim();

  const nextIntakeNotes = body.parentIntakeNotes !== undefined
    ? String(body.parentIntakeNotes || '').trim().slice(0, 2000)
    : String(profile.parentIntakeNotes || '').trim();

  const updatedProfile = {
    ...profile,
    parentContact: nextPc,
    studentContact: nextSc,
    nameHe: nextNameHe,
    targetEndDate: nextTargetEndDate,
    shortNote: nextShortNote,
    parentIntakeNotes: nextIntakeNotes,
    parentProfileUpdatedAt: nowIso
  };

  await db.prepare(
    'UPDATE students SET profile_json = ?, updated_by = ?, updated_at = ? WHERE id = ?'
  ).bind(
    JSON.stringify(updatedProfile),
    nextPc.name || user.full_name || user.email || 'Parent',
    nowIso,
    stuRow.id
  ).run();

  await db.prepare(
    `UPDATE student_guardians
     SET guardian_name = ?, guardian_phone = ?
     WHERE student_id = ?
       AND (guardian_user_id = ? OR (lower(guardian_email) = lower(?) AND guardian_email != ''))`
  ).bind(
    nextPc.name || user.full_name || '',
    nextPc.phone || '',
    stuRow.id,
    user.id,
    user.email || ''
  ).run().catch(() => {});

  return {
    status: 200,
    data: {
      ok: true,
      studentId: stuRow.id,
      parentContact: nextPc,
      studentContact: nextSc,
      nameHe: nextNameHe,
      targetEndDate: nextTargetEndDate,
      shortNote: nextShortNote,
      parentIntakeNotes: nextIntakeNotes,
      parentProfileUpdatedAt: nowIso
    }
  };
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'PUT, OPTIONS');
}

export async function onRequestPut(context) {
  const auth = await requireClerkAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const targetStuId = String((body && body.studentId) || '').trim();
  if (targetStuId) {
    const devRes = await verifyFamilyDeviceIfEnrolled(env.DB, targetStuId, extractClientDeviceId(request, body));
    if (!devRes.ok) {
      return jsonResponse({
        error: 'This device is not authorized or was signed out. Ask your tutor for the current Connect Code.',
        code: 'DEVICE_REVOKED'
      }, 401, request, env);
    }
  }

  const res = await applyParentProfileSyncToDb(env.DB, auth.user, body);
  return jsonResponse(res.data, res.status, request, env);
}
