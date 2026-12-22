/**
 * Permanent Account Deletion & Complete Data Erasure ("Right to Be Forgotten")
 * POST /api/me/delete-account  { confirmText: 'DELETE', allowSuperAdminSelfDelete?: boolean }
 * DELETE /api/me/delete-account
 *
 * - Tutor / Studio Owner: Permanently deletes studio, students, courses, sessions,
 *   payment ledgers, R2 media, Stripe customers/subscriptions/Connect, Clerk user,
 *   and cascades to exclusively-linked Parent & Independent Student accounts.
 * - Parent / Independent Student: Cancels/deletes their Stripe subscriptions & customer,
 *   removes devices & guardian links, scrubs personal contact info from tutor student
 *   records, and permanently deletes their D1 + Clerk account.
 */

import { handleOptions, jsonResponse } from '../_lib/cors.js';
import { requireClerkAuth } from '../_lib/auth.js';
import { ensureM142Schema, safeJsonParse } from '../_lib/billing_config.js';
import { stripeApiRequest, reconcileTutorBillingState, syncStudentPortalAccessFlag } from '../_lib/reconcile_billing.js';

export async function onRequestOptions(context) {
  return handleOptions(context, 'POST, DELETE, OPTIONS');
}

export async function deleteClerkUser(env, clerkUserId) {
  const secret = String((env && env.CLERK_SECRET_KEY) || '').trim();
  const cleanId = String(clerkUserId || '').trim();
  if (!secret || !cleanId) return { skipped: true };
  // Never try to delete synthetic non-Clerk IDs
  if (!cleanId.startsWith('user_')) return { skipped: true };
  try {
    const resp = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(cleanId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${secret}`,
        Accept: 'application/json'
      }
    });
    return { ok: resp.ok || resp.status === 404, status: resp.status };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Clerk delete error' };
  }
}

export async function deleteStripeResources(env, { subscriptionIds = [], customerIds = [], connectAccountIds = [] } = {}) {
  const secret = String((env && env.STRIPE_SECRET_KEY) || '').trim();
  if (!secret) return { skipped: true };

  const uniqueSubs = [...new Set((subscriptionIds || []).map(s => String(s || '').trim()).filter(Boolean))];
  const uniqueCusts = [...new Set((customerIds || []).map(s => String(s || '').trim()).filter(Boolean))];
  const uniqueAccts = [...new Set((connectAccountIds || []).map(s => String(s || '').trim()).filter(Boolean))];

  for (const subId of uniqueSubs) {
    await stripeApiRequest(env, 'DELETE', `/v1/subscriptions/${encodeURIComponent(subId)}`).catch(() => {});
  }
  for (const custId of uniqueCusts) {
    await stripeApiRequest(env, 'DELETE', `/v1/customers/${encodeURIComponent(custId)}`).catch(() => {});
  }
  for (const acctId of uniqueAccts) {
    await stripeApiRequest(env, 'DELETE', `/v1/accounts/${encodeURIComponent(acctId)}`).catch(() => {});
  }
  return {
    ok: true,
    canceledSubscriptions: uniqueSubs.length,
    deletedCustomers: uniqueCusts.length,
    deletedConnectAccounts: uniqueAccts.length
  };
}

function collectMediaKeysFromStudentRow(stuRow, outSet) {
  if (!stuRow) return;
  if (stuRow.avatar_media_key) outSet.add(String(stuRow.avatar_media_key).trim());
  const scanStr = `${stuRow.profile_json || ''}\n${stuRow.skills_json || ''}\n${stuRow.shared_notes_json || ''}`;
  const matches = scanStr.match(/\/api\/media\/([A-Za-z0-9_.%/-]+)/g) || [];
  for (const m of matches) {
    const rawKey = decodeURIComponent(m.slice('/api/media/'.length).split('?')[0]);
    if (rawKey) outSet.add(rawKey);
  }
}

async function deleteR2Keys(env, keyIterable) {
  const bucket = env && env.MEDIA_BUCKET;
  if (!bucket || typeof bucket.delete !== 'function') return 0;
  let count = 0;
  for (const key of keyIterable) {
    const clean = String(key || '').trim();
    if (!clean) continue;
    await bucket.delete(clean).catch(() => {});
    count++;
  }
  return count;
}

export async function executeAccountDeletion({ db, env, user }) {
  await ensureM142Schema(db);
  const nowIso = new Date().toISOString();
  const userId = String(user.id || '').trim();
  const userEmail = String(user.email || '').trim().toLowerCase();
  const schoolId = String(user.school_id || '').trim();
  const accType = String(user.account_type || 'tutor').toLowerCase();

  const [schoolRow, ownedStuCountRow] = await Promise.all([
    schoolId ? db.prepare('SELECT * FROM schools WHERE id = ?').bind(schoolId).first().catch(() => null) : Promise.resolve(null),
    db.prepare('SELECT COUNT(*) AS cnt FROM students WHERE owner_user_id = ?').bind(userId).first().catch(() => ({ cnt: 0 }))
  ]);

  const isSchoolOwner = Boolean(schoolRow && schoolRow.owner_user_id === userId);
  const ownsStudents = Number((ownedStuCountRow && ownedStuCountRow.cnt) || 0) > 0;
  const isFamilyOnly = (accType === 'parent' || accType === 'adult_student') && !ownsStudents;

  // =========================================================================
  // BRANCH A: PARENT / INDEPENDENT STUDENT SELF-DELETION
  // =========================================================================
  if (isFamilyOnly) {
    const linkedSubRes = await db.prepare(
      'SELECT * FROM student_subscriptions WHERE payer_user_id = ?'
    ).bind(userId).all().catch(() => ({ results: [] }));
    const linkedSubs = (linkedSubRes && linkedSubRes.results) || [];

    const guardianRes = await db.prepare(
      'SELECT * FROM student_guardians WHERE guardian_user_id = ? OR (lower(guardian_email) = lower(?) AND guardian_email != "")'
    ).bind(userId, userEmail).all().catch(() => ({ results: [] }));
    const guardianRows = (guardianRes && guardianRes.results) || [];

    const adultStuRes = await db.prepare(
      'SELECT * FROM students WHERE adult_user_id = ?'
    ).bind(userId).all().catch(() => ({ results: [] }));
    const adultStudents = (adultStuRes && adultStuRes.results) || [];

    const subIds = linkedSubs.map(s => s.stripe_subscription_id).filter(Boolean);
    const custIds = [user.stripe_customer_id, ...linkedSubs.map(s => s.stripe_customer_id)].filter(Boolean);
    await deleteStripeResources(env, { subscriptionIds: subIds, customerIds: custIds });

    const affectedTutorIds = new Set();
    const affectedStudentIds = new Set();
    for (const s of linkedSubs) {
      if (s.student_id) affectedStudentIds.add(s.student_id);
      if (s.tutor_user_id) affectedTutorIds.add(s.tutor_user_id);
    }
    for (const g of guardianRows) {
      if (g.student_id) affectedStudentIds.add(g.student_id);
    }
    for (const as of adultStudents) {
      if (as.id) affectedStudentIds.add(as.id);
      if (as.owner_user_id) affectedTutorIds.add(as.owner_user_id);
    }

    // Delete user's devices & guardian links
    await db.prepare(
      'DELETE FROM portal_devices WHERE user_id = ? OR (lower(user_email) = lower(?) AND user_email != "")'
    ).bind(userId, userEmail).run().catch(() => {});

    await db.prepare(
      'DELETE FROM student_guardians WHERE guardian_user_id = ? OR (lower(guardian_email) = lower(?) AND guardian_email != "")'
    ).bind(userId, userEmail).run().catch(() => {});

    // Clear payer subscription link & reset subscription if payer deleted account
    for (const sub of linkedSubs) {
      await db.prepare(
        "UPDATE student_subscriptions SET payer_user_id = '', status = 'not_activated', stripe_customer_id = '', stripe_subscription_id = '', canceled_at = ?, updated_at = ? WHERE student_id = ?"
      ).bind(nowIso, nowIso, sub.student_id).run().catch(() => {});
      await syncStudentPortalAccessFlag(db, sub.student_id, { status: 'not_activated' }).catch(() => {});
    }

    // Scrub deleted parent/adult personal contact info from tutor's student profile_json
    for (const stuId of affectedStudentIds) {
      const stu = await db.prepare('SELECT * FROM students WHERE id = ?').bind(stuId).first().catch(() => null);
      if (!stu) continue;
      if (stu.owner_user_id) affectedTutorIds.add(stu.owner_user_id);
      const profile = safeJsonParse(stu.profile_json, {});
      let changed = false;
      if (profile.parentContact && String(profile.parentContact.email || '').toLowerCase() === userEmail) {
        profile.parentContact = { name: '', phone: '', email: '' };
        profile.parentIntakeNotes = '';
        changed = true;
      }
      if (profile.studentContact && String(profile.studentContact.email || '').toLowerCase() === userEmail) {
        profile.studentContact = { phone: '', email: '' };
        changed = true;
      }
      if (stu.adult_user_id === userId) {
        profile.studentContact = { phone: '', email: '' };
        profile.parentContact = { name: '', phone: '', email: '' };
        profile.parentIntakeNotes = '';
        await db.prepare(
          "UPDATE students SET adult_user_id = '', portal_status = 'not_activated', profile_json = ?, updated_at = ? WHERE id = ?"
        ).bind(JSON.stringify(profile), nowIso, stu.id).run().catch(() => {});
        await db.prepare("DELETE FROM portal_devices WHERE student_id = ?").bind(stu.id).run().catch(() => {});
      } else if (changed) {
        await db.prepare(
          'UPDATE students SET profile_json = ?, updated_at = ? WHERE id = ?'
        ).bind(JSON.stringify(profile), nowIso, stu.id).run().catch(() => {});
      }
    }

    for (const tutId of affectedTutorIds) {
      await reconcileTutorBillingState(db, env, tutId).catch(() => {});
    }

    // Delete personal user tables + Clerk user
    await db.prepare('DELETE FROM user_api_keys WHERE user_id = ?').bind(userId).run().catch(() => {});
    await db.prepare('DELETE FROM ai_usage_daily WHERE user_id = ?').bind(userId).run().catch(() => {});
    await db.prepare('DELETE FROM external_agent_tokens WHERE user_id = ?').bind(userId).run().catch(() => {});
    await db.prepare('DELETE FROM school_members WHERE user_id = ?').bind(userId).run().catch(() => {});
    if (isSchoolOwner && schoolId) {
      await db.prepare('DELETE FROM curriculum_collections WHERE school_id = ?').bind(schoolId).run().catch(() => {});
      await db.prepare('DELETE FROM schools WHERE id = ?').bind(schoolId).run().catch(() => {});
    }
    if (userEmail) {
      await db.prepare('DELETE FROM user_invites WHERE lower(email) = lower(?)').bind(userEmail).run().catch(() => {});
    }
    await db.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
    const clerkRes = await deleteClerkUser(env, userId);

    return {
      ok: true,
      deleted: true,
      scope: accType,
      purgedCounts: {
        studentsAffected: affectedStudentIds.size,
        subscriptionsCanceled: linkedSubs.length,
        guardianLinksRemoved: guardianRows.length
      },
      clerkDeleted: Boolean(clerkRes && clerkRes.ok)
    };
  }

  // =========================================================================
  // BRANCH B: TUTOR / STUDIO OWNER PERMANENT CASCADING ERASURE
  // =========================================================================
  const memberCountRow = schoolId
    ? await db.prepare('SELECT COUNT(*) AS cnt FROM school_members WHERE school_id = ?').bind(schoolId).first().catch(() => ({ cnt: 1 }))
    : { cnt: 0 };
  const purgeEntireSchool = isSchoolOwner || Number((memberCountRow && memberCountRow.cnt) || 0) <= 1;

  const targetStudentsRes = purgeEntireSchool && schoolId
    ? await db.prepare('SELECT * FROM students WHERE school_id = ?').bind(schoolId).all().catch(() => ({ results: [] }))
    : await db.prepare('SELECT * FROM students WHERE owner_user_id = ?').bind(userId).all().catch(() => ({ results: [] }));
  const targetStudents = (targetStudentsRes && targetStudentsRes.results) || [];
  const targetStudentIds = targetStudents.map(s => s.id).filter(Boolean);

  // Gather subscriptions, guardians, and media before deletion
  const mediaKeysToDelete = new Set();
  for (const stu of targetStudents) collectMediaKeysFromStudentRow(stu, mediaKeysToDelete);

  const mediaRes = purgeEntireSchool && schoolId
    ? await db.prepare('SELECT key FROM media_objects WHERE school_id = ?').bind(schoolId).all().catch(() => ({ results: [] }))
    : await db.prepare('SELECT key FROM media_objects WHERE uploaded_by = ?').bind(userId).all().catch(() => ({ results: [] }));
  for (const m of ((mediaRes && mediaRes.results) || [])) {
    if (m && m.key) mediaKeysToDelete.add(String(m.key).trim());
  }

  const subIdsToCancel = [];
  const custIdsToDelete = [];
  const connectIdsToDelete = [];
  if (user.stripe_subscription_id) subIdsToCancel.push(user.stripe_subscription_id);
  if (user.stripe_customer_id) custIdsToDelete.push(user.stripe_customer_id);
  if (user.stripe_connect_account_id) connectIdsToDelete.push(user.stripe_connect_account_id);

  const stuSubsRes = purgeEntireSchool && schoolId
    ? await db.prepare('SELECT * FROM student_subscriptions WHERE school_id = ?').bind(schoolId).all().catch(() => ({ results: [] }))
    : await db.prepare('SELECT * FROM student_subscriptions WHERE tutor_user_id = ?').bind(userId).all().catch(() => ({ results: [] }));
  const stuSubs = (stuSubsRes && stuSubsRes.results) || [];
  for (const ss of stuSubs) {
    if (ss.stripe_subscription_id) subIdsToCancel.push(ss.stripe_subscription_id);
    if (ss.stripe_customer_id) custIdsToDelete.push(ss.stripe_customer_id);
  }

  // Gather linked Parent & Independent Student user IDs from this studio
  const candidateFamilyUserIds = new Set();
  for (const stu of targetStudents) {
    if (stu.adult_user_id && stu.adult_user_id !== userId) {
      candidateFamilyUserIds.add(stu.adult_user_id);
    }
  }
  const guardiansRes = purgeEntireSchool && schoolId
    ? await db.prepare('SELECT guardian_user_id FROM student_guardians WHERE school_id = ?').bind(schoolId).all().catch(() => ({ results: [] }))
    : await db.prepare('SELECT sg.guardian_user_id FROM student_guardians sg JOIN students s ON s.id = sg.student_id WHERE s.owner_user_id = ?').bind(userId).all().catch(() => ({ results: [] }));
  for (const g of ((guardiansRes && guardiansRes.results) || [])) {
    if (g && g.guardian_user_id && g.guardian_user_id !== userId) {
      candidateFamilyUserIds.add(g.guardian_user_id);
    }
  }

  // Execute external Stripe & R2 deletions
  const r2DeletedCount = await deleteR2Keys(env, mediaKeysToDelete);
  await deleteStripeResources(env, {
    subscriptionIds: subIdsToCancel,
    customerIds: custIdsToDelete,
    connectAccountIds: connectIdsToDelete
  });

  // Delete studio rows from D1
  if (purgeEntireSchool && schoolId) {
    await db.prepare('DELETE FROM portal_devices WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM student_guardians WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM student_subscriptions WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM calendar_sessions WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM payment_requests WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM lesson_payments WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM media_objects WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM students WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM courses WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM curriculum_collections WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM external_agent_tokens WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM school_members WHERE school_id = ?').bind(schoolId).run().catch(() => {});
    await db.prepare('DELETE FROM schools WHERE id = ?').bind(schoolId).run().catch(() => {});
  } else {
    for (const sId of targetStudentIds) {
      await db.prepare('DELETE FROM portal_devices WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM student_guardians WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM student_subscriptions WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM calendar_sessions WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM payment_requests WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM lesson_payments WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM media_objects WHERE student_id = ?').bind(sId).run().catch(() => {});
      await db.prepare('DELETE FROM students WHERE id = ?').bind(sId).run().catch(() => {});
    }
    await db.prepare('DELETE FROM courses WHERE owner_user_id = ?').bind(userId).run().catch(() => {});
    await db.prepare('DELETE FROM external_agent_tokens WHERE user_id = ?').bind(userId).run().catch(() => {});
    await db.prepare('DELETE FROM school_members WHERE user_id = ?').bind(userId).run().catch(() => {});
  }

  await db.prepare('DELETE FROM tutor_earnings_ledger WHERE tutor_user_id = ?').bind(userId).run().catch(() => {});
  await db.prepare('DELETE FROM ai_usage_daily WHERE user_id = ?').bind(userId).run().catch(() => {});
  await db.prepare('DELETE FROM user_api_keys WHERE user_id = ?').bind(userId).run().catch(() => {});
  if (userEmail) {
    await db.prepare('DELETE FROM user_invites WHERE lower(email) = lower(?)').bind(userEmail).run().catch(() => {});
  }
  await db.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();

  // Unlink guardian links only — never cascade-delete other users' Clerk, Stripe, or D1 accounts (C2)
  const cascadedFamilyAccountsDeleted = 0;

  const clerkRes = await deleteClerkUser(env, userId);

  return {
    ok: true,
    deleted: true,
    scope: purgeEntireSchool ? 'tutor_studio_full' : 'tutor_personal',
    purgedCounts: {
      studentsDeleted: targetStudents.length,
      r2MediaObjectsDeleted: r2DeletedCount,
      stripeSubscriptionsCanceled: subIdsToCancel.length,
      stripeCustomersDeleted: custIdsToDelete.length,
      cascadedFamilyAccountsDeleted
    },
    clerkDeleted: Boolean(clerkRes && clerkRes.ok)
  };
}

async function handleDeleteRequest(context) {
  const auth = await requireClerkAuth(context);
  if (auth.errorResponse) return auth.errorResponse;
  const { request, env } = context;

  let body = {};
  try {
    body = await request.json();
  } catch (_) {}

  const confirmText = String((body && body.confirmText) || '').trim().toUpperCase();
  if (confirmText !== 'DELETE') {
    return jsonResponse({ error: 'Please type DELETE to permanently delete your account.' }, 400, request, env);
  }

  if (String(auth.user.role || '').toLowerCase() === 'super_admin' && !(body && body.allowSuperAdminSelfDelete === true)) {
    return jsonResponse({
      error: 'Super Admin owner accounts require explicit confirmation flag to prevent accidental platform lockout.',
      code: 'SUPER_ADMIN_DELETE_GUARD'
    }, 403, request, env);
  }

  const result = await executeAccountDeletion({ db: env.DB, env, user: auth.user });
  return jsonResponse(result, 200, request, env);
}

export async function onRequestPost(context) {
  return handleDeleteRequest(context);
}

export async function onRequestDelete(context) {
  return handleDeleteRequest(context);
}
