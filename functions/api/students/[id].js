import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireTutorAuth, requireTutorWriteAccess } from '../_lib/auth.js';
import { ensureM142Schema } from '../_lib/billing_config.js';
import { loadStudentBillingSnapshot } from '../_lib/ledger_ops.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';
import { mapStudentRowToClient } from '../workspace/bootstrap.js';
import { buildStudentDbFields, prepareStudentSaveForDb, syncStudentTypeSideEffects } from './index.js';
import { collectMediaKeysFromStudentRow, cleanupSupersededMediaKeys } from '../_lib/r2_cleanup.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, PUT, DELETE, OPTIONS');
}

export async function onRequestGet(context) {
  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  await ensureM142Schema(context.env.DB);
  const studentId = String((context.params && context.params.id) || '').trim();
  const row = await context.env.DB.prepare(
    'SELECT * FROM students WHERE id = ? AND school_id = ?'
  ).bind(studentId, auth.user.school_id).first();
  if (!row) {
    return jsonResponse({ error: 'Student not found' }, 404, context.request, context.env);
  }
  const snap = await loadStudentBillingSnapshot(context.env.DB, row).catch(() => null);
  const stuAccess = evaluateStudentPortalAccess(snap && snap.subscription, row, auth.user);
  const portalUnlocked = Boolean(auth.user.free_student_portals || (stuAccess && stuAccess.canLogin));
  const mapped = mapStudentRowToClient(row);
  return jsonResponse({
    student: {
      ...mapped,
      portalStatus: stuAccess.portalStatus,
      portalUnlocked,
      parentConnectCode: row.parent_connect_code || '',
      studentAccessCode: portalUnlocked ? mapped.studentAccessCode : '',
      ...(snap ? { ledger: snap.ledger, sessionInstances: snap.sessions.slice(0, 250), recentPayments: (snap.payments || []).slice(0, 50) } : {})
    }
  }, 200, context.request, context.env);
}

export async function onRequestPut(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env, params } = context;
  await ensureM142Schema(env.DB);
  const studentId = String((params && params.id) || '').trim();
  if (!studentId) return jsonResponse({ error: 'Student ID required' }, 400, request, env);

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const anyExisting = await env.DB.prepare('SELECT * FROM students WHERE id = ?').bind(studentId).first();
  if (anyExisting && anyExisting.school_id !== auth.user.school_id) {
    return jsonResponse({ error: 'Forbidden' }, 403, request, env);
  }

  const f = buildStudentDbFields({ ...body, id: studentId }, anyExisting, auth.user);
  const prep = await prepareStudentSaveForDb(env.DB, auth.user, f, anyExisting);
  if (prep.conflictError) {
    return jsonResponse({ error: prep.conflictError, code: 'DUPLICATE_STUDENT_CODE' }, 409, request, env);
  }
  const forceConnFlag = prep.forceUpdateConnectCode ? 1 : 0;

  await env.DB.prepare(
    `INSERT INTO students (
      id, school_id, owner_user_id, name, access_code, avatar_media_key,
      status, archived, archived_at, sort_order, parsha_or_date, profile_json,
      private_notes, shared_notes_json, skills_json, schedule_json, progress_json,
      updated_by, created_at, updated_at,
      learner_type, portal_status, parent_connect_code, lesson_rate_cents, lesson_currency,
      custom_billing_policy_json, opening_lessons_taught, opening_balance_cents
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      access_code = excluded.access_code,
      avatar_media_key = excluded.avatar_media_key,
      status = excluded.status,
      archived = excluded.archived,
      archived_at = excluded.archived_at,
      sort_order = excluded.sort_order,
      parsha_or_date = excluded.parsha_or_date,
      profile_json = excluded.profile_json,
      private_notes = excluded.private_notes,
      shared_notes_json = excluded.shared_notes_json,
      skills_json = excluded.skills_json,
      schedule_json = excluded.schedule_json,
      progress_json = excluded.progress_json,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at,
      learner_type = excluded.learner_type,
      parent_connect_code = CASE WHEN ? = 1 OR students.parent_connect_code = '' OR students.parent_connect_code IS NULL THEN excluded.parent_connect_code ELSE students.parent_connect_code END,
      lesson_rate_cents = excluded.lesson_rate_cents,
      lesson_currency = excluded.lesson_currency,
      custom_billing_policy_json = excluded.custom_billing_policy_json,
      opening_lessons_taught = excluded.opening_lessons_taught,
      opening_balance_cents = excluded.opening_balance_cents`
  ).bind(
    f.id, f.school_id, f.owner_user_id, f.name, f.access_code, f.avatar_media_key,
    f.status, f.archived, f.archived_at, f.sort_order, f.parsha_or_date, f.profile_json,
    f.private_notes, f.shared_notes_json, f.skills_json, f.schedule_json, f.progress_json,
    f.updated_by, f.created_at, f.updated_at,
    f.learner_type, f.portal_status, f.parent_connect_code, f.lesson_rate_cents, f.lesson_currency,
    f.custom_billing_policy_json, f.opening_lessons_taught, f.opening_balance_cents,
    forceConnFlag
  ).run();

  await syncStudentTypeSideEffects(env.DB, f, anyExisting);

  if (anyExisting) {
    await cleanupSupersededMediaKeys(
      env,
      env.DB,
      auth.user.school_id,
      collectMediaKeysFromStudentRow(anyExisting),
      collectMediaKeysFromStudentRow(f)
    );
  }

  const saved = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?').bind(studentId, auth.user.school_id).first();
  let studentOut = saved ? mapStudentRowToClient(saved) : null;
  if (studentOut && saved) {
    const snap = await loadStudentBillingSnapshot(env.DB, saved).catch(() => null);
    const stuAccess = evaluateStudentPortalAccess(snap && snap.subscription, saved, auth.user);
    const portalUnlocked = Boolean(auth.user.free_student_portals || (stuAccess && stuAccess.canLogin));
    studentOut = {
      ...studentOut,
      portalStatus: stuAccess.portalStatus,
      portalUnlocked,
      parentConnectCode: saved.parent_connect_code || f.parent_connect_code || '',
      studentAccessCode: portalUnlocked ? studentOut.studentAccessCode : '',
      ...(snap ? { ledger: snap.ledger, sessionInstances: snap.sessions.slice(0, 250), recentPayments: (snap.payments || []).slice(0, 50) } : {})
    };
  }
  return jsonResponse({ ok: true, student: studentOut }, 200, request, env);
}

export async function onRequestDelete(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env, params } = context;
  const studentId = String((params && params.id) || '').trim();
  const row = await env.DB.prepare('SELECT id, school_id FROM students WHERE id = ?').bind(studentId).first();
  if (!row) return jsonResponse({ error: 'Student not found' }, 404, request, env);
  if (row.school_id !== auth.user.school_id) return jsonResponse({ error: 'Forbidden' }, 403, request, env);

  // Clean up R2 media objects tied exclusively to this student
  const mediaRows = await env.DB.prepare('SELECT key FROM media_objects WHERE student_id = ? AND school_id = ?').bind(studentId, auth.user.school_id).all();
  for (const m of ((mediaRows && mediaRows.results) || [])) {
    if (env.MEDIA_BUCKET && m && m.key) {
      await env.MEDIA_BUCKET.delete(m.key).catch(() => {});
    }
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM media_objects WHERE student_id = ? AND school_id = ?').bind(studentId, auth.user.school_id),
    env.DB.prepare('DELETE FROM students WHERE id = ? AND school_id = ?').bind(studentId, auth.user.school_id)
  ]);

  return jsonResponse({ ok: true, deletedId: studentId }, 200, request, env);
}
