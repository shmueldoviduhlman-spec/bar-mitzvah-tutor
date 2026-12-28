import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireTutorAuth, requireTutorWriteAccess } from '../_lib/auth.js';
import { generateRandomCode } from '../_lib/crypto.js';
import { ensureM142Schema, parseRateStringToCents } from '../_lib/billing_config.js';
import { loadStudentBillingSnapshot } from '../_lib/ledger_ops.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';
import { mapStudentRowToClient } from '../workspace/bootstrap.js';
import { collectMediaKeysFromStudentRow, cleanupSupersededMediaKeys } from '../_lib/r2_cleanup.js';

export function generateParentConnectCode(learnerType = 'child') {
  const prefix = learnerType === 'adult_student' ? 'ADU-' : 'PAR-';
  return prefix + generateRandomCode(6);
}

export async function generateUniqueConnectCode(db, learnerType = 'child', excludeStudentId = '') {
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = generateParentConnectCode(learnerType);
    const dup = await db.prepare('SELECT id FROM students WHERE upper(trim(parent_connect_code)) = ? AND id != ? LIMIT 1')
      .bind(candidate, excludeStudentId || '').first().catch(() => null);
    if (!dup) return candidate;
  }
  return generateParentConnectCode(learnerType);
}

export async function generateUniqueStudentAccessCode(db, excludeStudentId = '') {
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = generateRandomCode(6);
    const dup = await db.prepare('SELECT id FROM students WHERE upper(trim(access_code)) = ? AND archived = 0 AND id != ? LIMIT 1')
      .bind(candidate, excludeStudentId || '').first().catch(() => null);
    if (!dup) return candidate;
  }
  return generateRandomCode(6);
}

export async function prepareStudentSaveForDb(db, user, f, existingRow) {
  let forceUpdateConnectCode = false;
  if (!existingRow) {
    if (!f.parent_connect_code || f.parent_connect_code.length < 6) {
      f.parent_connect_code = await generateUniqueConnectCode(db, f.learner_type, f.id);
    } else {
      const dupConn = await db.prepare('SELECT id FROM students WHERE upper(trim(parent_connect_code)) = ? AND id != ? LIMIT 1')
        .bind(f.parent_connect_code, f.id).first().catch(() => null);
      if (dupConn) f.parent_connect_code = await generateUniqueConnectCode(db, f.learner_type, f.id);
    }
    const dupAcc = await db.prepare('SELECT id FROM students WHERE upper(trim(access_code)) = ? AND archived = 0 AND id != ? LIMIT 1')
      .bind(f.access_code, f.id).first().catch(() => null);
    if (dupAcc) f.access_code = await generateUniqueStudentAccessCode(db, f.id);
    return { conflictError: '', forceUpdateConnectCode };
  }

  const subRow = await db.prepare('SELECT * FROM student_subscriptions WHERE student_id = ?')
    .bind(existingRow.id).first().catch(() => null);
  const stuAccess = evaluateStudentPortalAccess(subRow, existingRow, user);
  const portalUnlocked = Boolean((user && user.free_student_portals) || (stuAccess && stuAccess.canLogin));

  if (!portalUnlocked && existingRow.access_code) {
    f.access_code = String(existingRow.access_code).toUpperCase().trim();
  } else if (portalUnlocked && f.access_code !== String(existingRow.access_code || '').toUpperCase().trim()) {
    const dupSchoolCode = await db.prepare(
      'SELECT id FROM students WHERE school_id = ? AND upper(trim(access_code)) = ? AND archived = 0 AND id != ? LIMIT 1'
    ).bind(user.school_id, f.access_code, existingRow.id).first().catch(() => null);
    if (dupSchoolCode) {
      return { conflictError: 'That Student Access Code is already used by another student.', forceUpdateConnectCode };
    }
  }

  if (existingRow.learner_type !== f.learner_type) {
    const existingStatus = String(existingRow.portal_status || 'not_activated').toLowerCase().trim();
    const linkedGuardian = await db.prepare(
      "SELECT id FROM student_guardians WHERE student_id = ? AND guardian_user_id IS NOT NULL AND guardian_user_id != '' LIMIT 1"
    ).bind(existingRow.id).first().catch(() => null);
    const linkedDevice = await db.prepare(
      "SELECT id FROM portal_devices WHERE student_id = ? AND (revoked_at IS NULL OR revoked_at = '') LIMIT 1"
    ).bind(existingRow.id).first().catch(() => null);
    const statusLinked = ['trialing', 'active', 'past_due', 'canceled', 'read_only'].includes(existingStatus);

    if (statusLinked || linkedGuardian || linkedDevice) {
      f.learner_type = existingRow.learner_type;
      try {
        const parsedProf = JSON.parse(f.profile_json || '{}');
        parsedProf.learnerType = existingRow.learner_type;
        f.profile_json = JSON.stringify(parsedProf);
      } catch (_) {}
      return { conflictError: '', forceUpdateConnectCode };
    }

    if (!existingRow.parent_connect_code) {
      f.parent_connect_code = await generateUniqueConnectCode(db, f.learner_type, f.id);
      forceUpdateConnectCode = true;
    } else if (existingStatus === 'not_activated' || existingStatus === 'invited' || existingStatus === 'comped') {
      const targetPrefix = f.learner_type === 'adult_student' ? 'ADU-' : 'PAR-';
      const curUpper = String(existingRow.parent_connect_code || '').toUpperCase().trim();
      const bare = curUpper.replace(/^(PAR|ADU)-/, '');
      const candidate = `${targetPrefix}${bare}`;
      const dupConn = await db.prepare('SELECT id FROM students WHERE upper(trim(parent_connect_code)) = ? AND id != ? LIMIT 1')
        .bind(candidate, existingRow.id).first().catch(() => null);
      f.parent_connect_code = dupConn ? await generateUniqueConnectCode(db, f.learner_type, f.id) : candidate;
      forceUpdateConnectCode = true;
    }
  }
  return { conflictError: '', forceUpdateConnectCode };
}

