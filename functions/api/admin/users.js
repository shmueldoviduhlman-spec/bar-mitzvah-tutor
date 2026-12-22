import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireAdminAuth, logAdminAudit } from '../_lib/auth.js';
import { encryptSecret } from '../_lib/crypto.js';
import { deleteSchoolR2Keys } from '../_lib/r2_cleanup.js';
import { evaluateStudentPortalAccess } from '../_lib/reconcile_billing.js';

const VALID_ROLES = new Set(['super_admin', 'admin', 'school_owner', 'tutor']);
const VALID_SUB_STATUSES = new Set(['trialing', 'active', 'lifetime', 'expired', 'canceled']);

export async function onRequestOptions(context) {
  return handleOptions(context, 'GET, POST, OPTIONS');
}

export async function onRequestGet(context) {
  const auth = await requireAdminAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  const db = env.DB;

  const u = new URL(request.url);
  const search = String(u.searchParams.get('q') || '').trim().toLowerCase();
  const filter = String(u.searchParams.get('filter') || 'all').trim().toLowerCase();
  const todayUtc = new Date().toISOString().slice(0, 10);

  const [usersRes, invitesRes, studentsRes, guardiansRes, devicesRes] = await Promise.all([
    db.prepare(`
      SELECT u.*,
             s.name AS school_name,
             s.join_code AS school_join_code,
             k.key_hint AS custom_api_key_hint,
             k.label AS custom_api_key_label,
             k.assigned_by AS custom_api_key_assigned_by,
             (SELECT COUNT(*) FROM students st WHERE st.school_id = u.school_id AND st.archived = 0) AS student_count,
             (SELECT COALESCE(SUM(m.byte_size), 0) FROM media_objects m WHERE m.school_id = u.school_id) AS storage_bytes,
             (SELECT COALESCE(a.standard_count + a.pro_count, 0) FROM ai_usage_daily a WHERE a.user_id = u.id AND a.date_utc = ?) AS ai_calls_today
      FROM users u
      LEFT JOIN schools s ON s.id = u.school_id
      LEFT JOIN user_api_keys k ON k.user_id = u.id
      ORDER BY CASE u.role WHEN 'super_admin' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.created_at DESC
    `).bind(todayUtc).all(),
    db.prepare('SELECT email, full_name, organization, role, school_id, subscription_status, trial_days, ai_enabled, ai_tier_access, ai_daily_limit, ai_pro_daily_limit, free_student_portals, preassigned_key_hint, admin_notes, invited_by, created_at FROM user_invites ORDER BY created_at DESC').all(),
    db.prepare(`
      SELECT st.id, st.name, st.school_id, st.owner_user_id, st.learner_type, st.adult_user_id, st.portal_status,
             sub.status AS sub_status, sub.trial_ends_at, sub.current_period_end, sub.stripe_subscription_id, sub.activated_at
      FROM students st
      LEFT JOIN student_subscriptions sub ON sub.student_id = st.id
      WHERE st.archived = 0
      ORDER BY st.name ASC
    `).all().catch(() => ({ results: [] })),
    db.prepare(`
      SELECT sg.student_id, sg.guardian_user_id, sg.guardian_email, sg.guardian_name, sg.relationship, sg.linked_at,
             u.email AS user_email, u.full_name AS user_full_name, u.account_status AS user_account_status
      FROM student_guardians sg
      LEFT JOIN users u ON u.id = sg.guardian_user_id
      WHERE sg.guardian_user_id != ''
    `).all().catch(() => ({ results: [] })),
    db.prepare(`
      SELECT id, student_id, portal_role, user_id, user_email, device_label, last_seen_at, created_at
      FROM portal_devices
      WHERE revoked_at IS NULL OR revoked_at = ''
      ORDER BY last_seen_at DESC
    `).all().catch(() => ({ results: [] }))
  ]);

  const rawUserRows = (usersRes && usersRes.results) || [];
  const rawUserById = new Map();
  const tutorFallbackBySchool = new Map();
  const linkedStudentIdsByUser = new Map();

  for (const r of rawUserRows) {
    if (!r || !r.id) continue;
    rawUserById.set(r.id, r);
    const accType = String(r.account_type || 'tutor').toLowerCase();
    const isFam = r.role !== 'super_admin' && r.role !== 'admin' && (accType === 'parent' || accType === 'adult_student');
    if (!isFam && r.school_id) {
      const existing = tutorFallbackBySchool.get(r.school_id);
      if (!existing || r.role === 'super_admin' || (r.role === 'school_owner' && existing.role !== 'super_admin')) {
        tutorFallbackBySchool.set(r.school_id, r);
      }
    }
  }

  const guardiansByStudentId = new Map();
  for (const g of ((guardiansRes && guardiansRes.results) || [])) {
    if (!g || !g.student_id || !g.guardian_user_id) continue;
    if (!guardiansByStudentId.has(g.student_id)) guardiansByStudentId.set(g.student_id, []);
    guardiansByStudentId.get(g.student_id).push({
      userId: g.guardian_user_id,
      email: String(g.user_email || g.guardian_email || '').trim(),
      name: String(g.user_full_name || g.guardian_name || '').trim(),
      relationship: g.relationship || 'parent',
      accountStatus: g.user_account_status || 'active',
      linkedAt: g.linked_at || ''
    });
    if (!linkedStudentIdsByUser.has(g.guardian_user_id)) linkedStudentIdsByUser.set(g.guardian_user_id, new Set());
    linkedStudentIdsByUser.get(g.guardian_user_id).add(g.student_id);
  }

  const studentDevicesByStudentId = new Map();
  const parentDevicesByStudentId = new Map();
  for (const d of ((devicesRes && devicesRes.results) || [])) {
    if (!d || !d.student_id) continue;
    const role = String(d.portal_role || 'student').toLowerCase();
    const entry = {
      id: d.id || '',
      deviceLabel: String(d.device_label || 'Web Device'),
      lastSeenAt: d.last_seen_at || d.created_at || '',
      createdAt: d.created_at || ''
    };
    if (role === 'student') {
      if (!studentDevicesByStudentId.has(d.student_id)) studentDevicesByStudentId.set(d.student_id, []);
      studentDevicesByStudentId.get(d.student_id).push(entry);
    } else {
      if (!parentDevicesByStudentId.has(d.student_id)) parentDevicesByStudentId.set(d.student_id, []);
      parentDevicesByStudentId.get(d.student_id).push(entry);
    }
  }

  const portalStudentsByTutorId = new Map();
  for (const st of ((studentsRes && studentsRes.results) || [])) {
    if (!st || !st.id) continue;
    let ownerId = st.owner_user_id;
    let tutorRow = ownerId ? rawUserById.get(ownerId) : null;
    if (!tutorRow && st.school_id) {
      tutorRow = tutorFallbackBySchool.get(st.school_id) || null;
      if (tutorRow) ownerId = tutorRow.id;
    }
    if (!ownerId) continue;

    const linkedAccounts = [...(guardiansByStudentId.get(st.id) || [])];
    if (st.adult_user_id) {
      if (!linkedStudentIdsByUser.has(st.adult_user_id)) linkedStudentIdsByUser.set(st.adult_user_id, new Set());
      linkedStudentIdsByUser.get(st.adult_user_id).add(st.id);
      if (!linkedAccounts.some(a => a.userId === st.adult_user_id)) {
        const adultUsr = rawUserById.get(st.adult_user_id);
        linkedAccounts.push({
          userId: st.adult_user_id,
          email: String((adultUsr && adultUsr.email) || '').trim(),
          name: String((adultUsr && adultUsr.full_name) || st.name || '').trim(),
          relationship: 'self_adult',
          accountStatus: (adultUsr && adultUsr.account_status) || 'active',
          linkedAt: ''
        });
      }
    }

    const stuDevices = studentDevicesByStudentId.get(st.id) || [];
    const famDevices = parentDevicesByStudentId.get(st.id) || [];
    const subObj = st.sub_status
      ? {
          status: st.sub_status,
          trial_ends_at: st.trial_ends_at || '',
          current_period_end: st.current_period_end || '',
          stripe_subscription_id: st.stripe_subscription_id || '',
          activated_at: st.activated_at || ''
        }
      : null;
    const accessEval = evaluateStudentPortalAccess(subObj, st, tutorRow);
    const rawSubStatus = String(st.sub_status || st.portal_status || 'not_activated').toLowerCase();
    const candidateDates = [
      st.activated_at || '',
      ...linkedAccounts.map(a => a && a.linkedAt),
      ...stuDevices.map(d => d && d.createdAt),
      ...famDevices.map(d => d && d.createdAt)
    ].filter(Boolean);
    let earliestMs = Infinity;
    let connectedSince = '';
    for (const dt of candidateDates) {
      const ms = Date.parse(dt);
      if (!Number.isNaN(ms) && ms > 0 && ms < earliestMs) {
        earliestMs = ms;
        connectedSince = new Date(ms).toISOString();
      }
    }
    const connectedDays = Number.isFinite(earliestMs)
      ? Math.max(0, Math.floor((Date.now() - earliestMs) / 86400000))
      : null;

    if (!portalStudentsByTutorId.has(ownerId)) portalStudentsByTutorId.set(ownerId, []);
    portalStudentsByTutorId.get(ownerId).push({
      studentId: st.id,
      studentName: st.name || 'Student',
      learnerType: st.learner_type || 'child',
      linkedAccounts,
      studentDevices: stuDevices,
      studentDeviceCount: stuDevices.length,
      parentDeviceCount: famDevices.length,
      hasLoggedInAccount: linkedAccounts.length > 0 || stuDevices.length > 0 || famDevices.length > 0,
      portalStatus: accessEval.portalStatus,
      readOnly: Boolean(accessEval.readOnly),
      unlockedByAdminGrant: Boolean(accessEval.unlockedByAdminGrant),
      isCompedIndividually: rawSubStatus === 'comped',
      isPaidActive: rawSubStatus === 'active',
      trialDaysLeft: Number(accessEval.trialDaysLeft || 0),
      trialEndsAt: accessEval.trialEndsAt || '',
      activatedAt: st.activated_at || '',
      connectedSince,
      connectedDays,
      rawSubStatus
    });
  }

  let users = rawUserRows.map(r => {
    const accountType = String(r.account_type || 'tutor').toLowerCase();
    const isFamilyAccount = r.role !== 'super_admin' && r.role !== 'admin' && (accountType === 'parent' || accountType === 'adult_student');
    const portalStudents = (portalStudentsByTutorId.get(r.id) || []).slice().sort((a, b) => {
      if (a.hasLoggedInAccount !== b.hasLoggedInAccount) return a.hasLoggedInAccount ? -1 : 1;
      return String(a.studentName || '').localeCompare(String(b.studentName || ''));
    });
    const linkedSet = linkedStudentIdsByUser.get(r.id);

    return {
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      displayNameHe: r.display_name_he,
      organization: r.organization,
      role: r.role,
      accountType,
      isFamilyAccount,
      linkedStudentIds: linkedSet ? Array.from(linkedSet) : [],
      portalStudents,
      loggedInFamilyCount: portalStudents.filter(s => s.hasLoggedInAccount).length,
      paidStudentCount: portalStudents.filter(s => s.isPaidActive).length,
      compedStudentCount: portalStudents.filter(s => s.isCompedIndividually).length,
      schoolId: r.school_id,
      schoolName: r.school_name || r.organization,
      schoolJoinCode: r.school_join_code || '',
      accountStatus: r.account_status,
      suspendedReason: r.suspended_reason || '',
      subscriptionStatus: r.subscription_status,
      trialDays: r.trial_days,
      trialEndsAt: r.trial_ends_at,
      aiEnabled: !!r.ai_enabled,
      aiTierAccess: r.ai_tier_access,
      aiDailyLimit: r.ai_daily_limit,
      aiProDailyLimit: r.ai_pro_daily_limit,
      aiAllowPlatformFallback: !!r.ai_allow_platform_fallback,
      freeStudentPortals: !!r.free_student_portals,
      hasCustomApiKey: !!r.custom_api_key_hint,
      customApiKeyHint: r.custom_api_key_hint || '',
      customApiKeyLabel: r.custom_api_key_label || '',
      customApiKeyAssignedBy: r.custom_api_key_assigned_by || '',
      adminNotes: r.admin_notes || '',
      studentCount: Number(r.student_count || 0),
      storageBytes: Number(r.storage_bytes || 0),
      aiCallsToday: Number(r.ai_calls_today || 0),
      lastActiveAt: r.last_active_at || '',
      createdAt: r.created_at
    };
  });

  if (search) {
    users = users.filter(x =>
      (x.email || '').toLowerCase().includes(search) ||
      (x.fullName || '').toLowerCase().includes(search) ||
      (x.organization || '').toLowerCase().includes(search) ||
      (x.schoolName || '').toLowerCase().includes(search) ||
      (x.portalStudents || []).some(ps =>
        (ps.studentName || '').toLowerCase().includes(search) ||
        (ps.linkedAccounts || []).some(acc =>
          (acc.email || '').toLowerCase().includes(search) ||
          (acc.name || '').toLowerCase().includes(search)
        )
      )
    );
  }

  if (filter === 'trialing') users = users.filter(x => x.subscriptionStatus === 'trialing');
  else if (filter === 'active') users = users.filter(x => x.subscriptionStatus === 'active');
  else if (filter === 'lifetime') users = users.filter(x => x.subscriptionStatus === 'lifetime');
  else if (filter === 'expired') users = users.filter(x => x.subscriptionStatus === 'expired' || x.subscriptionStatus === 'canceled');
  else if (filter === 'suspended') users = users.filter(x => x.accountStatus === 'suspended');
  else if (filter === 'ai_disabled') users = users.filter(x => !x.aiEnabled);
  else if (filter === 'custom_key') users = users.filter(x => x.hasCustomApiKey);

  const invites = ((invitesRes && invitesRes.results) || []).map(i => ({
    email: i.email,
    fullName: i.full_name,
    organization: i.organization,
    role: i.role,
    schoolId: i.school_id,
    subscriptionStatus: i.subscription_status,
    trialDays: i.trial_days,
    aiEnabled: !!i.ai_enabled,
    aiTierAccess: i.ai_tier_access,
    freeStudentPortals: !!i.free_student_portals,
    hasPreassignedKey: !!i.preassigned_key_hint,
    preassignedKeyHint: i.preassigned_key_hint || '',
    invitedBy: i.invited_by,
    createdAt: i.created_at
  }));

  return jsonResponse({ users, invites }, 200, request, env);
}

