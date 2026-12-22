/**
 * Shared R2 media key extraction and orphan cleanup helpers.
 */

export function extractMediaKeysFromText(text, outSet = new Set()) {
  if (!text) return outSet;
  const str = String(text);
  const matches = str.match(/\/api\/media\/([A-Za-z0-9_.%/-]+)/g) || [];
  for (const m of matches) {
    try {
      const rawKey = decodeURIComponent(m.slice('/api/media/'.length).split('?')[0]).trim();
      if (rawKey) outSet.add(rawKey);
    } catch (_) {
      // Ignore malformed percent-encoding in arbitrary text
    }
  }
  return outSet;
}

export function collectMediaKeysFromStudentRow(stuRow, outSet = new Set()) {
  if (!stuRow) return outSet;
  if (stuRow.avatar_media_key) {
    const k = String(stuRow.avatar_media_key).trim();
    if (k) outSet.add(k);
  }
  extractMediaKeysFromText(stuRow.profile_json, outSet);
  extractMediaKeysFromText(stuRow.skills_json, outSet);
  extractMediaKeysFromText(stuRow.shared_notes_json, outSet);
  extractMediaKeysFromText(stuRow.progress_json, outSet);
  return outSet;
}

export function collectMediaKeysFromCourseRow(courseRow, outSet = new Set()) {
  if (!courseRow) return outSet;
  extractMediaKeysFromText(courseRow.data_json, outSet);
  return outSet;
}

/**
 * Deletes R2 objects and their `media_objects` metadata rows scoped to `schoolId`.
 */
export async function deleteSchoolR2Keys(env, db, schoolId, keysIterable) {
  const bucket = env && env.MEDIA_BUCKET;
  const cleanSchool = String(schoolId || '').trim();
  const safeSchool = cleanSchool.replace(/[^a-zA-Z0-9_-]/g, '_');
  const expectedPrefix = safeSchool ? `schools/${safeSchool}/` : '';
  const keys = [...new Set([...(keysIterable || [])].map(k => String(k || '').trim()).filter(Boolean))];
  if (keys.length === 0) return 0;

  let deleted = 0;
  for (const key of keys) {
    let ownedBySchool = Boolean(expectedPrefix && key.startsWith(expectedPrefix));
    if (!ownedBySchool && db && cleanSchool) {
      const meta = await db.prepare('SELECT school_id FROM media_objects WHERE key = ?').bind(key).first().catch(() => null);
      ownedBySchool = Boolean(meta && meta.school_id === cleanSchool);
    }
    if (!ownedBySchool) continue;

    if (bucket && typeof bucket.delete === 'function') {
      await bucket.delete(key).catch(() => {});
    }
    if (db && cleanSchool) {
      await db.prepare('DELETE FROM media_objects WHERE key = ? AND school_id = ?').bind(key, cleanSchool).run().catch(() => {});
    }
    deleted++;
  }
  return deleted;
}

/**
 * Deletes any keys present in `oldKeysSet` that are absent from `newKeysSet`.
 */
export async function cleanupSupersededMediaKeys(env, db, schoolId, oldKeysSet, newKeysSet) {
  if (!oldKeysSet || oldKeysSet.size === 0) return 0;
  const superseded = [];
  for (const k of oldKeysSet) {
    if (k && (!newKeysSet || !newKeysSet.has(k))) {
      superseded.push(k);
    }
  }
  if (superseded.length === 0) return 0;
  return deleteSchoolR2Keys(env, db, schoolId, superseded);
}
