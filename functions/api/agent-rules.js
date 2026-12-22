/**
 * Layer 3 Personal Tutor Rules API (Cloudflare Pages Function)
 * Routes: GET / POST / PATCH / DELETE /api/agent-rules
 * Enforces strict tenant (school_id) and owner (tutor_user_id) isolation.
 */

import { handleOptions, jsonResponse } from './_lib/cors.js';
import { requireTutorAuth, requireTutorWriteAccess } from './_lib/auth.js';

const ensuredAgentRulesDbs = new WeakSet();
const MAX_RULES_PER_TUTOR = 200;
const MAX_RULE_TEXT_LENGTH = 500;

async function ensureAgentRulesTable(db) {
  if (!db || ensuredAgentRulesDbs.has(db)) return;
  try {
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS agent_rules (
        id TEXT PRIMARY KEY,
        tutor_user_id TEXT NOT NULL,
        school_id TEXT NOT NULL,
        scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'student')),
        student_id TEXT DEFAULT NULL,
        rule_text TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    ).run();
    await db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_agent_rules_tutor ON agent_rules(tutor_user_id, school_id, enabled)'
    ).run();
    await db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_agent_rules_student ON agent_rules(school_id, student_id)'
    ).run();
    ensuredAgentRulesDbs.add(db);
  } catch (_) {
    // Allow mock DB harnesses that do not implement DDL statements to continue cleanly
    ensuredAgentRulesDbs.add(db);
  }
}

function mapAgentRuleRow(row, studentNameMap = null) {
  if (!row) return null;
  const studentId = row.student_id ? String(row.student_id).trim() : null;
  return {
    id: String(row.id || ''),
    tutorUserId: String(row.tutor_user_id || ''),
    schoolId: String(row.school_id || ''),
    scope: row.scope === 'student' ? 'student' : 'global',
    studentId: studentId || null,
    studentName: (studentId && studentNameMap && studentNameMap.get(studentId)) || '',
    ruleText: String(row.rule_text || ''),
    enabled: Number(row.enabled) !== 0,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || '')
  };
}