export async function onRequestPost(context) {
  const auth = await requireAdminAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;
  const db = env.DB;

  let body;
  try { body = await request.json(); } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request, env);
  }

  const email = String((body && body.email) || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return jsonResponse({ error: 'Valid email is required' }, 400, request, env);
  }

  if (body && body.action === 'purge_email') {
    const superSet = new Set(
      String((env && env.SUPER_ADMIN_EMAILS) || 'shmueldoviduhlman@gmail.com')
        .split(',')
        .map(s => s.trim().toLowerCase())
        .filter(Boolean)
    );
    if (superSet.has(email)) {
      return jsonResponse({ error: 'Super Admin email cannot be purged' }, 403, request, env);
    }
    const d1User = await db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').bind(email).first();
    if (d1User && d1User.role === 'super_admin') {
      return jsonResponse({ error: 'Super Admin account cannot be purged' }, 403, request, env);
    }
    if (d1User && d1User.role === 'admin' && auth.user.role !== 'super_admin') {
      return jsonResponse({ error: 'Only super_admin can purge helper admin accounts' }, 403, request, env);
    }

    let clerkDeletedCount = 0;
    let clerkError = '';
    if (env.CLERK_SECRET_KEY) {
      try {
        const listResp = await fetch(`https://api.clerk.com/v1/users?email_address=${encodeURIComponent(email)}`, {
          headers: { Authorization: `Bearer ${env.CLERK_SECRET_KEY}`, Accept: 'application/json' }
        });
        if (listResp.ok) {
          const clerkUsers = await listResp.json();
          const matched = (Array.isArray(clerkUsers) ? clerkUsers : []).filter(cu => {
            const addrs = Array.isArray(cu && cu.email_addresses) ? cu.email_addresses : [];
            return addrs.some(a => String((a && a.email_address) || '').trim().toLowerCase() === email);
          });
          for (const cu of matched) {
            if (!cu || !cu.id) continue;
            const delResp = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(cu.id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${env.CLERK_SECRET_KEY}` }
            });
            if (delResp.ok || delResp.status === 404) clerkDeletedCount++;
            else clerkError = `Clerk delete HTTP ${delResp.status}`;
          }
        } else {
          clerkError = `Clerk lookup HTTP ${listResp.status}`;
        }
      } catch (e) {
        clerkError = String(e && e.message ? e.message : e);
      }
    } else {
      clerkError = 'CLERK_SECRET_KEY not configured';
    }

    let d1Deleted = false;
    if (d1User && d1User.role !== 'super_admin') {
      const accType = String(d1User.account_type || 'tutor').toLowerCase();
      const isFamilyUser = (accType === 'parent' || accType === 'adult_student');
      const membersRes = await db.prepare('SELECT user_id FROM school_members WHERE school_id = ?').bind(d1User.school_id).all();
      const otherMembers = ((membersRes && membersRes.results) || []).filter(m => m.user_id !== d1User.id);
      const stmts = [
        db.prepare('DELETE FROM user_api_keys WHERE user_id = ?').bind(d1User.id),
        db.prepare('DELETE FROM external_agent_tokens WHERE user_id = ?').bind(d1User.id),
        db.prepare('DELETE FROM ai_usage_daily WHERE user_id = ?').bind(d1User.id),
        db.prepare('DELETE FROM portal_devices WHERE user_id = ?').bind(d1User.id),
        db.prepare("UPDATE students SET adult_user_id = '' WHERE adult_user_id = ?").bind(d1User.id),
        db.prepare('DELETE FROM student_guardians WHERE guardian_user_id = ?').bind(d1User.id),
        db.prepare('DELETE FROM school_members WHERE user_id = ?').bind(d1User.id),
        db.prepare('DELETE FROM users WHERE id = ?').bind(d1User.id)
      ];
      if (!isFamilyUser && otherMembers.length === 0 && d1User.school_id) {
        const mediaRows = await db.prepare('SELECT key FROM media_objects WHERE school_id = ?').bind(d1User.school_id).all().catch(() => ({ results: [] }));
        const mediaKeys = ((mediaRows && mediaRows.results) || []).map(m => m && m.key).filter(Boolean);
        await deleteSchoolR2Keys(env, db, d1User.school_id, mediaKeys);
        stmts.push(
          db.prepare('DELETE FROM media_objects WHERE school_id = ?').bind(d1User.school_id),
          db.prepare('DELETE FROM students WHERE school_id = ?').bind(d1User.school_id),
          db.prepare('DELETE FROM courses WHERE school_id = ?').bind(d1User.school_id),
          db.prepare('DELETE FROM curriculum_collections WHERE school_id = ?').bind(d1User.school_id),
          db.prepare('DELETE FROM schools WHERE id = ?').bind(d1User.school_id)
        );
      }
      await db.batch(stmts);
      d1Deleted = true;
    }
    await db.prepare('DELETE FROM user_invites WHERE lower(email) = lower(?)').bind(email).run();
    await logAdminAudit(db, auth.user, { id: (d1User && d1User.id) || '', email }, 'purge_email', { clerkDeletedCount, clerkError, d1Deleted });
    return jsonResponse({ ok: true, email, clerkDeletedCount, clerkError, d1Deleted }, 200, request, env);
  }

  let requestedRole = String((body && body.role) || 'school_owner').trim().toLowerCase();
  if (!VALID_ROLES.has(requestedRole)) requestedRole = 'school_owner';
  if (requestedRole === 'super_admin') {
    return jsonResponse({ error: 'Cannot assign super_admin via invite UI' }, 403, request, env);
  }
  if (requestedRole === 'admin' && auth.user.role !== 'super_admin') {
    return jsonResponse({ error: 'Only super_admin can invite helper admin accounts' }, 403, request, env);
  }

  const subStatus = VALID_SUB_STATUSES.has(String((body && body.subscriptionStatus) || 'trialing'))
    ? String(body.subscriptionStatus)
    : 'trialing';
  const trialDays = subStatus === 'lifetime' ? 9999 : (parseInt(String((body && body.trialDays) ?? '35'), 10) || 35);
  const fullName = String((body && body.fullName) || email.split('@')[0]).trim();
  const organization = String((body && body.organization) || `${fullName}'s Studio`).trim();
  const schoolId = String((body && body.schoolId) || '').trim();
  const aiEnabled = (body && body.aiEnabled === false) ? 0 : 1;
  const aiTierAccess = (body && body.aiTierAccess === 'pro') ? 'pro' : 'standard';
  const aiDailyLimit = (body && body.aiDailyLimit !== '' && body.aiDailyLimit !== null && body.aiDailyLimit !== undefined)
    ? parseInt(String(body.aiDailyLimit), 10) : null;
  const aiProDailyLimit = (body && body.aiProDailyLimit !== '' && body.aiProDailyLimit !== null && body.aiProDailyLimit !== undefined)
    ? parseInt(String(body.aiProDailyLimit), 10) : null;
  const aiAllowPlatformFallback = (body && body.aiAllowPlatformFallback) ? 1 : 0;
  const freeStudentPortals = (body && (body.freeStudentPortals || body.grantFullFreeAccess)) ? 1 : 0;
  const effectiveSubStatus = (body && body.grantFullFreeAccess) ? 'lifetime' : subStatus;
  const effectiveTrialDays = (body && body.grantFullFreeAccess) ? 9999 : trialDays;
  const adminNotes = String((body && body.adminNotes) || '').trim();

  let keyCipher = '', keyIv = '', keyHint = '';
  const rawCustomKey = String((body && body.customApiKey) || '').trim();
  if (rawCustomKey) {
    const enc = await encryptSecret(rawCustomKey, env.API_KEY_ENCRYPTION_SECRET);
    keyCipher = enc.cipherB64;
    keyIv = enc.ivB64;
    keyHint = enc.hint;
  }

  const nowIso = new Date().toISOString();
  const existingUser = await db.prepare('SELECT id, role FROM users WHERE lower(email) = lower(?)').bind(email).first();

  if (existingUser) {
    if (existingUser.role === 'super_admin' && auth.user.id !== existingUser.id) {
      return jsonResponse({ error: 'Super Admin account cannot be modified by another account' }, 403, request, env);
    }
    if (existingUser.role === 'admin' && auth.user.role !== 'super_admin' && auth.user.id !== existingUser.id) {
      return jsonResponse({ error: 'Only super_admin can modify helper admin accounts' }, 403, request, env);
    }
    const trialEndsAt = effectiveSubStatus === 'trialing'
      ? new Date(Date.now() + effectiveTrialDays * 86400 * 1000).toISOString()
      : '';
    await db.prepare(
      `UPDATE users SET
         full_name = CASE WHEN full_name = '' THEN ? ELSE full_name END,
         organization = CASE WHEN ? != '' THEN ? ELSE organization END,
         role = CASE WHEN role = 'super_admin' THEN 'super_admin' ELSE ? END,
         subscription_status = ?, trial_days = ?, trial_ends_at = ?,
         ai_enabled = ?, ai_tier_access = ?, ai_daily_limit = ?, ai_pro_daily_limit = ?,
         ai_allow_platform_fallback = ?, free_student_portals = ?, admin_notes = ?, updated_at = ?
       WHERE id = ?`
    ).bind(
      fullName, organization, organization, requestedRole, effectiveSubStatus, effectiveTrialDays, trialEndsAt,
      aiEnabled, aiTierAccess, aiDailyLimit, aiProDailyLimit, aiAllowPlatformFallback, freeStudentPortals, adminNotes, nowIso, existingUser.id
    ).run();

    if (keyCipher) {
      await db.prepare(
        `INSERT INTO user_api_keys (user_id, provider, encrypted_key_b64, iv_b64, key_hint, label, assigned_by, updated_at)
         VALUES (?, 'gemini', ?, ?, ?, 'Admin Assigned Key', ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET encrypted_key_b64=excluded.encrypted_key_b64, iv_b64=excluded.iv_b64, key_hint=excluded.key_hint, assigned_by=excluded.assigned_by, updated_at=excluded.updated_at`
      ).bind(existingUser.id, keyCipher, keyIv, keyHint, auth.user.email, nowIso).run();
    }

    await logAdminAudit(db, auth.user, { id: existingUser.id, email }, 'update_or_provision_existing_user', {
      role: requestedRole, subscriptionStatus: effectiveSubStatus, trialDays: effectiveTrialDays, aiEnabled, freeStudentPortals: !!freeStudentPortals, hasCustomKey: !!keyCipher
    });

    return jsonResponse({ ok: true, mode: 'updated_existing', email }, 200, request, env);
  }

  await db.prepare(
    `INSERT INTO user_invites (
       email, full_name, organization, role, school_id, subscription_status, trial_days,
       ai_enabled, ai_tier_access, ai_daily_limit, ai_pro_daily_limit, ai_allow_platform_fallback, free_student_portals,
       preassigned_key_cipher, preassigned_key_iv, preassigned_key_hint, admin_notes, invited_by, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET
       full_name=excluded.full_name, organization=excluded.organization, role=excluded.role,
       school_id=excluded.school_id, subscription_status=excluded.subscription_status, trial_days=excluded.trial_days,
       ai_enabled=excluded.ai_enabled, ai_tier_access=excluded.ai_tier_access,
       ai_daily_limit=excluded.ai_daily_limit, ai_pro_daily_limit=excluded.ai_pro_daily_limit,
       ai_allow_platform_fallback=excluded.ai_allow_platform_fallback,
       free_student_portals=excluded.free_student_portals,
       preassigned_key_cipher=CASE WHEN excluded.preassigned_key_cipher != '' THEN excluded.preassigned_key_cipher ELSE user_invites.preassigned_key_cipher END,
       preassigned_key_iv=CASE WHEN excluded.preassigned_key_iv != '' THEN excluded.preassigned_key_iv ELSE user_invites.preassigned_key_iv END,
       preassigned_key_hint=CASE WHEN excluded.preassigned_key_hint != '' THEN excluded.preassigned_key_hint ELSE user_invites.preassigned_key_hint END,
       admin_notes=excluded.admin_notes, invited_by=excluded.invited_by`
  ).bind(
    email, fullName, organization, requestedRole, schoolId, effectiveSubStatus, effectiveTrialDays,
    aiEnabled, aiTierAccess, aiDailyLimit, aiProDailyLimit, aiAllowPlatformFallback, freeStudentPortals,
    keyCipher, keyIv, keyHint, adminNotes, auth.user.email, nowIso
  ).run();

  let clerkInviteSent = false;
  if (body && body.sendClerkInvite && env.CLERK_SECRET_KEY) {
    try {
      const invResp = await fetch('https://api.clerk.com/v1/invitations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.CLERK_SECRET_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email_address: email,
          redirect_url: (env.APP_ORIGIN || 'https://tutorpilot.us'),
          notify: true,
          ignore_existing: true
        })
      });
      clerkInviteSent = invResp.ok;
    } catch (_) {}
  }

  await logAdminAudit(db, auth.user, { id: '', email }, 'create_user_invite', {
    role: requestedRole, subscriptionStatus: subStatus, trialDays, aiEnabled, hasCustomKey: !!keyCipher, clerkInviteSent
  });

  return jsonResponse({ ok: true, mode: 'invited', email, clerkInviteSent }, 201, request, env);
}