export async function syncStudentTypeSideEffects(db, f, existingRow) {
  if (existingRow && existingRow.learner_type !== f.learner_type) {
    const nextPayerRole = f.learner_type === 'adult_student' ? 'adult_student' : 'parent';
    await db.prepare('UPDATE student_subscriptions SET payer_role = ?, updated_at = ? WHERE student_id = ?')
      .bind(nextPayerRole, f.updated_at, f.id).run().catch(() => {});
  }
  if (f && f.avatar_media_key && f.id && f.school_id) {
    await db.prepare(
      "UPDATE media_objects SET student_id = ? WHERE key = ? AND school_id = ? AND (student_id IS NULL OR student_id = '')"
    ).bind(f.id, f.avatar_media_key, f.school_id).run().catch(() => {});
  }
}

export function buildStudentDbFields(body, existingRow, user) {
  const nowIso = new Date().toISOString();
  const id = String((body && body.id) || (existingRow && existingRow.id) || ('stu_' + Date.now() + '_' + generateRandomCode(5, 'abcdefghijklmnopqrstuvwxyz0123456789'))).trim();
  const name = String((body && body.name) ?? (existingRow && existingRow.name) ?? '').trim();
  const existingProfile = existingRow && existingRow.profile_json ? (() => { try { return JSON.parse(existingRow.profile_json); } catch (_) { return {}; } })() : {};

  const learnerType = ((body && body.learnerType) === 'adult_student' || (existingRow && existingRow.learner_type) === 'adult_student')
    ? ((body && body.learnerType === 'child') ? 'child' : 'adult_student')
    : 'child';

  let accessCode = String((body && body.studentAccessCode) || (existingRow && existingRow.access_code) || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
  if (!accessCode || accessCode.length < 4) {
    accessCode = generateRandomCode(6);
  }
  let parentConnectCode = String((body && body.parentConnectCode) || (existingRow && existingRow.parent_connect_code) || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
  if (!parentConnectCode || parentConnectCode.length < 6) {
    parentConnectCode = generateParentConnectCode(learnerType);
  }

  const hasExplicitAvatar = Boolean(body && Object.prototype.hasOwnProperty.call(body, 'avatar'));
  const hasExplicitAvatarKey = Boolean(body && Object.prototype.hasOwnProperty.call(body, 'avatarMediaKey'));
  const rawAvatar = String((body && body.avatar) || '').trim();
  const bodyMediaKey = String((body && body.avatarMediaKey) || '').trim();
  const mediaMatch = rawAvatar.match(/\/api\/media\/([^?#\s]+)/);
  const extractedKeyFromAvatar = mediaMatch ? decodeURIComponent(mediaMatch[1]) : '';

  let avatarMediaKey = '';
  let avatarInProfile = '';
  if (hasExplicitAvatar && !rawAvatar && !bodyMediaKey) {
    avatarMediaKey = '';
    avatarInProfile = '';
  } else if (extractedKeyFromAvatar) {
    avatarMediaKey = extractedKeyFromAvatar;
    avatarInProfile = '';
  } else if (bodyMediaKey) {
    avatarMediaKey = bodyMediaKey;
    avatarInProfile = '';
  } else if (rawAvatar.startsWith('http://') || rawAvatar.startsWith('https://')) {
    avatarMediaKey = '';
    avatarInProfile = rawAvatar;
  } else if (rawAvatar.startsWith('data:')) {
    avatarMediaKey = '';
    avatarInProfile = rawAvatar;
  } else if (!hasExplicitAvatar && !hasExplicitAvatarKey) {
    avatarMediaKey = String((existingRow && existingRow.avatar_media_key) || '').trim();
    avatarInProfile = avatarMediaKey ? '' : String(existingProfile.avatar || '');
  }

  const rawStudentContact = (body && body.studentContact && typeof body.studentContact === 'object')
    ? body.studentContact
    : (existingProfile.studentContact || { phone: '', email: '' });
  const rawOutreachLog = (body && body.outreachLog && typeof body.outreachLog === 'object')
    ? body.outreachLog
    : (existingProfile.outreachLog || {});

  const hourlyRateStr = String((body && body.hourlyRate) ?? existingProfile.hourlyRate ?? '');
  const parsedRate = parseRateStringToCents(hourlyRateStr, (body && body.lessonCurrency) || (existingRow && existingRow.lesson_currency) || 'USD');
  const explicitRateCents = (body && typeof body.lessonRateCents === 'number' && !Number.isNaN(body.lessonRateCents))
    ? Math.max(0, Math.round(body.lessonRateCents))
    : null;
  const lessonRateCents = explicitRateCents !== null
    ? explicitRateCents
    : (parsedRate.rateCents > 0 ? parsedRate.rateCents : Number((existingRow && existingRow.lesson_rate_cents) || 0));
  const lessonCurrency = String((body && body.lessonCurrency) || parsedRate.currency || (existingRow && existingRow.lesson_currency) || 'USD').toUpperCase();

  const profileObj = {
    nameHe: String((body && (body.nameHe ?? body.name_he)) ?? existingProfile.nameHe ?? '').trim(),
    shortNote: String((body && body.shortNote) ?? existingProfile.shortNote ?? '').trim(),
    startDate: String((body && body.startDate) ?? existingProfile.startDate ?? '').trim(),
    targetEndDate: String((body && body.targetEndDate) ?? existingProfile.targetEndDate ?? '').trim(),
    lessonsCadenceCount: Math.max(0, Number((body && body.lessonsCadenceCount !== undefined) ? body.lessonsCadenceCount : (existingProfile.lessonsCadenceCount || 0)) || 0),
    lessonsCadenceUnit: ((body && body.lessonsCadenceUnit) || existingProfile.lessonsCadenceUnit) === 'month' ? 'month' : 'week',
    enrolledClassesTarget: Math.max(0, Math.trunc(Number((body && body.enrolledClassesTarget !== undefined) ? body.enrolledClassesTarget : (existingProfile.enrolledClassesTarget || 0)) || 0)),
    subject: String((body && body.subject) ?? existingProfile.subject ?? ''),
    gradeOrDate: String((body && body.gradeOrDate) ?? existingProfile.gradeOrDate ?? ''),
    gradeLevel: String((body && body.gradeLevel) ?? existingProfile.gradeLevel ?? 'Standard / All Levels'),
    hourlyRate: hourlyRateStr,
    learnerType,
    parentContact: (body && body.parentContact && typeof body.parentContact === 'object') ? body.parentContact : (existingProfile.parentContact || { name: '', phone: '', email: '' }),
    studentContact: {
      phone: String(rawStudentContact.phone || '').trim(),
      email: String(rawStudentContact.email || '').trim()
    },
    outreachLog: rawOutreachLog,
    avatar: avatarMediaKey ? '' : avatarInProfile,
    lessons: Array.isArray(body && body.lessons)
      ? body.lessons
      : (Array.isArray(existingProfile.lessons) ? existingProfile.lessons : []),
    parentMessages: Array.isArray(body && body.parentMessages)
      ? body.parentMessages.slice(-50)
      : (Array.isArray(existingProfile.parentMessages) ? existingProfile.parentMessages : []),
    parentIntakeNotes: String((body && body.parentIntakeNotes !== undefined) ? body.parentIntakeNotes : (existingProfile.parentIntakeNotes || '')).trim().slice(0, 2000),
    parentProfileUpdatedAt: String((body && body.parentProfileUpdatedAt !== undefined) ? body.parentProfileUpdatedAt : (existingProfile.parentProfileUpdatedAt || '')).trim()
  };

  let existingSharedNotes = [];
  let existingSkills = {};
  let existingSchedule = [];
  let existingProgress = {};
  try { existingSharedNotes = existingRow && existingRow.shared_notes_json ? JSON.parse(existingRow.shared_notes_json) : []; } catch (_) {}
  try { existingSkills = existingRow && existingRow.skills_json ? JSON.parse(existingRow.skills_json) : {}; } catch (_) {}
  try { existingSchedule = existingRow && existingRow.schedule_json ? JSON.parse(existingRow.schedule_json) : []; } catch (_) {}
  try { existingProgress = existingRow && existingRow.progress_json ? JSON.parse(existingRow.progress_json) : {}; } catch (_) {}
  if (!Array.isArray(existingSharedNotes)) existingSharedNotes = [];
  if (!existingSkills || typeof existingSkills !== 'object') existingSkills = {};
  if (!Array.isArray(existingSchedule)) existingSchedule = [];
  if (!existingProgress || typeof existingProgress !== 'object') existingProgress = {};

  let nextSkills = (body && body.skills && typeof body.skills === 'object') ? body.skills : existingSkills;
  if (body && body.skills && typeof body.skills === 'object' && existingSkills.homework && existingSkills.homework.dailyLogs && typeof existingSkills.homework.dailyLogs === 'object') {
    const incomingHw = (nextSkills.homework && typeof nextSkills.homework === 'object') ? nextSkills.homework : {};
    const mergedLogs = { ...(existingSkills.homework.dailyLogs || {}), ...(incomingHw.dailyLogs || {}) };
    for (const [dKey, exLog] of Object.entries(existingSkills.homework.dailyLogs || {})) {
      const inLog = incomingHw.dailyLogs && incomingHw.dailyLogs[dKey];
      if (inLog && exLog && typeof inLog === 'object' && typeof exLog === 'object') {
        const exAudioList = Array.isArray(exLog.studentAudioList) ? exLog.studentAudioList : (exLog.studentAudioUrl ? [{ id: 'legacy', url: exLog.studentAudioUrl, createdAt: exLog.studentAudioAt || '' }] : []);
        const inAudioList = Array.isArray(inLog.studentAudioList) ? inLog.studentAudioList : (inLog.studentAudioUrl ? [{ id: 'legacy', url: inLog.studentAudioUrl, createdAt: inLog.studentAudioAt || '' }] : []);
        const mergedAudioList = [];
        const seenAudio = new Set();
        for (const rec of [...exAudioList, ...inAudioList]) {
          if (rec && rec.url && !seenAudio.has(rec.url)) {
            seenAudio.add(rec.url);
            mergedAudioList.push(rec);
          }
        }
        mergedLogs[dKey] = {
          ...exLog,
          ...inLog,
          studentAudioUrl: inLog.studentAudioUrl || exLog.studentAudioUrl || (mergedAudioList[mergedAudioList.length - 1]?.url || ''),
          ...(mergedAudioList.length > 0 ? { studentAudioList: mergedAudioList.slice(-10) } : {}),
          practiced: Boolean(inLog.practiced || exLog.practiced)
        };
      }
    }
    nextSkills = {
      ...nextSkills,
      homework: {
        ...incomingHw,
        dailyLogs: mergedLogs
      }
    };
  }

  const progressObj = {
    completedTopics: (body && body.completedTopics && typeof body.completedTopics === 'object')
      ? body.completedTopics
      : ((existingProgress.completedTopics && typeof existingProgress.completedTopics === 'object') ? existingProgress.completedTopics : {}),
    completedParshiot: (body && body.completedParshiot && typeof body.completedParshiot === 'object')
      ? body.completedParshiot
      : ((existingProgress.completedParshiot && typeof existingProgress.completedParshiot === 'object') ? existingProgress.completedParshiot : {})
  };

  let existingCustomPolicy = {};
  try { existingCustomPolicy = existingRow && existingRow.custom_billing_policy_json ? JSON.parse(existingRow.custom_billing_policy_json) : {}; } catch (_) {}
  const customBillingPolicyJson = JSON.stringify((body && body.customBillingPolicy && typeof body.customBillingPolicy === 'object') ? body.customBillingPolicy : existingCustomPolicy);

  return {
    id,
    school_id: user.school_id,
    owner_user_id: (existingRow && existingRow.owner_user_id) || user.id,
    name,
    access_code: accessCode,
    avatar_media_key: avatarMediaKey,
    status: String((body && body.status) || (existingRow && existingRow.status) || 'active'),
    archived: (body && body.archived) ? 1 : 0,
    archived_at: (body && body.archived) ? String(body.archivedAt || nowIso) : '',
    sort_order: typeof (body && body.sortOrder) === 'number'
      ? body.sortOrder
      : (typeof (body && body.sort_order) === 'number'
        ? body.sort_order
        : (typeof (body && body.orderIndex) === 'number' ? body.orderIndex : ((existingRow && existingRow.sort_order) || 0))),
    parsha_or_date: String((body && (body.parshaOrDate || body.gradeOrDate || body.subject)) ?? (existingRow && existingRow.parsha_or_date) ?? ''),
    profile_json: JSON.stringify(profileObj),
    private_notes: String((body && body.notes) ?? (existingRow && existingRow.private_notes) ?? ''),
    shared_notes_json: JSON.stringify((body && Array.isArray(body.sharedNotes)) ? body.sharedNotes : existingSharedNotes),
    skills_json: JSON.stringify(nextSkills),
    schedule_json: JSON.stringify((body && Array.isArray(body.schedule)) ? body.schedule : existingSchedule),
    progress_json: JSON.stringify(progressObj),
    updated_by: user.full_name || user.email,
    created_at: (existingRow && existingRow.created_at) || nowIso,
    updated_at: nowIso,
    learner_type: learnerType,
    portal_status: (existingRow && existingRow.portal_status) || 'not_activated',
    parent_connect_code: parentConnectCode,
    lesson_rate_cents: lessonRateCents,
    lesson_currency: lessonCurrency,
    custom_billing_policy_json: customBillingPolicyJson,
    opening_lessons_taught: (body && typeof body.openingLessonsTaught === 'number') ? Math.max(0, Math.trunc(body.openingLessonsTaught)) : Number((existingRow && existingRow.opening_lessons_taught) || 0),
    opening_balance_cents: (body && typeof body.openingBalanceCents === 'number') ? Math.max(0, Math.round(body.openingBalanceCents)) : Number((existingRow && existingRow.opening_balance_cents) || 0)
  };
}

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, POST, OPTIONS');
}

export async function onRequestGet(context) {
  const auth = await requireTutorAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  await ensureM142Schema(context.env.DB);
  const [rows, subsRes] = await Promise.all([
    context.env.DB.prepare('SELECT * FROM students WHERE school_id = ? ORDER BY sort_order ASC, name ASC')
      .bind(auth.user.school_id).all(),
    context.env.DB.prepare('SELECT * FROM student_subscriptions WHERE school_id = ?')
      .bind(auth.user.school_id).all().catch(() => ({ results: [] }))
  ]);
  const subMap = new Map();
  for (const sr of ((subsRes && subsRes.results) || [])) subMap.set(sr.student_id, sr);

  return jsonResponse({
    students: ((rows && rows.results) || []).map(row => {
      const mapped = mapStudentRowToClient(row);
      const stuAccess = evaluateStudentPortalAccess(subMap.get(row.id) || null, row, auth.user);
      const portalUnlocked = Boolean(auth.user.free_student_portals || (stuAccess && stuAccess.canLogin));
      return {
        ...mapped,
        portalStatus: stuAccess.portalStatus,
        portalUnlocked,
        parentConnectCode: row.parent_connect_code || '',
        studentAccessCode: portalUnlocked ? mapped.studentAccessCode : ''
      };
    })
  }, 200, context.request, context.env);
}

export async function onRequestPost(context) {
  const auth = await requireTutorWriteAccess(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  await ensureM142Schema(env.DB);
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }
  if (!body || !String(body.name || '').trim()) {
    return jsonResponse({ error: 'Student name is required' }, 400, request, env);
  }

  const existing = body.id
    ? await env.DB.prepare('SELECT * FROM students WHERE id = ?').bind(String(body.id)).first()
    : null;
  if (existing && existing.school_id !== auth.user.school_id) {
    return jsonResponse({ error: 'Forbidden' }, 403, request, env);
  }

  const f = buildStudentDbFields(body, existing, auth.user);
  const prep = await prepareStudentSaveForDb(env.DB, auth.user, f, existing);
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

  await syncStudentTypeSideEffects(env.DB, f, existing);

  if (existing) {
    await cleanupSupersededMediaKeys(
      env,
      env.DB,
      auth.user.school_id,
      collectMediaKeysFromStudentRow(existing),
      collectMediaKeysFromStudentRow(f)
    );
  }

  if (!existing) {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO student_subscriptions (
        student_id, school_id, tutor_user_id, payer_user_id, payer_role, status,
        price_cents, trial_days, trial_ends_at, current_period_end,
        stripe_customer_id, stripe_subscription_id, activated_at, canceled_at, created_at, updated_at
      ) VALUES (?, ?, ?, '', ?, 'not_activated', 500, 7, '', '', '', '', '', '', ?, ?)`
    ).bind(
      f.id, f.school_id, f.owner_user_id, f.learner_type === 'adult_student' ? 'adult_student' : 'parent',
      f.created_at, f.updated_at
    ).run().catch(() => {});
  }

  const saved = await env.DB.prepare('SELECT * FROM students WHERE id = ? AND school_id = ?').bind(f.id, auth.user.school_id).first();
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
      ...(snap ? { ledger: snap.ledger, sessionInstances: snap.sessions.slice(0, 60) } : {})
    };
  }
  return jsonResponse({ ok: true, student: studentOut }, existing ? 200 : 201, request, env);
}
