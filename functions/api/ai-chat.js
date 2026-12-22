import { handleOptions, jsonResponse } from './_lib/cors.js';
import { requireTutorAuth, requireTutorWriteAccess } from './_lib/auth.js';
import { safeJsonParse } from './_lib/billing_config.js';

const ensuredChatFallbackDbs = new WeakSet();

function buildChatCollectionKey(userId) {
  return `ai_chat_${String(userId || '').trim()}`;
}

async function ensureChatHistoryFallbackTable(db) {
  if (!db || ensuredChatFallbackDbs.has(db)) return;
  try {
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS ai_chat_histories (
        user_id TEXT NOT NULL,
        school_id TEXT NOT NULL,
        messages_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, school_id)
      )`
    ).run();
    ensuredChatFallbackDbs.add(db);
  } catch (_) {
    ensuredChatFallbackDbs.add(db);
  }
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, PUT, DELETE, OPTIONS');
}

export async function onRequestGet(context) {
  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;

  let row = await env.DB.prepare(
    'SELECT data_json, updated_at FROM curriculum_collections WHERE school_id = ? AND collection_type = ?'
  ).bind(auth.user.school_id, buildChatCollectionKey(auth.user.id)).first().catch(() => null);

  if (!row) {
    await ensureChatHistoryFallbackTable(env.DB);
    const fbRow = await env.DB.prepare(
      'SELECT messages_json AS data_json, updated_at FROM ai_chat_histories WHERE user_id = ? AND school_id = ?'
    ).bind(auth.user.id, auth.user.school_id).first().catch(() => null);
    if (fbRow) row = fbRow;
  }

  const messages = row ? safeJsonParse(row.data_json, []) : [];
  return jsonResponse({
    ok: true,
    messages: Array.isArray(messages) ? messages : [],
    updatedAt: (row && row.updated_at) || ''
  }, 200, request, env);
}

export async function onRequestPut(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;

  let body = {};
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400, request, env);
  }

  const raw = Array.isArray(body && body.messages) ? body.messages : [];
  const sanitized = raw.slice(-40).map(m => ({
    role: m && m.role === 'user' ? 'user' : 'model',
    content: String((m && m.content) || '').slice(0, 8000),
    actionBadges: Array.isArray(m && m.actionBadges) ? m.actionBadges.slice(0, 12) : null,
    actionCards: Array.isArray(m && m.actionCards) ? m.actionCards.slice(0, 6) : null,
    createdLesson: (m && m.createdLesson) || null,
    createdCourse: (m && m.createdCourse) || null
  })).filter(m => m.content || (m.actionBadges && m.actionBadges.length > 0));

  const nowIso = new Date().toISOString();
  const key = buildChatCollectionKey(auth.user.id);
  const serialized = JSON.stringify(sanitized);

  try {
    await env.DB.prepare(
      `INSERT INTO curriculum_collections (school_id, collection_type, data_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(school_id, collection_type) DO UPDATE SET
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    ).bind(auth.user.school_id, key, serialized, nowIso).run();
  } catch (_) {
    await ensureChatHistoryFallbackTable(env.DB);
    await env.DB.prepare(
      `INSERT INTO ai_chat_histories (user_id, school_id, messages_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, school_id) DO UPDATE SET
         messages_json = excluded.messages_json,
         updated_at = excluded.updated_at`
    ).bind(auth.user.id, auth.user.school_id, serialized, nowIso).run();
  }

  return jsonResponse({ ok: true, count: sanitized.length, updatedAt: nowIso }, 200, request, env);
}

export async function onRequestDelete(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;

  await env.DB.prepare(
    'DELETE FROM curriculum_collections WHERE school_id = ? AND collection_type = ?'
  ).bind(auth.user.school_id, buildChatCollectionKey(auth.user.id)).run().catch(() => {});

  await ensureChatHistoryFallbackTable(env.DB);
  await env.DB.prepare(
    'DELETE FROM ai_chat_histories WHERE user_id = ? AND school_id = ?'
  ).bind(auth.user.id, auth.user.school_id).run().catch(() => {});

  return jsonResponse({ ok: true, deleted: true }, 200, request, env);
}
