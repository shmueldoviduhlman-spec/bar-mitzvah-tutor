/**
 * TutorPilot Operator Architecture — Section 2: Unified Shared Action Layer
 *
 * Unifies manual UI controls and `My Agent` AI write tools into one async pipeline:
 *   executeTutorPilotAction(actionType, payload, { source: 'manual' | 'agent' })
 *
 * Guarantees:
 *   1. Manual controls and AI tools execute identical state transitions & D1 sync.
 *   2. Every action emits a structured `tp:action-executed` CustomEvent & callback
 *      with `focusTarget` (prepared for Section 3 Split-View Auto-Follow).
 *   3. Every reversible mutation records `undoDescriptor` (`beforeSnapshot` / `afterSnapshot`
 *      + `revertLocalAndSync` descriptor) in `APP_STATE._operatorActionHistory`
 *      (prepared for Section 3 Multi-Step Undo Stack).
 *   4. Teacher-Only blocks are strictly stripped from any student `assignedLessons` snapshots.
 */
(function (globalScope) {
  'use strict';

  const winScope = typeof window !== 'undefined' ? window : globalScope;
  const root = typeof Proxy === 'function'
    ? new Proxy(globalScope, {
        get(target, prop) {
          if (prop in target && target[prop] !== undefined) return target[prop];
          if (winScope && prop in winScope) return winScope[prop];
          return undefined;
        },
        set(target, prop, value) {
          target[prop] = value;
          if (winScope && winScope !== target) winScope[prop] = value;
          return true;
        }
      })
    : globalScope;

  const MAX_ACTION_HISTORY = 30;
  const actionListeners = new Set();

  function getAppState() {
    if (root.APP_STATE) return root.APP_STATE;
    if (typeof APP_STATE !== 'undefined') return APP_STATE;
    return { lang: 'en', students: [], customCourses: [] };
  }

  function getToolbox() {
    return root.TP_TOOLBOX || null;
  }

  function deepCloneSafe(val) {
    if (val === null || val === undefined) return val;
    try {
      return JSON.parse(JSON.stringify(val));
    } catch (_) {
      return val;
    }
  }

  function getActionHistoryStack() {
    const st = getAppState();
    if (!Array.isArray(st._operatorActionHistory)) {
      st._operatorActionHistory = [];
    }
    return st._operatorActionHistory;
  }

  function clearActionHistoryStack() {
    const st = getAppState();
    st._operatorActionHistory = [];
  }

  function onTutorPilotAction(listener) {
    if (typeof listener !== 'function') return () => {};
    actionListeners.add(listener);
    return () => actionListeners.delete(listener);
  }

  function emitActionTelemetry(entry) {
    actionListeners.forEach(fn => {
      try { fn(entry); } catch (_) {}
    });
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent('tp:action-executed', { detail: entry }));
      } catch (_) {}
    }
  }

  function recordUndoHistoryEntry(entry) {
    if (!entry || !entry.undoDescriptor) return;
    const stack = getActionHistoryStack();
    stack.push(entry);
    if (stack.length > MAX_ACTION_HISTORY) {
      stack.splice(0, stack.length - MAX_ACTION_HISTORY);
    }
  }

  function resolveStudentByIdOrName(idOrName) {
    if (root.TP_AGENT_ENGINE && typeof root.TP_AGENT_ENGINE.resolveStudentStrict === 'function') {
      return root.TP_AGENT_ENGINE.resolveStudentStrict(idOrName);
    }
    const st = getAppState();
    const list = Array.isArray(st.students) ? st.students : [];
    const q = String(idOrName || '').trim().toLowerCase();
    const hit = list.find(s => s && (String(s.id).toLowerCase() === q || String(s.name || '').toLowerCase() === q));
    return { student: hit || null, ambiguous: false, candidates: [] };
  }

  function resolveCourseAndLesson(courseIdOrName, lessonIdOrTitle) {
    const st = getAppState();
    const courses = (Array.isArray(st.customCourses) ? st.customCourses : []).filter(c => c && !c.archived);
    let course = null;
    if (root.TP_AGENT_ENGINE && typeof root.TP_AGENT_ENGINE.resolveCourseFlexible === 'function') {
      const cr = root.TP_AGENT_ENGINE.resolveCourseFlexible(courseIdOrName);
      course = cr.course || null;
      if (!course && cr.ambiguous) {
        return { course: null, lesson: null, error: 'AMBIGUOUS_COURSE', candidates: cr.candidates };
      }
    } else {
      const cq = String(courseIdOrName || '').trim().toLowerCase();
      course = courses.find(c => String(c.id).toLowerCase() === cq || String(c.title_en || '').toLowerCase() === cq) || courses[0] || null;
    }
    if (!course) {
      return {
        course: null,
        lesson: null,
        error: 'COURSE_NOT_FOUND',
        candidates: courses.slice(0, 8).map(c => ({ id: c.id, title_en: c.title_en || '', title_he: c.title_he || '' }))
      };
    }

    const lessons = (Array.isArray(course.lessons) ? course.lessons : []).filter(l => l && !l.archived);
    const lq = String(lessonIdOrTitle || '').trim().toLowerCase();
    let lesson = null;
    if (!lq) {
      lesson = (st.studioSelectedLessonId && lessons.find(l => l.id === st.studioSelectedLessonId)) || lessons[0] || null;
    } else {
      lesson = lessons.find(l =>
        String(l.id).toLowerCase() === lq ||
        String(l.title_en || '').toLowerCase().trim() === lq ||
        String(l.title_he || '').toLowerCase().trim() === lq ||
        `lesson ${l.lesson_num}` === lq ||
        String(l.lesson_num) === lq.replace(/^#/, '')
      ) || lessons.find(l =>
        String(l.title_en || '').toLowerCase().includes(lq) ||
        String(l.title_he || '').toLowerCase().includes(lq)
      ) || null;
    }

    if (!lesson) {
      return {
        course,
        lesson: null,
        error: 'LESSON_NOT_FOUND',
        candidates: lessons.slice(0, 12).map(l => ({ id: l.id, lesson_num: l.lesson_num, title_en: l.title_en || '', title_he: l.title_he || '' }))
      };
    }
    return { course, lesson, error: null, candidates: [] };
  }

  /**
   * Keep student `assignedLessons` snapshots synchronized when a lesson's blocks/sections update,
   * strictly omitting any `teacherOnly` / `teacher_cue` sections or blocks!
   */
  function syncAssignedStudentLessonSnapshots(course, lesson) {
    const st = getAppState();
    const tb = getToolbox();
    const students = Array.isArray(st.students) ? st.students : [];
    const bpSections = (course.blueprint && Array.isArray(course.blueprint.sections)) ? course.blueprint.sections : [];
    const extraBlocks = Array.isArray(lesson.toolboxBlocks) ? lesson.toolboxBlocks : [];

    const buildSafeStudentSections = () => {
      const out = [];
      bpSections.forEach(sec => {
        if (!sec || sec.type === 'quiz') return;
        const raw = lesson.sections && lesson.sections[sec.id];
        const parsed = typeof root.parseStructuredSectionData === 'function'
          ? root.parseStructuredSectionData(raw, sec.type)
          : (tb ? tb.parseTier1BlockData(raw, sec.type) : {});
        if (tb && tb.isTeacherOnlyBlockOrSection(sec, parsed)) return;
        if (sec.teacher_only || sec.teacherOnly || sec.type === 'teacher_cue') return;
        if (!raw && (!Array.isArray(lesson.recordings) || sec.type !== 'audio')) return;

        const cleanData = deepCloneSafe(parsed || {});
        if (cleanData && cleanData._style && cleanData._style.rightColumn && cleanData._style.rightColumn.teacherOnly) {
          delete cleanData._style.rightColumn;
          cleanData._style.layoutCols = 1;
        }
        out.push({
          id: sec.id,
          type: sec.type,
          name: sec.name || 'Section',
          name_he: sec.name_he || '',
          _style: sec._style ? deepCloneSafe(sec._style) : undefined,
          data: cleanData
        });
      });

      extraBlocks.forEach(blk => {
        if (!blk) return;
        if (tb && tb.isTeacherOnlyBlockOrSection(blk, blk.data)) return;
        if (blk.teacherOnly || blk.teacher_only || blk.type === 'teacher_cue') return;
        const cleanBlk = deepCloneSafe(blk);
        if (cleanBlk.style && cleanBlk.style.rightColumn && cleanBlk.style.rightColumn.teacherOnly) {
          delete cleanBlk.style.rightColumn;
          cleanBlk.style.layoutCols = 1;
        }
        out.push({
          id: cleanBlk.id,
          type: cleanBlk.type || 'text',
          name: cleanBlk.title || cleanBlk.name || 'Study Block',
          style: cleanBlk.style,
          data: cleanBlk.data || cleanBlk
        });
      });
      return out;
    };

    students.forEach(stu => {
      if (!stu || !stu.skills || !Array.isArray(stu.skills.assignedLessons)) return;
      const idx = stu.skills.assignedLessons.findIndex(al => al && String(al.lessonId || al.id) === String(lesson.id));
      if (idx >= 0) {
        stu.skills.assignedLessons[idx].sections = buildSafeStudentSections();
        stu.skills.assignedLessons[idx].title = lesson.title_en || lesson.title_he || stu.skills.assignedLessons[idx].title;
      }
    });
  }

  async function persistStudentAndRefreshUi(student, opts) {
    const o = opts || {};
    const st = getAppState();
    if (student && student.skills) student.skills._updatedAt = Date.now();
    if (typeof root.saveStudentsToStorage === 'function') root.saveStudentsToStorage(true);
    if (!o.skipCloudSync && student && typeof root.pushStudentToCloud === 'function') {
      await root.pushStudentToCloud(student);
    }
    if (!o.skipRender) {
      if (st.activeStudentDrawerId === student.id && typeof root.renderStudentDrawer === 'function') {
        root.renderStudentDrawer(student.id, true);
      }
      if (typeof root.renderStudents === 'function') root.renderStudents();
    }
  }

  async function persistCourseAndRefreshUi(course, lesson, opts) {
    const o = opts || {};
    const nowIso = new Date().toISOString();
    if (lesson) lesson.updated_at = nowIso;
    if (course) course.updated_at = nowIso;
    if (course && lesson) syncAssignedStudentLessonSnapshots(course, lesson);
    if (typeof root.saveCustomCoursesToStorage === 'function') root.saveCustomCoursesToStorage(true);
    if (!o.skipCloudSync && typeof root.isHttpRuntime === 'function' && root.isHttpRuntime() && typeof root.pushCustomCoursesToCloud === 'function') {
      try { await root.pushCustomCoursesToCloud(); } catch (_) {}
    }
    if (!o.skipRender && course && typeof root.renderCourseStudio === 'function') {
      const st = getAppState();
      if (st.insideCourseId === course.id || st.activeCourseId === course.id) {
        root.renderCourseStudio(course.id, lesson ? lesson.id : null);
      }
    }
  }

  // =========================================================================
  // ACTION HANDLERS (TIER 1, TIER 2, TIER 3 & WRAPPED CORE ACTIONS)
  // =========================================================================
  const ACTION_HANDLERS = {
    /**
     * TIER 1A: Course Lesson Heavy Blocks, Multi-Column, Collapsible, Teacher-Only & Typography
     */
    'lesson.update_blocks': async (payload, opts) => {
      const tb = getToolbox();
      const { course, lesson, error, candidates } = resolveCourseAndLesson(payload.courseId || payload.courseIdOrName, payload.lessonId || payload.lessonIdOrTitle);
      if (!course || !lesson) {
        return { ok: false, error: error || 'LESSON_NOT_FOUND', candidates };
      }

      const beforeSnapshot = {
        blueprintSections: deepCloneSafe(course.blueprint && course.blueprint.sections ? course.blueprint.sections : []),
        lessonSections: deepCloneSafe(lesson.sections || {}),
        lessonSectionsHe: deepCloneSafe(lesson.sections_he || {}),
        toolboxBlocks: deepCloneSafe(lesson.toolboxBlocks || []),
        lessonStyle: deepCloneSafe(lesson.lessonStyle || {})
      };

      if (!course.blueprint || typeof course.blueprint !== 'object') {
        course.blueprint = { version: '1.0', sections: [] };
      }
      if (!Array.isArray(course.blueprint.sections)) course.blueprint.sections = [];
      if (!lesson.sections || typeof lesson.sections !== 'object') lesson.sections = {};
      if (!Array.isArray(lesson.toolboxBlocks)) lesson.toolboxBlocks = [];

      const ops = Array.isArray(payload.operations) ? payload.operations.slice() : [];
      if (Array.isArray(payload.addBlocks)) {
        payload.addBlocks.forEach(b => ops.push({ op: 'add_block', block: b }));
      }
      if (Array.isArray(payload.sectionUpdates)) {
        payload.sectionUpdates.forEach(su => ops.push({ op: 'update_section', ...su }));
      }
      if (payload.style && payload.sectionId) {
        ops.push({ op: 'style_section', sectionId: payload.sectionId, style: payload.style });
      }
      if (payload.lessonStyle && typeof payload.lessonStyle === 'object') {
        lesson.lessonStyle = tb ? tb.normalizeBlockStyle({ ...(lesson.lessonStyle || {}), ...payload.lessonStyle }) : { ...(lesson.lessonStyle || {}), ...payload.lessonStyle };
      }

      let appliedCount = 0;
      ops.forEach(opItem => {
        if (!opItem || typeof opItem !== 'object') return;
        const op = String(opItem.op || 'add_block').toLowerCase();

        if (op === 'style_section' || op === 'update_section') {
          const targetSecId = String(opItem.sectionId || '').trim();
          let bpSec = course.blueprint.sections.find(s => s && String(s.id) === targetSecId);
          if (!bpSec && opItem.sectionName) {
            const nm = String(opItem.sectionName).trim().toLowerCase();
            bpSec = course.blueprint.sections.find(s => s && (String(s.name || '').toLowerCase().includes(nm) || String(s.name_he || '').toLowerCase().includes(nm)));
          }
          if (!bpSec && course.blueprint.sections.length > 0 && !targetSecId) {
            bpSec = course.blueprint.sections[0];
          }
          if (bpSec) {
            const sid = bpSec.id;
            const prevRaw = lesson.sections[sid];
            let parsed = typeof root.parseStructuredSectionData === 'function'
              ? root.parseStructuredSectionData(prevRaw, bpSec.type)
              : (tb ? tb.parseTier1BlockData(prevRaw, bpSec.type) : {});
            if (!parsed || typeof parsed !== 'object') parsed = { _structured: true, body: String(prevRaw || '') };

            if (opItem.data && typeof opItem.data === 'object') {
              Object.assign(parsed, opItem.data);
            }
            if (opItem.body !== undefined) parsed.body = String(opItem.body);
            if (Array.isArray(opItem.items)) parsed.items = opItem.items;
            if (Array.isArray(opItem.steps)) parsed.steps = opItem.steps;

            if (opItem.style && typeof opItem.style === 'object') {
              const mergedStyle = tb
                ? tb.normalizeBlockStyle({ ...(bpSec._style || {}), ...(parsed._style || {}), ...opItem.style })
                : { ...(bpSec._style || {}), ...(parsed._style || {}), ...opItem.style };
              bpSec._style = mergedStyle;
              parsed._style = mergedStyle;
              if (opItem.style.teacherOnly !== undefined) {
                bpSec.teacher_only = Boolean(opItem.style.teacherOnly);
                parsed.teacherOnly = Boolean(opItem.style.teacherOnly);
              }
            }
            if (opItem.teacherOnly !== undefined) {
              bpSec.teacher_only = Boolean(opItem.teacherOnly);
              parsed.teacherOnly = Boolean(opItem.teacherOnly);
            }
            if (opItem.name) bpSec.name = tb ? tb.stripUiEmojis(opItem.name) : String(opItem.name);
            if (opItem.name_he) bpSec.name_he = tb ? tb.stripUiEmojis(opItem.name_he) : String(opItem.name_he);

            lesson.sections[sid] = JSON.stringify({ _structured: true, ...parsed });
            appliedCount += 1;
            return;
          }
          // Also check lesson.toolboxBlocks if sectionId matches a toolbox block
          const tbHit = lesson.toolboxBlocks.find(b => b && String(b.id) === targetSecId);
          if (tbHit) {
            if (opItem.title || opItem.name) tbHit.title = tb ? tb.stripUiEmojis(opItem.title || opItem.name) : (opItem.title || opItem.name);
            if (opItem.data && typeof opItem.data === 'object') tbHit.data = { ...(tbHit.data || {}), ...opItem.data };
            if (opItem.style && typeof opItem.style === 'object') {
              tbHit.style = tb ? tb.normalizeBlockStyle({ ...(tbHit.style || {}), ...opItem.style }) : { ...(tbHit.style || {}), ...opItem.style };
            }
            if (opItem.teacherOnly !== undefined) {
              tbHit.teacherOnly = Boolean(opItem.teacherOnly);
              if (tbHit.style) tbHit.style.teacherOnly = Boolean(opItem.teacherOnly);
            }
            appliedCount += 1;
          }
        } else if (op === 'add_section' || op === 'add_blueprint_section') {
          const bType = String(opItem.type || (opItem.block && opItem.block.type) || 'callout').toLowerCase();
          const newSecId = String(opItem.sectionId || ('sec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)));
          const meta = (root.COURSE_BLOCK_CATALOG && root.COURSE_BLOCK_CATALOG[bType]) || (tb && tb.TIER1_CATALOG_EXTENSIONS[bType]) || { label: 'Study Block', icon: 'layers', color: 'indigo' };
          const normStyle = opItem.style ? (tb ? tb.normalizeBlockStyle(opItem.style) : opItem.style) : undefined;
          const isTO = Boolean(opItem.teacherOnly || (normStyle && normStyle.teacherOnly) || bType === 'teacher_cue');
          course.blueprint.sections.push({
            id: newSecId,
            name: (tb ? tb.stripUiEmojis(opItem.name || opItem.title || '') : (opItem.name || '')) || meta.label,
            name_he: (tb ? tb.stripUiEmojis(opItem.name_he || '') : '') || meta.label_he || '',
            type: bType,
            teacher_only: isTO,
            _style: normStyle
          });
          const dataObj = (opItem.data && typeof opItem.data === 'object')
            ? opItem.data
            : (tb && tb.parseTier1BlockData(opItem.body || '', bType)) || { body: String(opItem.body || '') };
          lesson.sections[newSecId] = JSON.stringify({
            _structured: true,
            ...dataObj,
            ...(normStyle ? { _style: normStyle } : {}),
            ...(isTO ? { teacherOnly: true } : {})
          });
          appliedCount += 1;
        } else if (op === 'add_block') {
          const rawBlk = opItem.block || opItem;
          const bType = String(rawBlk.type || 'callout').toLowerCase();
          const blkId = String(rawBlk.id || ('lblk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)));
          const normStyle = tb
            ? tb.normalizeBlockStyle({ ...(rawBlk.style || {}), teacherOnly: Boolean(rawBlk.teacherOnly || (rawBlk.style && rawBlk.style.teacherOnly) || bType === 'teacher_cue') })
            : (rawBlk.style || {});
          const parsedData = (rawBlk.data && typeof rawBlk.data === 'object')
            ? rawBlk.data
            : ((tb && tb.parseTier1BlockData(rawBlk.body || '', bType)) || { body: String(rawBlk.body || '') });
          lesson.toolboxBlocks.push({
            id: blkId,
            type: bType,
            title: tb ? tb.stripUiEmojis(rawBlk.title || rawBlk.name || '') : String(rawBlk.title || ''),
            teacherOnly: Boolean(normStyle.teacherOnly),
            style: normStyle,
            data: parsedData
          });
          appliedCount += 1;
        } else if (op === 'remove_block' || op === 'delete_block') {
          const rmId = String(opItem.blockId || opItem.sectionId || '').trim();
          const beforeLen = lesson.toolboxBlocks.length;
          lesson.toolboxBlocks = lesson.toolboxBlocks.filter(b => b && String(b.id) !== rmId);
          if (lesson.toolboxBlocks.length < beforeLen) appliedCount += 1;
        } else if (op === 'reorder_blocks' && Array.isArray(opItem.orderedIds)) {
          const idMap = new Map(lesson.toolboxBlocks.map(b => [String(b.id), b]));
          const next = [];
          opItem.orderedIds.forEach(id => {
            if (idMap.has(String(id))) {
              next.push(idMap.get(String(id)));
              idMap.delete(String(id));
            }
          });
          idMap.forEach(rem => next.push(rem));
          lesson.toolboxBlocks = next;
          appliedCount += 1;
        }
      });

      await persistCourseAndRefreshUi(course, lesson, opts);

      const afterSnapshot = {
        blueprintSections: deepCloneSafe(course.blueprint.sections),
        lessonSections: deepCloneSafe(lesson.sections),
        lessonSectionsHe: deepCloneSafe(lesson.sections_he || {}),
        toolboxBlocks: deepCloneSafe(lesson.toolboxBlocks),
        lessonStyle: deepCloneSafe(lesson.lessonStyle || {})
      };

      return {
        ok: true,
        data: {
          courseId: course.id,
          courseTitle: course.title_en || course.title_he || course.id,
          lessonId: lesson.id,
          lessonTitle: lesson.title_en || lesson.title_he || lesson.id,
          appliedOperationsCount: appliedCount,
          totalBlueprintSections: course.blueprint.sections.length,
          totalToolboxBlocks: lesson.toolboxBlocks.length
        },
        focusTarget: { view: 'course', tab: 'study', courseId: course.id, lessonId: lesson.id },
        undoDescriptor: {
          entityKind: 'lesson',
          courseId: course.id,
          lessonId: lesson.id,
          beforeSnapshot,
          afterSnapshot
        }
      };
    },

    /**
     * TIER 1B: Custom Goals Heavy Blocks & Goal Management
     */
    'goal.update_blocks': async (payload, opts) => {
      const tb = getToolbox();
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (stuRes.ambiguous) return { ok: false, error: 'AMBIGUOUS_STUDENT', candidates: stuRes.candidates };
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND', candidates: stuRes.candidates };
      const student = stuRes.student;
      if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);
      if (!Array.isArray(student.skills.customGoals)) student.skills.customGoals = [];

      const gq = String(payload.goalId || payload.goalIdOrTitle || '').trim().toLowerCase();
      let goal = student.skills.customGoals.find(g =>
        g && (String(g.id).toLowerCase() === gq || String(g.title || '').toLowerCase().trim() === gq)
      ) || (gq ? student.skills.customGoals.find(g => g && String(g.title || '').toLowerCase().includes(gq)) : null);

      if (!goal && payload.createIfMissing && payload.goalIdOrTitle) {
        goal = {
          id: 'goal_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          title: tb ? tb.stripUiEmojis(payload.goalIdOrTitle) : String(payload.goalIdOrTitle).trim(),
          completed: false,
          images: [],
          pdfs: [],
          recordings: [],
          blocks: []
        };
        student.skills.customGoals.push(goal);
      }

      if (!goal) {
        return {
          ok: false,
          error: 'GOAL_NOT_FOUND',
          candidates: student.skills.customGoals.map(g => ({ id: g.id, title: g.title || '' }))
        };
      }

      const beforeSnapshot = deepCloneSafe(student.skills.customGoals);
      if (!Array.isArray(goal.blocks)) goal.blocks = [];

      const normalizeIncomingBlock = (raw) => {
        const bType = String(raw.type || 'callout').toLowerCase();
        const style = tb
          ? tb.normalizeBlockStyle({ ...(raw.style || {}), teacherOnly: Boolean(raw.teacherOnly || (raw.style && raw.style.teacherOnly) || bType === 'teacher_cue') })
          : (raw.style || {});
        const data = (raw.data && typeof raw.data === 'object')
          ? raw.data
          : ((tb && tb.parseTier1BlockData(raw.body || '', bType)) || { body: String(raw.body || '') });
        return {
          id: String(raw.id || ('gblk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6))),
          type: bType,
          title: tb ? tb.stripUiEmojis(raw.title || raw.name || '') : String(raw.title || ''),
          teacherOnly: Boolean(style.teacherOnly),
          style,
          data
        };
      };

      const mode = String(payload.mode || 'append').toLowerCase();
      if (mode === 'replace' && Array.isArray(payload.blocks)) {
        goal.blocks = payload.blocks.map(normalizeIncomingBlock);
      } else if (mode === 'remove_block' && payload.removeBlockId) {
        goal.blocks = goal.blocks.filter(b => b && String(b.id) !== String(payload.removeBlockId));
      } else if (Array.isArray(payload.blocks)) {
        payload.blocks.forEach(rb => {
          const nb = normalizeIncomingBlock(rb);
          const existIdx = goal.blocks.findIndex(x => x && String(x.id) === nb.id);
          if (existIdx >= 0) goal.blocks[existIdx] = nb;
          else goal.blocks.push(nb);
        });
      }

      if (payload.goalTitle && String(payload.goalTitle).trim()) {
        goal.title = tb ? tb.stripUiEmojis(payload.goalTitle) : String(payload.goalTitle).trim();
      }
      if (payload.style && typeof payload.style === 'object') {
        goal.style = tb ? tb.normalizeBlockStyle({ ...(goal.style || {}), ...payload.style }) : { ...(goal.style || {}), ...payload.style };
      }

      await persistStudentAndRefreshUi(student, opts);
      const afterSnapshot = deepCloneSafe(student.skills.customGoals);

      return {
        ok: true,
        data: {
          studentId: student.id,
          studentName: student.name,
          goalId: goal.id,
          goalTitle: goal.title,
          blocksCount: goal.blocks.length,
          teacherOnlyBlocksCount: goal.blocks.filter(b => b && b.teacherOnly).length
        },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'goals', itemId: goal.id },
        undoDescriptor: {
          entityKind: 'student_goals',
          studentId: student.id,
          goalId: goal.id,
          beforeSnapshot,
          afterSnapshot
        }
      };
    },

    /**
     * TIER 2A: Homework Medium Toolbox Formatting, Checklists, Confidence & Audio Prompts
     */
    'homework.update_formatting': async (payload, opts) => {
      const tb = getToolbox();
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (stuRes.ambiguous) return { ok: false, error: 'AMBIGUOUS_STUDENT', candidates: stuRes.candidates };
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND', candidates: stuRes.candidates };
      const student = stuRes.student;
      if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);

      const hwList = typeof root.getStudentHomeworkList === 'function' ? root.getStudentHomeworkList(student) : [];
      const reqId = String(payload.homeworkId || '').trim();
      let target = null;
      if (reqId === '__primary__') {
        target = student.skills.homework;
      } else if (reqId && Array.isArray(student.skills.homeworkItems)) {
        target = student.skills.homeworkItems.find(h => h && String(h.id) === reqId);
      } else if (!reqId && hwList.length === 1) {
        const onlyId = String(hwList[0].id || '__primary__');
        target = onlyId === '__primary__'
          ? student.skills.homework
          : (student.skills.homeworkItems || []).find(h => h && String(h.id) === onlyId);
      }

      if (!target) {
        return {
          ok: false,
          error: hwList.length > 1 ? 'AMBIGUOUS_HOMEWORK_ID' : 'HOMEWORK_NOT_FOUND',
          candidates: hwList.map(h => ({ homeworkId: h.id || '__primary__', task: h.task || '' }))
        };
      }

      const beforeSnapshot = {
        homework: deepCloneSafe(student.skills.homework),
        homeworkItems: deepCloneSafe(student.skills.homeworkItems || [])
      };

      const curMeta = tb ? tb.normalizeHomeworkToolboxMeta(target) : { formatting: {}, checklist: [], linkCards: [] };
      const fmtPatch = payload.formatting && typeof payload.formatting === 'object' ? payload.formatting : payload;

      target.formatting = {
        ...curMeta.formatting,
        ...(fmtPatch.heading !== undefined ? { heading: tb ? tb.stripUiEmojis(fmtPatch.heading) : String(fmtPatch.heading) } : {}),
        ...(fmtPatch.listStyle !== undefined && ['plain', 'bullets', 'numbered'].includes(fmtPatch.listStyle) ? { listStyle: fmtPatch.listStyle } : {}),
        ...(fmtPatch.calloutTip !== undefined ? { calloutTip: tb ? tb.stripUiEmojis(fmtPatch.calloutTip) : String(fmtPatch.calloutTip) } : {}),
        ...(fmtPatch.icon !== undefined ? { icon: tb ? tb.sanitizeIconName(fmtPatch.icon, 'clipboard-list') : String(fmtPatch.icon) } : {}),
        ...(fmtPatch.dir !== undefined && ['auto', 'ltr', 'rtl'].includes(String(fmtPatch.dir).toLowerCase()) ? { dir: String(fmtPatch.dir).toLowerCase() } : {}),
        ...(fmtPatch.spacing !== undefined && ['compact', 'normal', 'airy'].includes(String(fmtPatch.spacing).toLowerCase()) ? { spacing: String(fmtPatch.spacing).toLowerCase() } : {})
      };

      if (Array.isArray(payload.checklist)) {
        target.checklist = payload.checklist.map((c, idx) => (typeof c === 'string'
          ? { id: `hwc_${idx + 1}`, text: tb ? tb.stripUiEmojis(c) : c, done: false }
          : { id: String(c.id || `hwc_${idx + 1}`), text: tb ? tb.stripUiEmojis(c.text || '') : String(c.text || ''), done: Boolean(c.done || c.checked) }
        )).filter(x => x.text);
      }
      if (payload.confidenceCheckIn !== undefined) target.confidenceCheckIn = Boolean(payload.confidenceCheckIn);
      if (payload.requestAudioSubmission !== undefined) target.requestAudioSubmission = Boolean(payload.requestAudioSubmission);
      if (Array.isArray(payload.linkCards)) {
        target.linkCards = payload.linkCards.filter(l => l && l.url).map(l => ({
          title: tb ? tb.stripUiEmojis(l.title || l.url) : String(l.title || l.url),
          url: String(l.url).trim()
        }));
      }
      if (payload.taskText && String(payload.taskText).trim()) {
        target.task = tb ? tb.cleanPlainOutreachText(payload.taskText) : String(payload.taskText).trim();
      }

      await persistStudentAndRefreshUi(student, opts);

      const afterSnapshot = {
        homework: deepCloneSafe(student.skills.homework),
        homeworkItems: deepCloneSafe(student.skills.homeworkItems || [])
      };

      return {
        ok: true,
        data: {
          studentId: student.id,
          studentName: student.name,
          homeworkId: String(target.id || '__primary__'),
          task: target.task,
          formatting: target.formatting,
          checklistCount: Array.isArray(target.checklist) ? target.checklist.length : 0,
          confidenceCheckIn: Boolean(target.confidenceCheckIn),
          requestAudioSubmission: Boolean(target.requestAudioSubmission)
        },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'homework', itemId: String(target.id || '__primary__') },
        undoDescriptor: {
          entityKind: 'student_homework',
          studentId: student.id,
          homeworkId: String(target.id || '__primary__'),
          beforeSnapshot,
          afterSnapshot
        }
      };
    },

    /**
     * TIER 2B: Continuity & Recap Medium Controls
     */
    'recap.update_continuity': async (payload, opts) => {
      const tb = getToolbox();
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (stuRes.ambiguous) return { ok: false, error: 'AMBIGUOUS_STUDENT', candidates: stuRes.candidates };
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND', candidates: stuRes.candidates };
      const student = stuRes.student;
      if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);

      const beforeSnapshot = {
        lastTaught: student.skills.lastTaught || '',
        nextToTeach: student.skills.nextToTeach || '',
        lastTaughtAt: student.skills.lastTaughtAt || '',
        continuityMeta: deepCloneSafe(student.skills.continuityMeta || {})
      };

      if (payload.lastTaught !== undefined) {
        student.skills.lastTaught = tb ? tb.cleanPlainOutreachText(payload.lastTaught) : String(payload.lastTaught || '').trim();
        if (payload.lastTaughtAt) student.skills.lastTaughtAt = String(payload.lastTaughtAt);
      }
      if (payload.nextToTeach !== undefined) {
        student.skills.nextToTeach = tb ? tb.cleanPlainOutreachText(payload.nextToTeach) : String(payload.nextToTeach || '').trim();
      }
      if (payload.dir && ['auto', 'ltr', 'rtl'].includes(String(payload.dir).toLowerCase())) {
        student.skills.continuityMeta = {
          ...(student.skills.continuityMeta || {}),
          dir: String(payload.dir).toLowerCase()
        };
      }

      await persistStudentAndRefreshUi(student, opts);

      const afterSnapshot = {
        lastTaught: student.skills.lastTaught || '',
        nextToTeach: student.skills.nextToTeach || '',
        lastTaughtAt: student.skills.lastTaughtAt || '',
        continuityMeta: deepCloneSafe(student.skills.continuityMeta || {})
      };
      const pacing = tb ? tb.computeStudentPacingBadge(student) : null;

      return {
        ok: true,
        data: {
          studentId: student.id,
          studentName: student.name,
          lastTaught: student.skills.lastTaught,
          nextToTeach: student.skills.nextToTeach,
          pacingStatus: pacing ? pacing.status : 'on_track'
        },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'continuity' },
        undoDescriptor: {
          entityKind: 'student_continuity',
          studentId: student.id,
          beforeSnapshot,
          afterSnapshot
        }
      };
    },

    /**
     * TIER 3A: Shared Notes & Private Notes Simple Toolbox
     */
    'shared_note.add': async (payload, opts) => {
      const tb = getToolbox();
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (stuRes.ambiguous) return { ok: false, error: 'AMBIGUOUS_STUDENT', candidates: stuRes.candidates };
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND', candidates: stuRes.candidates };
      const student = stuRes.student;
      if (!Array.isArray(student.sharedNotes)) student.sharedNotes = [];

      const text = String(payload.text || '').trim();
      if (!text && (!Array.isArray(payload.attachments) || payload.attachments.length === 0)) {
        return { ok: false, error: 'EMPTY_NOTE_TEXT' };
      }

      const beforeSnapshot = deepCloneSafe(student.sharedNotes);
      const normMeta = tb ? tb.normalizeNoteFormatting(payload) : { pinned: Boolean(payload.pinned), formatting: { sizePreset: 'normal', dir: 'auto', callout: 'none' }, links: [], attachments: [] };
      const newNote = {
        id: String(payload.id || ('snote_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6))),
        text,
        pinned: normMeta.pinned,
        formatting: normMeta.formatting,
        links: normMeta.links,
        attachments: normMeta.attachments,
        dateLabel: new Date().toLocaleDateString(getAppState().lang === 'he' ? 'he-IL' : 'en-US', { month: 'short', day: 'numeric' }),
        created_at: new Date().toISOString()
      };
      student.sharedNotes.push(newNote);

      await persistStudentAndRefreshUi(student, opts);
      const afterSnapshot = deepCloneSafe(student.sharedNotes);

      return {
        ok: true,
        data: {
          studentId: student.id,
          studentName: student.name,
          noteId: newNote.id,
          pinned: newNote.pinned,
          formatting: newNote.formatting,
          totalSharedNotes: student.sharedNotes.length
        },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'shared_notes', itemId: newNote.id },
        undoDescriptor: {
          entityKind: 'student_shared_notes',
          studentId: student.id,
          noteId: newNote.id,
          beforeSnapshot,
          afterSnapshot
        }
      };
    },

    'shared_note.update_formatting': async (payload, opts) => {
      const tb = getToolbox();
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (stuRes.ambiguous) return { ok: false, error: 'AMBIGUOUS_STUDENT', candidates: stuRes.candidates };
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND', candidates: stuRes.candidates };
      const student = stuRes.student;

      // Support targeting Private Teacher Notes when `target === 'private'`
      if (String(payload.target || '').toLowerCase() === 'private') {
        const beforePrivate = { notes: student.notes || '', notesFormatting: deepCloneSafe(student.notesFormatting || {}) };
        if (payload.text !== undefined) {
          student.notes = payload.append && student.notes
            ? `${student.notes}\n${String(payload.text).trim()}`
            : String(payload.text);
        }
        const prevFmt = (student.notesFormatting && typeof student.notesFormatting === 'object') ? student.notesFormatting : {};
        student.notesFormatting = {
          sizePreset: payload.sizePreset === 'large' ? 'large' : (payload.sizePreset === 'normal' ? 'normal' : (prevFmt.sizePreset || 'normal')),
          dir: ['auto', 'ltr', 'rtl'].includes(String(payload.dir || '').toLowerCase()) ? String(payload.dir).toLowerCase() : (prevFmt.dir || 'auto'),
          callout: ['none', 'tip', 'important'].includes(String(payload.callout || '').toLowerCase()) ? String(payload.callout).toLowerCase() : (prevFmt.callout || 'none')
        };
        await persistStudentAndRefreshUi(student, opts);
        return {
          ok: true,
          data: { studentId: student.id, studentName: student.name, target: 'private', notesFormatting: student.notesFormatting },
          focusTarget: { view: 'student', studentId: student.id, subTab: 'notes' },
          undoDescriptor: {
            entityKind: 'student_private_notes',
            studentId: student.id,
            beforeSnapshot: beforePrivate,
            afterSnapshot: { notes: student.notes || '', notesFormatting: deepCloneSafe(student.notesFormatting) }
          }
        };
      }

      if (!Array.isArray(student.sharedNotes)) student.sharedNotes = [];
      const nq = String(payload.noteId || '').trim();
      let note = nq
        ? student.sharedNotes.find(n => n && String(n.id) === nq)
        : (student.sharedNotes.length > 0 ? student.sharedNotes[student.sharedNotes.length - 1] : null);

      if (!note && payload.text) {
        return ACTION_HANDLERS['shared_note.add'](payload, opts);
      }
      if (!note) {
        return { ok: false, error: 'SHARED_NOTE_NOT_FOUND' };
      }

      const beforeSnapshot = deepCloneSafe(student.sharedNotes);
      if (payload.text !== undefined && String(payload.text).trim()) {
        note.text = String(payload.text).trim();
      }
      if (payload.pinned !== undefined) note.pinned = Boolean(payload.pinned);

      const prevMeta = tb ? tb.normalizeNoteFormatting(note) : { formatting: { sizePreset: 'normal', dir: 'auto', callout: 'none' }, links: [], attachments: [] };
      const fmtIn = payload.formatting && typeof payload.formatting === 'object' ? payload.formatting : payload;
      note.formatting = {
        sizePreset: fmtIn.sizePreset === 'large' ? 'large' : (fmtIn.sizePreset === 'normal' ? 'normal' : prevMeta.formatting.sizePreset),
        dir: ['auto', 'ltr', 'rtl'].includes(String(fmtIn.dir || '').toLowerCase()) ? String(fmtIn.dir).toLowerCase() : prevMeta.formatting.dir,
        callout: ['none', 'tip', 'important'].includes(String(fmtIn.callout || '').toLowerCase()) ? String(fmtIn.callout).toLowerCase() : prevMeta.formatting.callout
      };
      if (Array.isArray(payload.links)) {
        note.links = payload.links.filter(l => l && l.url).map(l => ({
          label: tb ? tb.stripUiEmojis(l.label || l.title || l.url) : String(l.label || l.url),
          url: String(l.url).trim()
        }));
      }
      if (Array.isArray(payload.attachments)) {
        note.attachments = payload.attachments.filter(a => a && a.url);
      }
      note.updated_at = new Date().toISOString();

      await persistStudentAndRefreshUi(student, opts);
      const afterSnapshot = deepCloneSafe(student.sharedNotes);

      return {
        ok: true,
        data: {
          studentId: student.id,
          studentName: student.name,
          noteId: note.id,
          pinned: Boolean(note.pinned),
          formatting: note.formatting,
          linksCount: Array.isArray(note.links) ? note.links.length : 0
        },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'shared_notes', itemId: note.id },
        undoDescriptor: {
          entityKind: 'student_shared_notes',
          studentId: student.id,
          noteId: note.id,
          beforeSnapshot,
          afterSnapshot
        }
      };
    },

    'shared_note.delete': async (payload, opts) => {
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND' };
      const student = stuRes.student;
      if (!Array.isArray(student.sharedNotes)) return { ok: false, error: 'SHARED_NOTE_NOT_FOUND' };
      const beforeSnapshot = deepCloneSafe(student.sharedNotes);
      student.sharedNotes = student.sharedNotes.filter(n => n && String(n.id) !== String(payload.noteId));
      await persistStudentAndRefreshUi(student, opts);
      return {
        ok: true,
        data: { studentId: student.id, removedNoteId: payload.noteId, remainingCount: student.sharedNotes.length },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'shared_notes' },
        undoDescriptor: {
          entityKind: 'student_shared_notes',
          studentId: student.id,
          beforeSnapshot,
          afterSnapshot: deepCloneSafe(student.sharedNotes)
        }
      };
    },

    /**
     * TIER 3B: Parent & Adult Student Plain-Text Outreach Drafts & Tone Polish
     */
    'parent_message.draft': async (payload, opts) => {
      const tb = getToolbox();
      const stuRes = resolveStudentByIdOrName(payload.studentId || payload.studentNameOrId);
      if (stuRes.ambiguous) return { ok: false, error: 'AMBIGUOUS_STUDENT', candidates: stuRes.candidates };
      if (!stuRes.student) return { ok: false, error: 'STUDENT_NOT_FOUND', candidates: stuRes.candidates };
      const student = stuRes.student;

      const template = String(payload.template || 'progress_update').toLowerCase();
      const tone = String(payload.tone || 'standard').toLowerCase();

      let draftText = '';
      if (template === 'polish_existing' && payload.existingText) {
        draftText = tb ? tb.cleanPlainOutreachText(payload.existingText) : String(payload.existingText).trim();
      } else if (template === 'custom' && payload.customText) {
        draftText = tb ? tb.cleanPlainOutreachText(payload.customText) : String(payload.customText).trim();
      } else {
        draftText = tb
          ? tb.buildDeterministicParentOutreachDraft(student, template)
          : String(payload.customText || '');
      }

      if (tone === 'shorten' || tone === 'concise' || tone === 'warm_up' || tone === 'warm') {
        draftText = tb ? tb.applyDeterministicToneTransform(draftText, tone, student) : draftText;
      }
      draftText = tb ? tb.cleanPlainOutreachText(draftText) : draftText;

      const kind = (template === 'lesson_reminder' || template === 'reminder') ? 'reminder' : 'message';
      if (typeof root.drawerParentMsgKindMap === 'object' && root.drawerParentMsgKindMap) {
        root.drawerParentMsgKindMap[student.id] = kind;
      }
      if (typeof root.drawerParentDraftMap === 'object' && root.drawerParentDraftMap) {
        root.drawerParentDraftMap[student.id] = draftText;
      }
      if (typeof document !== 'undefined') {
        const inp = document.getElementById('input-drawer-parent-message');
        if (inp) inp.value = draftText;
      }

      let postedEntry = null;
      const beforeMsgs = deepCloneSafe(student.parentMessages || []);
      if (payload.postToPortal === true) {
        if (!Array.isArray(student.parentMessages)) student.parentMessages = [];
        postedEntry = {
          id: 'pm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          text: draftText,
          kind,
          dateLabel: new Date().toLocaleDateString(getAppState().lang === 'he' ? 'he-IL' : 'en-US', { month: 'short', day: 'numeric' }),
          createdAt: new Date().toISOString()
        };
        student.parentMessages.push(postedEntry);
        await persistStudentAndRefreshUi(student, opts);
      } else if (!opts.skipRender && getAppState().activeStudentDrawerId === student.id && typeof root.renderStudentDrawer === 'function') {
        root.renderStudentDrawer(student.id, true);
        if (typeof document !== 'undefined') {
          const inpAfter = document.getElementById('input-drawer-parent-message');
          if (inpAfter) inpAfter.value = draftText;
        }
      }

      return {
        ok: true,
        data: {
          studentId: student.id,
          studentName: student.name,
          template,
          tone,
          kind,
          draftText,
          postedToPortal: Boolean(postedEntry),
          postedMessageId: postedEntry ? postedEntry.id : ''
        },
        focusTarget: { view: 'student', studentId: student.id, subTab: 'messages' },
        undoDescriptor: postedEntry ? {
          entityKind: 'student_parent_messages',
          studentId: student.id,
          beforeSnapshot: beforeMsgs,
          afterSnapshot: deepCloneSafe(student.parentMessages)
        } : null
      };
    }
  };

  // =========================================================================
  // MAIN SHARED ACTION ENTRYPOINT
  // =========================================================================
  async function executeTutorPilotAction(actionType, payload, options) {
    const opts = options || {};
    const source = opts.source === 'agent' ? 'agent' : 'manual';
    const typeKey = String(actionType || '').trim();
    const safePayload = (payload && typeof payload === 'object') ? payload : {};
    const handler = ACTION_HANDLERS[typeKey];

    if (!handler) {
      return { ok: false, error: `UNKNOWN_ACTION_TYPE:${typeKey}` };
    }

    const result = await handler(safePayload, opts);
    const actionId = 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const telemetryEntry = {
      actionId,
      actionType: typeKey,
      source,
      ok: Boolean(result && result.ok),
      timestamp: Date.now(),
      focusTarget: (result && result.focusTarget) || null,
      undoDescriptor: (result && result.undoDescriptor) || null,
      data: (result && result.data) || null
    };

    if (telemetryEntry.ok && telemetryEntry.undoDescriptor) {
      recordUndoHistoryEntry(telemetryEntry);
    }
    emitActionTelemetry(telemetryEntry);

    return {
      ...result,
      actionId,
      source
    };
  }

  /**
   * Record telemetry + reversible snapshot for existing core write tools (Homework, Calendar, Billing)
   * when executed by either manual UI or `My Agent` so Section 3 Split-View & Undo track 100% of mutations.
   */
  function recordExternalCoreActionTelemetry(actionType, meta) {
    const m = meta || {};
    const entry = {
      actionId: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      actionType: String(actionType || 'core.mutation'),
      source: m.source === 'agent' ? 'agent' : 'manual',
      ok: m.ok !== false,
      timestamp: Date.now(),
      focusTarget: m.focusTarget || null,
      undoDescriptor: m.undoDescriptor || null,
      data: m.data || null
    };
    if (entry.ok && entry.undoDescriptor) {
      recordUndoHistoryEntry(entry);
    }
    emitActionTelemetry(entry);
    return entry;
  }

  root.executeTutorPilotAction = executeTutorPilotAction;
  root.onTutorPilotAction = onTutorPilotAction;
  root.getOperatorActionHistory = getActionHistoryStack;
  root.clearOperatorActionHistory = clearActionHistoryStack;

  root.TP_SHARED_ACTIONS = {
    MAX_ACTION_HISTORY,
    executeTutorPilotAction,
    recordExternalCoreActionTelemetry,
    onTutorPilotAction,
    getActionHistoryStack,
    clearActionHistoryStack,
    syncAssignedStudentLessonSnapshots
  };

  if (typeof window !== 'undefined') {
    window.TP_SHARED_ACTIONS = root.TP_SHARED_ACTIONS;
    window.executeTutorPilotAction = executeTutorPilotAction;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
