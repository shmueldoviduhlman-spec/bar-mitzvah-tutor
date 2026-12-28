import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { verifyStudentToken } from '../_lib/crypto.js';
import { requireClerkAuth } from '../_lib/auth.js';
import { ensureM142Schema } from '../_lib/billing_config.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';
import { extractClientDeviceId, verifyPortalDeviceActive, verifyFamilyDeviceIfEnrolled } from '../_lib/devices.js';
import { extractStudentToken } from './me.js';
import { sanitizeStudentForPortal } from './login.js';
import { buildStudentCalendarFeedSignature } from '../calendar/ics.js';
import { extractMediaKeysFromText, cleanupSupersededMediaKeys } from '../_lib/r2_cleanup.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  await ensureM142Schema(env.DB);
  const secret = String((env && env.STUDENT_TOKEN_SECRET) || '').trim();
  const token = extractStudentToken(request);
  const claims = token && secret ? await verifyStudentToken(token, secret) : null;

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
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
    // Also permit authenticated Adult Students updating their own unified learning profile
    const auth = await requireClerkAuth(context);
    if (auth.errorResponse) return auth.errorResponse;
    const user = auth.user;
    const targetStuId = String((body && body.studentId) || '').trim();
    if (targetStuId) {
      const isSuperAdmin = String((user && user.role) || '').toLowerCase() === 'super_admin';
      row = isSuperAdmin
        ? await env.DB.prepare('SELECT * FROM students WHERE id = ? AND archived = 0').bind(targetStuId).first()
        : await env.DB.prepare(
            `SELECT s.* FROM students s
             LEFT JOIN student_guardians sg ON sg.student_id = s.id
             WHERE s.id = ? AND s.archived = 0
               AND (s.adult_user_id = ? OR sg.guardian_user_id = ?)
             LIMIT 1`
          ).bind(targetStuId, user.id, user.id).first();
    }
  }

  if (!row) {
    return jsonResponse({ error: 'Student record not found' }, 404, request, env);
  }
  if (!claims) {
    const clientDevId = extractClientDeviceId(request, body);
    const devRes = await verifyFamilyDeviceIfEnrolled(env.DB, row.id, clientDevId);
    if (!devRes.ok) {
      return jsonResponse({
        error: 'This device is not authorized or was signed out. Ask your tutor for the current Connect Code.',
        code: 'DEVICE_REVOKED'
      }, 401, request, env);
    }
  }

  const [subRow, ownerRow] = await Promise.all([
    env.DB.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?').bind(row.id).first().catch(() => null),
    env.DB.prepare('SELECT id, free_student_portals FROM users WHERE id = ?').bind(row.owner_user_id).first().catch(() => null)
  ]);
  const access = evaluateStudentPortalAccess(subRow, row, ownerRow);
  if (access.readOnly) {
    return jsonResponse({
      error: 'Portal is in Read-Only Mode. Past homework and notes remain visible; reactivate the $5/mo subscription to submit interactive updates.',
      code: 'SUBSCRIPTION_READ_ONLY',
      readOnly: true
    }, 402, request, env);
  }

  let skills = {};
  try { skills = row.skills_json ? JSON.parse(row.skills_json) : {}; } catch (_) {}
  if (!skills || typeof skills !== 'object') skills = {};

  // Students can ONLY mutate homework completion, homework reps, homeworkItems status/reps, dailyLogs, helpRequest, customGoals completion flags, and assigned quiz submissions
  const sanitizeStudentAudioUrl = (raw) => {
    const s = String(raw || '').trim().slice(0, 500);
    if (!s) return '';
    if (s.startsWith('/api/media/') || s.startsWith('https://') || s.startsWith('data:audio/')) {
      return s;
    }
    return '';
  };

  const sanitizeConfidence = (raw) => {
    const v = String(raw || '').trim().toLowerCase();
    return (v === 'tricky' || v === 'better' || v === 'nailed') ? v : '';
  };

  const sanitizeHelpRequest = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const note = String(raw.note || '').trim().slice(0, 500);
    const audioUrl = sanitizeStudentAudioUrl(raw.audioUrl);
    if (!note && !audioUrl && !raw.resolved) return null;
    return {
      note,
      audioUrl,
      createdAt: String(raw.createdAt || new Date().toISOString()).slice(0, 40),
      resolved: Boolean(raw.resolved)
    };
  };

  const sanitizeStudentAudioList = (rawList, fallbackUrl, fallbackAt) => {
    const out = [];
    const seen = new Set();
    const pushItem = (rawUrl, rawAt, rawId) => {
      const url = sanitizeStudentAudioUrl(rawUrl);
      if (!url || seen.has(url)) return;
      seen.add(url);
      out.push({
        id: String(rawId || `srec_${out.length + 1}`).slice(0, 64),
        url,
        createdAt: String(rawAt || new Date().toISOString()).slice(0, 40)
      });
    };
    if (Array.isArray(rawList)) {
      for (const item of rawList) {
        if (item && typeof item === 'object') {
          pushItem(item.url || item.audioUrl, item.createdAt || item.at, item.id);
        } else if (typeof item === 'string') {
          pushItem(item, fallbackAt, '');
        }
      }
    }
    if (fallbackUrl) pushItem(fallbackUrl, fallbackAt, 'legacy');
    return out.slice(-10);
  };

  const mergeHomeworkDailyLogs = (existingLogs, incomingLogs, minDurationSeconds = 0) => {
    const base = (existingLogs && typeof existingLogs === 'object' && !Array.isArray(existingLogs)) ? { ...existingLogs } : {};
    if (!incomingLogs || typeof incomingLogs !== 'object' || Array.isArray(incomingLogs)) return base;
    for (const [dayKey, entry] of Object.entries(incomingLogs)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dayKey || '')) || !entry || typeof entry !== 'object') continue;
      const prev = (base[dayKey] && typeof base[dayKey] === 'object') ? base[dayKey] : {};
      const prevSec = Math.max(0, Math.min(86400, Math.trunc(Number(prev.activeSeconds || 0) || 0)));
      const nextSec = Math.max(0, Math.min(86400, Math.trunc(Number(entry.activeSeconds || 0) || 0)));
      const bestSec = Math.max(prevSec, nextSec);
      const reachedDuration = minDurationSeconds > 0 && bestSec >= minDurationSeconds;
      const mergedLogged = Boolean(prev.logged || entry.logged || reachedDuration);
      const nextConf = sanitizeConfidence(entry.confidence) || sanitizeConfidence(prev.confidence);
      const clearAudio = Boolean(entry.clearStudentAudio);
      const deletedSet = new Set(
        Array.isArray(entry.deletedAudioUrls)
          ? entry.deletedAudioUrls.map(u => sanitizeStudentAudioUrl(u)).filter(Boolean)
          : []
      );
      let mergedAudioList = [];
      if (!clearAudio) {
        const prevList = sanitizeStudentAudioList(prev.studentAudioList, prev.studentAudioUrl, prev.studentAudioAt);
        const inList = sanitizeStudentAudioList(entry.studentAudioList, entry.studentAudioUrl, entry.studentAudioAt);
        const seen = new Set();
        for (const rec of [...prevList, ...inList]) {
          if (!rec.url || deletedSet.has(rec.url) || seen.has(rec.url)) continue;
          seen.add(rec.url);
          mergedAudioList.push(rec);
        }
        mergedAudioList = mergedAudioList.slice(-10);
      }
      const latestRec = mergedAudioList.length > 0 ? mergedAudioList[mergedAudioList.length - 1] : null;
      const nextAudioUrl = latestRec ? latestRec.url : '';
      const nextAudioAt = latestRec ? latestRec.createdAt : '';
      base[dayKey] = {
        activeSeconds: bestSec,
        logged: mergedLogged,
        loggedAt: mergedLogged ? String(entry.loggedAt || prev.loggedAt || new Date().toISOString()).slice(0, 40) : '',
        source: String(entry.source || prev.source || 'auto').slice(0, 24),
        ...(nextConf ? { confidence: nextConf } : {}),
        ...(nextAudioUrl ? { studentAudioUrl: nextAudioUrl, studentAudioAt: nextAudioAt, studentAudioList: mergedAudioList } : {})
      };
    }
    const keys = Object.keys(base).sort();
    if (keys.length > 60) {
      keys.slice(0, keys.length - 60).forEach(oldK => { delete base[oldK]; });
    }
    return base;
  };

  if (typeof (body && body.homeworkCompleted) === 'boolean') {
    if (!skills.homework || typeof skills.homework !== 'object') skills.homework = {};
    skills.homework.completed = body.homeworkCompleted;
  }

  if (typeof (body && body.homeworkRepsDone) === 'number' && !Number.isNaN(body.homeworkRepsDone)) {
    if (!skills.homework || typeof skills.homework !== 'object') skills.homework = {};
    skills.homework.repsDone = Math.max(0, Math.min(99, Math.trunc(body.homeworkRepsDone)));
  }

  if (body && body.homeworkDailyLogs && typeof body.homeworkDailyLogs === 'object') {
    if (!skills.homework || typeof skills.homework !== 'object') skills.homework = {};
    const primaryMinSec = Math.max(0, Number(skills.homework.minDurationMinutes || skills.homework.timerMinutes || 0) || 0) * 60;
    skills.homework.dailyLogs = mergeHomeworkDailyLogs(skills.homework.dailyLogs, body.homeworkDailyLogs, primaryMinSec);
    const loggedCount = Object.values(skills.homework.dailyLogs).filter(d => d && d.logged).length;
    const target = Math.max(1, Number(skills.homework.timesTarget || skills.homework.targetReps || 1) || 1);
    if (loggedCount >= target) skills.homework.completed = true;
  }

  if (body && body.homeworkHelpRequest && typeof body.homeworkHelpRequest === 'object') {
    const cleanHelp = sanitizeHelpRequest(body.homeworkHelpRequest);
    if (cleanHelp) {
      if (!skills.homework || typeof skills.homework !== 'object') skills.homework = {};
      skills.homework.helpRequest = cleanHelp;
    }
  }

  if (Array.isArray(body && body.homeworkItemUpdates) && Array.isArray(skills.homeworkItems)) {
    const hwMap = new Map();
    for (const u of body.homeworkItemUpdates) {
      if (u && u.id) hwMap.set(String(u.id), u);
    }
    skills.homeworkItems = skills.homeworkItems.map(item => {
      if (!item || !item.id || !hwMap.has(String(item.id))) return item;
      const patch = hwMap.get(String(item.id));
      const next = { ...item };
      if (typeof patch.completed === 'boolean') next.completed = patch.completed;
      if (typeof patch.repsDone === 'number' && !Number.isNaN(patch.repsDone)) {
        next.repsDone = Math.max(0, Math.min(99, Math.trunc(patch.repsDone)));
      }
      if (patch.dailyLogs && typeof patch.dailyLogs === 'object') {
        const itemMinSec = Math.max(0, Number(next.minDurationMinutes || next.timerMinutes || 0) || 0) * 60;
        next.dailyLogs = mergeHomeworkDailyLogs(next.dailyLogs, patch.dailyLogs, itemMinSec);
        const loggedCount = Object.values(next.dailyLogs).filter(d => d && d.logged).length;
        const target = Math.max(1, Number(next.timesTarget || next.targetReps || 1) || 1);
        if (loggedCount >= target) next.completed = true;
      }
      if (patch.helpRequest && typeof patch.helpRequest === 'object') {
        const cleanHelp = sanitizeHelpRequest(patch.helpRequest);
        if (cleanHelp) next.helpRequest = cleanHelp;
      }
      return next;
    });
  }

  if (Array.isArray(body && body.goalCompletions) && Array.isArray(skills.customGoals)) {
    const map = new Map();
    for (const item of body.goalCompletions) {
      if (item && item.id) map.set(String(item.id), !!item.completed);
    }
    skills.customGoals = skills.customGoals.map(g => {
      if (g && map.has(String(g.id))) {
        return { ...g, completed: map.get(String(g.id)) };
      }
      return g;
    });
  }

  const applyAssignedTestSubmission = (existingTest, incomingTest) => {
    const qLen = Array.isArray(existingTest.questions) ? existingTest.questions.length : Number(existingTest.total || 0);
    return {
      ...existingTest,
      answers: Array.isArray(incomingTest.answers) ? incomingTest.answers.slice(0, Math.max(qLen, incomingTest.answers.length)) : (existingTest.answers || []),
      score: typeof incomingTest.score === 'number' ? incomingTest.score : (existingTest.score || 0),
      total: typeof incomingTest.total === 'number' ? incomingTest.total : qLen,
      completed: Boolean(incomingTest.completed),
      completedAt: incomingTest.completed ? String(incomingTest.completedAt || new Date().toISOString()) : ''
    };
  };

  if (body && body.assignedTest && typeof body.assignedTest === 'object' && skills.assignedTest && typeof skills.assignedTest === 'object') {
    const existingId = skills.assignedTest.id ? String(skills.assignedTest.id) : '';
    const incomingId = body.assignedTest.id ? String(body.assignedTest.id) : '';
    if (!existingId || !incomingId || existingId === incomingId) {
      skills.assignedTest = applyAssignedTestSubmission(skills.assignedTest, body.assignedTest);
    }
  }

  if (Array.isArray(body && body.assignedTests) && Array.isArray(skills.assignedTests)) {
    const testMap = new Map();
    for (const item of body.assignedTests) {
      if (item && item.id) testMap.set(String(item.id), item);
    }
    skills.assignedTests = skills.assignedTests.map(t => {
      if (t && t.id && testMap.has(String(t.id))) {
        return applyAssignedTestSubmission(t, testMap.get(String(t.id)));
      }
      return t;
    });
  }

  skills._updatedAt = Date.now();
  const nowIso = new Date().toISOString();
  const nextSkillsJson = JSON.stringify(skills);

  await env.DB.prepare(
    'UPDATE students SET skills_json = ?, updated_at = ? WHERE id = ? AND school_id = ?'
  ).bind(nextSkillsJson, nowIso, row.id, row.school_id).run();

  await cleanupSupersededMediaKeys(
    env,
    env.DB,
    row.school_id,
    extractMediaKeysFromText(row.skills_json),
    extractMediaKeysFromText(nextSkillsJson)
  );

  const updated = await env.DB.prepare(
    'SELECT * FROM students WHERE id = ? AND school_id = ?'
  ).bind(row.id, row.school_id).first();

  const feedSecret = String((env && (env.STUDENT_TOKEN_SECRET || env.API_KEY_ENCRYPTION_SECRET)) || '').trim();
  const calSig = feedSecret ? await buildStudentCalendarFeedSignature(row.id, feedSecret).catch(() => '') : '';
  const appOrigin = (() => {
    try { return new URL(request.url).origin; } catch (_) { return 'https://tutorpilot.us'; }
  })();
  const calendarIcsUrl = calSig ? `${appOrigin}/api/calendar/ics?s=${encodeURIComponent(row.id)}&sig=${calSig}` : '';

  return jsonResponse({
    ok: true,
    student: sanitizeStudentForPortal(updated || { ...row, skills_json: JSON.stringify(skills) }, { subRow, portalAccess: access, calendarIcsUrl })
  }, 200, request, env);
}