function rejectStudentPortalRole(request, env) {
  const clientRole = (request.headers.get('X-TutorPilot-Role') || '').toLowerCase().trim();
  if (clientRole === 'student_portal') {
    return jsonResponse({ error: 'Student portal accounts cannot access Tutor AI rules.' }, 403, request, env);
  }
  return null;
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, POST, PATCH, DELETE, OPTIONS');
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const blocked = rejectStudentPortalRole(request, env);
  if (blocked) return blocked;

  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  await ensureAgentRulesTable(env.DB);

  const u = new URL(request.url);
  const onlyEnabled = u.searchParams.get('enabled') === '1';
  const studentIdFilter = String(u.searchParams.get('studentId') || '').trim();

  const where = ['tutor_user_id = ?', 'school_id = ?'];
  const binds = [auth.user.id, auth.user.school_id];
  if (onlyEnabled) {
    where.push('enabled = 1');
  }
  if (studentIdFilter) {
    where.push("(scope = 'global' OR student_id = ?)");
    binds.push(studentIdFilter);
  }

  const [rulesRes, studentsRes] = await Promise.all([
    env.DB.prepare(
      `SELECT * FROM agent_rules WHERE ${where.join(' AND ')} ORDER BY created_at DESC`
    ).bind(...binds).all().catch(() => ({ results: [] })),
    env.DB.prepare(
      'SELECT id, name FROM students WHERE school_id = ?'
    ).bind(auth.user.school_id).all().catch(() => ({ results: [] }))
  ]);

  const studentNameMap = new Map();
  for (const s of ((studentsRes && studentsRes.results) || [])) {
    if (s && s.id) studentNameMap.set(String(s.id), String(s.name || ''));
  }

  const rules = ((rulesRes && rulesRes.results) || [])
    .map(r => mapAgentRuleRow(r, studentNameMap))
    .filter(Boolean);

  return jsonResponse({ ok: true, rules }, 200, request, env);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const blocked = rejectStudentPortalRole(request, env);
  if (blocked) return blocked;

  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  await ensureAgentRulesTable(env.DB);

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const ruleText = String((body && (body.ruleText ?? body.rule_text)) || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_RULE_TEXT_LENGTH);
  if (!ruleText) {
    return jsonResponse({ error: 'ruleText is required' }, 400, request, env);
  }

  const requestedScope = String((body && body.scope) || 'global').toLowerCase().trim();
  const rawStudentId = String((body && (body.studentId ?? body.student_id)) || '').trim();
  const scope = (requestedScope === 'student' || Boolean(rawStudentId)) ? 'student' : 'global';

  let verifiedStudentId = null;
  let verifiedStudentName = '';
  if (scope === 'student') {
    if (!rawStudentId) {
      return jsonResponse({ error: 'studentId is required when scope is student' }, 400, request, env);
    }
    const stu = await env.DB.prepare(
      'SELECT id, name FROM students WHERE id = ? AND school_id = ?'
    ).bind(rawStudentId, auth.user.school_id).first();
    if (!stu) {
      return jsonResponse({ error: 'Student not found in your workspace' }, 404, request, env);
    }
    verifiedStudentId = String(stu.id);
    verifiedStudentName = String(stu.name || '');
  }

  const existingRes = await env.DB.prepare(
    'SELECT * FROM agent_rules WHERE tutor_user_id = ? AND school_id = ? ORDER BY created_at DESC'
  ).bind(auth.user.id, auth.user.school_id).all().catch(() => ({ results: [] }));
  const existingList = (existingRes && existingRes.results) || [];

  // Deduplicate identical rule text in the same scope/student
  const dup = existingList.find(r =>
    r &&
    String(r.scope || 'global') === scope &&
    String(r.student_id || '') === String(verifiedStudentId || '') &&
    String(r.rule_text || '').trim().toLowerCase() === ruleText.toLowerCase()
  );
  const nowIso = new Date().toISOString();

  if (dup) {
    const enabledVal = body && body.enabled === false ? 0 : 1;
    await env.DB.prepare(
      'UPDATE agent_rules SET rule_text = ?, enabled = ?, updated_at = ? WHERE id = ? AND tutor_user_id = ? AND school_id = ?'
    ).bind(ruleText, enabledVal, nowIso, dup.id, auth.user.id, auth.user.school_id).run();
    const updatedRow = await env.DB.prepare(
      'SELECT * FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?'
    ).bind(dup.id, auth.user.id, auth.user.school_id).first();
    const nameMap = verifiedStudentId ? new Map([[verifiedStudentId, verifiedStudentName]]) : null;
    return jsonResponse({
      ok: true,
      deduplicated: true,
      rule: mapAgentRuleRow(updatedRow || { ...dup, rule_text: ruleText, enabled: enabledVal, updated_at: nowIso }, nameMap)
    }, 200, request, env);
  }

  if (existingList.length >= MAX_RULES_PER_TUTOR) {
    return jsonResponse({ error: `Maximum of ${MAX_RULES_PER_TUTOR} personal rules reached. Remove an old rule first.` }, 400, request, env);
  }

  const id = 'arule_' + crypto.randomUUID().replace(/-/g, '').slice(0, 18);
  const enabledInt = body && body.enabled === false ? 0 : 1;

  await env.DB.prepare(
    `INSERT INTO agent_rules (
      id, tutor_user_id, school_id, scope, student_id, rule_text, enabled, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    auth.user.id,
    auth.user.school_id,
    scope,
    verifiedStudentId,
    ruleText,
    enabledInt,
    nowIso,
    nowIso
  ).run();

  const saved = await env.DB.prepare(
    'SELECT * FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?'
  ).bind(id, auth.user.id, auth.user.school_id).first();
  const nameMap = verifiedStudentId ? new Map([[verifiedStudentId, verifiedStudentName]]) : null;

  return jsonResponse({
    ok: true,
    rule: mapAgentRuleRow(saved || {
      id,
      tutor_user_id: auth.user.id,
      school_id: auth.user.school_id,
      scope,
      student_id: verifiedStudentId,
      rule_text: ruleText,
      enabled: enabledInt,
      created_at: nowIso,
      updated_at: nowIso
    }, nameMap)
  }, 201, request, env);
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  const blocked = rejectStudentPortalRole(request, env);
  if (blocked) return blocked;

  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  await ensureAgentRulesTable(env.DB);

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const ruleId = String((body && (body.id || body.ruleId)) || '').trim();
  if (!ruleId) {
    return jsonResponse({ error: 'Rule id is required' }, 400, request, env);
  }

  const existing = await env.DB.prepare(
    'SELECT * FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?'
  ).bind(ruleId, auth.user.id, auth.user.school_id).first();
  if (!existing) {
    return jsonResponse({ error: 'Personal rule not found in your account' }, 404, request, env);
  }

  const nextText = (body.ruleText !== undefined || body.rule_text !== undefined)
    ? String(body.ruleText ?? body.rule_text).replace(/\s+/g, ' ').trim().slice(0, MAX_RULE_TEXT_LENGTH)
    : String(existing.rule_text || '');
  if (!nextText) {
    return jsonResponse({ error: 'ruleText cannot be empty' }, 400, request, env);
  }

  const nextEnabled = body.enabled !== undefined
    ? (body.enabled ? 1 : 0)
    : (Number(existing.enabled) !== 0 ? 1 : 0);

  let nextScope = existing.scope === 'student' ? 'student' : 'global';
  let nextStudentId = existing.student_id || null;
  if (body.scope !== undefined || body.studentId !== undefined || body.student_id !== undefined) {
    const reqScope = String(body.scope ?? nextScope).toLowerCase().trim();
    const reqStuId = String((body.studentId ?? body.student_id) ?? (nextStudentId || '')).trim();
    if (reqScope === 'global') {
      nextScope = 'global';
      nextStudentId = null;
    } else {
      if (!reqStuId) return jsonResponse({ error: 'studentId is required for student-scoped rule' }, 400, request, env);
      const stu = await env.DB.prepare('SELECT id FROM students WHERE id = ? AND school_id = ?')
        .bind(reqStuId, auth.user.school_id).first();
      if (!stu) return jsonResponse({ error: 'Student not found in your workspace' }, 404, request, env);
      nextScope = 'student';
      nextStudentId = String(stu.id);
    }
  }

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE agent_rules
     SET scope = ?, student_id = ?, rule_text = ?, enabled = ?, updated_at = ?
     WHERE id = ? AND tutor_user_id = ? AND school_id = ?`
  ).bind(nextScope, nextStudentId, nextText, nextEnabled, nowIso, ruleId, auth.user.id, auth.user.school_id).run();

  const updated = await env.DB.prepare(
    'SELECT * FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?'
  ).bind(ruleId, auth.user.id, auth.user.school_id).first();

  return jsonResponse({
    ok: true,
    rule: mapAgentRuleRow(updated || {
      ...existing,
      scope: nextScope,
      student_id: nextStudentId,
      rule_text: nextText,
      enabled: nextEnabled,
      updated_at: nowIso
    })
  }, 200, request, env);
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  const blocked = rejectStudentPortalRole(request, env);
  if (blocked) return blocked;

  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  await ensureAgentRulesTable(env.DB);

  const u = new URL(request.url);
  let body = {};
  try {
    if (request.headers.get('content-type')?.includes('application/json')) {
      body = await request.json();
    }
  } catch (_) {}

  const ruleId = String(u.searchParams.get('id') || (body && (body.id || body.ruleId)) || '').trim();
  if (!ruleId) {
    return jsonResponse({ error: 'Rule id is required' }, 400, request, env);
  }

  const res = await env.DB.prepare(
    'DELETE FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?'
  ).bind(ruleId, auth.user.id, auth.user.school_id).run();
  const deleted = Number((res && res.meta && res.meta.changes) || 0);
  if (deleted === 0) {
    return jsonResponse({ error: 'Personal rule not found in your account' }, 404, request, env);
  }

  return jsonResponse({ ok: true, deletedId: ruleId, deleted }, 200, request, env);
}
