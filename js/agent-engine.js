/**
 * TutorPilot Operator Architecture — Production Multi-Step Agent Engine
 * Provides:
 *  - Strict PII Firewall & Lean Workspace Index
 *  - 5 Deterministic On-Demand Read Tools (100% live state + full D1 scans)
 *  - Upgraded & New Awaited Write Tools with Hard JS Resource Guardrails
 *  - 5-Round Async Tool Loop with Verbatim Gemini 3 thoughtSignature Compliance
 *  - Layer 3 Personal Tutor Rules State & "My Rules" Slide-Over Drawer Controller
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

  const MAX_TOOL_ROUNDS = 5;
  const CHAT_HISTORY_WINDOW = 14;
  const PERSONAL_RULES_STORAGE_PREFIX = 'tp_agent_personal_rules_v1_';

  const FORBIDDEN_PII_KEYS = new Set([
    'guardianemail',
    'guardianphone',
    'guardian_email',
    'guardian_phone',
    'parentcontact',
    'studentcontact',
    'parentconnectcode',
    'parent_connect_code',
    'studentaccesscode',
    'access_code',
    'guardians',
    'public_token_hash',
    'paytoken',
    'encrypted_key_b64',
    'iv_b64'
  ]);

  const VALID_PAYMENT_METHODS = new Set([
    'stripe_direct',
    'zelle',
    'venmo',
    'cashapp',
    'paypal',
    'cash',
    'bank_transfer',
    'other'
  ]);

  const VALID_SAVED_OUTCOMES = new Set([
    'completed',
    'canceled',
    'late_canceled',
    'no_show'
  ]);

  function getAppState() {
    if (root.APP_STATE) return root.APP_STATE;
    if (typeof APP_STATE !== 'undefined') return APP_STATE;
    return { lang: 'en', students: [], customCourses: [], aiMessages: [] };
  }

  function isHebrewUi() {
    return getAppState().lang === 'he';
  }

  function generateTurnUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return 'turn_' + crypto.randomUUID();
    }
    return 'turn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 12);
  }

  function scrubPiiText(rawText) {
    if (rawText === null || rawText === undefined) return '';
    const str = String(rawText);
    if (str.startsWith('data:')) {
      return '[media-binary-attached]';
    }
    if (/^(https?:\/\/|\/api\/media\/)/i.test(str.trim())) {
      return str.trim();
    }
    // Preserve internal TutorPilot entity IDs (e.g. stu_1734..., les_1734..., hw_1734..., cs_...)
    if (/^(stu|les|cs|sess|ser|hw|att|goal|sn|snote|course|crs|pay|payrec|arule|turn|mat|slot)_[A-Za-z0-9_-]+$/i.test(str.trim())) {
      return str.trim();
    }
    return str
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]')
      .replace(/(?<![A-Za-z0-9_$₪€£])(?:\+?\d[\d\s\-().]{6,}\d)(?![A-Za-z0-9_])/g, (match) => {
        const trimmed = match.trim();
        // Preserve ISO dates like 2026-12-21 and decimal currency amounts like 160.00 (2
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return match;
        if (/\d+\.\d{2}\b/.test(trimmed)) return match;
        const digitCount = trimmed.replace(/\D/g, '').length;
        if (digitCount < 7 || digitCount > 15) return match;
        return '[redacted-phone]';
      })
      .trim();
  }

  function sanitizeAiSafePayload(input, depth) {
    const d = depth || 0;
    if (d > 10) return null;
    if (input === null || input === undefined) return input;
    if (typeof input === 'string') return scrubPiiText(input);
    if (typeof input === 'number' || typeof input === 'boolean') return input;
    if (Array.isArray(input)) {
      return input.map(item => sanitizeAiSafePayload(item, d + 1));
    }
    if (typeof input === 'object') {
      const out = {};
      Object.keys(input).forEach(k => {
        const lower = String(k).toLowerCase();
        if (FORBIDDEN_PII_KEYS.has(lower)) return;
        out[k] = sanitizeAiSafePayload(input[k], d + 1);
      });
      return out;
    }
    return String(input);
  }

  function stripMarkdownForStudentOrParent(raw) {
    return String(raw || '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/`([^`]+)`/g, '$1')
      .trim();
  }

  function formatMoneySafe(cents, currencyCode) {
    const c = Number(cents || 0) || 0;
    const cur = String(currencyCode || 'USD').toUpperCase();
    if (typeof root.formatMoneyCents === 'function' && cur === 'USD') {
      return root.formatMoneyCents(c);
    }
    const symbols = { USD: '$', ILS: '₪', GBP: '£', EUR: '€', CAD: 'CA$' };
    const sym = symbols[cur] || '$';
    const val = c / 100;
    const formatted = Math.abs(val % 1) < 0.001 ? String(Math.round(val)) : val.toFixed(2);
    return `${sym}${formatted}`;
  }

  function normalizeOutcomeValue(raw) {
    const s = String(raw || '').trim().toLowerCase().replace(/-/g, '_');
    if (s === 'cancelled' || s === 'cancel' || s === 'canceled') return 'canceled';
    if (s === 'late_cancelled' || s === 'late_cancel' || s === 'late_canceled') return 'late_canceled';
    if (s === 'no_show' || s === 'noshow' || s === 'missed') return 'no_show';
    if (s === 'completed' || s === 'done' || s === 'taught') return 'completed';
    if (s === 'scheduled' || s === 'upcoming') return 'scheduled';
    return '';
  }

  function parsePageNumbersSpec(rawInput) {
    const out = new Set();
    const list = Array.isArray(rawInput)
      ? rawInput
      : (rawInput !== undefined && rawInput !== null && rawInput !== '' ? String(rawInput).split(',') : []);
    list.forEach(token => {
      if (typeof token === 'number' && Number.isFinite(token) && token >= 1) {
        out.add(Math.trunc(token));
        return;
      }
      const str = String(token || '').trim();
      if (!str) return;
      const rangeMatch = str.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (rangeMatch) {
        const a = parseInt(rangeMatch[1], 10);
        const b = parseInt(rangeMatch[2], 10);
        const lo = Math.max(1, Math.min(a, b));
        const hi = Math.min(lo + 200, Math.max(a, b));
        for (let p = lo; p <= hi; p++) out.add(p);
      } else {
        const n = parseInt(str.replace(/[^\d]/g, ''), 10);
        if (Number.isFinite(n) && n >= 1) out.add(n);
      }
    });
    return Array.from(out).sort((a, b) => a - b);
  }

  function isLiveCloudAuthenticated() {
    const st = getAppState();
    const isHttp = typeof root.isHttpRuntime === 'function' ? root.isHttpRuntime() : false;
    if (!isHttp) return false;
    if (!st.currentUser || !st.currentUser.id) return false;
    return typeof root.apiFetch === 'function';
  }

  // =========================================================================
  // LAYER 3 PERSONAL TUTOR RULES STATE & STORAGE
  // =========================================================================
  function getPersonalRulesStorageKey() {
    const st = getAppState();
    const u = st.currentUser || {};
    const schoolId = typeof root.getActiveSchoolId === 'function' ? root.getActiveSchoolId() : 'school_main_academy';
    const raw = String(u.id || u.email || schoolId || 'default').toLowerCase().replace(/[^a-z0-9_@.-]/g, '_');
    return PERSONAL_RULES_STORAGE_PREFIX + raw;
  }

  function getCachedPersonalRules() {
    const st = getAppState();
    if (Array.isArray(st.agentPersonalRules)) return st.agentPersonalRules;
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(getPersonalRulesStorageKey());
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          st.agentPersonalRules = parsed;
          return parsed;
        }
      } catch (_) {}
    }
    st.agentPersonalRules = [];
    return st.agentPersonalRules;
  }

  function persistPersonalRulesCache(rulesList) {
    const st = getAppState();
    const clean = Array.isArray(rulesList) ? rulesList : [];
    st.agentPersonalRules = clean;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(getPersonalRulesStorageKey(), JSON.stringify(clean));
      } catch (_) {}
    }
    updateMyRulesHeaderBadge();
  }

  async function loadPersonalAgentRulesFromCloud() {
    const cached = getCachedPersonalRules();
    if (!isLiveCloudAuthenticated()) {
      updateMyRulesHeaderBadge();
      return cached;
    }
    try {
      const res = await root.apiFetch('/api/agent-rules');
      if (res && res.ok && Array.isArray(res.rules)) {
        persistPersonalRulesCache(res.rules);
        renderAgentPersonalRulesDrawer();
        return res.rules;
      }
    } catch (_) {}
    updateMyRulesHeaderBadge();
    return cached;
  }

  // =========================================================================
  // LEAN WORKSPACE INDEX & UI CONTEXT
  // =========================================================================
  function getActiveUiContextForAgent() {
    const st = getAppState();
    const pinned = (st.aiPinnedContext && typeof st.aiPinnedContext === 'object') ? st.aiPinnedContext : null;
    const opSnap = (root.TP_OPERATOR_WORKSPACE && typeof root.TP_OPERATOR_WORKSPACE.getOperatorStateSnapshot === 'function')
      ? root.TP_OPERATOR_WORKSPACE.getOperatorStateSnapshot()
      : null;
    const drawerEl = typeof document !== 'undefined' ? document.getElementById('drawer-student-detail') : null;
    const drawerVisible = Boolean(
      (drawerEl && drawerEl.classList && !drawerEl.classList.contains('hidden')) ||
      st._studentDrawerDockedInAi
    );

    let openStudentId = (drawerVisible && st.activeStudentDrawerId) ? String(st.activeStudentDrawerId) : '';
    let openStudentSubTab = String(st.studentDrawerSubTab || st.studentProfileSection || '');
    let activeCourseId = String(st.insideCourseId || st.activeCourseId || '');
    let activeLessonId = String(st.studioSelectedLessonId || '');
    let selectedCalendarDate = String((st.calendar && st.calendar.selectedDateStr) || '');

    if (opSnap && opSnap.activeDockedMeta) {
      if (opSnap.activeDockedView === 'student' && opSnap.activeDockedMeta.studentId) {
        openStudentId = String(opSnap.activeDockedMeta.studentId);
        if (opSnap.activeDockedMeta.subTab) openStudentSubTab = String(opSnap.activeDockedMeta.subTab);
      } else if (opSnap.activeDockedView === 'course' && opSnap.activeDockedMeta.courseId) {
        activeCourseId = String(opSnap.activeDockedMeta.courseId);
        if (opSnap.activeDockedMeta.lessonId) activeLessonId = String(opSnap.activeDockedMeta.lessonId);
      } else if (opSnap.activeDockedView === 'calendar' && opSnap.activeDockedMeta.dateStr) {
        selectedCalendarDate = String(opSnap.activeDockedMeta.dateStr);
      }
    }

    const livePrev = (st.aiLivePreviewContext && typeof st.aiLivePreviewContext === 'object') ? st.aiLivePreviewContext : null;
    if (livePrev) {
      if (livePrev.kind === 'student' && livePrev.studentId) {
        openStudentId = String(livePrev.studentId);
        if (livePrev.subTab) openStudentSubTab = String(livePrev.subTab);
      } else if (livePrev.kind === 'course' && livePrev.courseId) {
        activeCourseId = String(livePrev.courseId);
        if (livePrev.lessonId) activeLessonId = String(livePrev.lessonId);
      } else if (livePrev.kind === 'calendar' && livePrev.dateStr) {
        selectedCalendarDate = String(livePrev.dateStr);
      }
    }

    if (pinned) {
      if (pinned.kind === 'student' && pinned.studentId) {
        openStudentId = String(pinned.studentId);
        if (pinned.subTab) openStudentSubTab = String(pinned.subTab);
      } else if (pinned.kind === 'course' && pinned.courseId) {
        activeCourseId = String(pinned.courseId);
        if (pinned.lessonId) activeLessonId = String(pinned.lessonId);
      } else if (pinned.kind === 'calendar' && pinned.dateStr) {
        selectedCalendarDate = String(pinned.dateStr);
      }
    }

    return {
      activeTab: String(st.activeTab || 'ai'),
      pinnedFocusKind: pinned ? String(pinned.kind || '') : '',
      openStudentId,
      openStudentSubTab,
      activeCourseId,
      activeLessonId,
      selectedCalendarDate
    };
  }

  function studentUsesParsha(s) {
    if (!s) return false;
    const parshaStr = String(s.parsha || s.parshaOrDate || s.parsha_or_date || '').trim();
    const completedParshiotCount = Object.keys(s.completedParshiot || s.completed_parshiot || {}).filter(k =>
      Boolean((s.completedParshiot && s.completedParshiot[k]) || (s.completed_parshiot && s.completed_parshiot[k]))
    ).length;
    if (completedParshiotCount > 0) return true;
    if (/\b(parsha|parashah|bereishit|noach|lech|vayera|chayei|toldot|vayetzei|vayishlach|vayeshev|miketz|vayigash|vayechi|shemot|vaera|bo|beshalach|yitro|mishpatim|terumah|tetzaveh|ki tisa|vayakhel|pekudei|vayikra|tzav|shemini|tazria|metzora|acharei|kedoshim|emor|behar|bechukotai|bamidbar|naso|behaalotecha|shelach|korach|chukat|balak|pinchas|matot|masei|devarim|vaetchanan|eikev|reeh|shoftim|ki teitzei|ki tavo|nitzavim|vayeilech|haazinu|bar mitzvah|chumash|haftorah|haftarah|trop)\b/i.test(parshaStr)) {
      return true;
    }
    if (/(פרשה|פרשת|חומש|הפטרה|בר מצווה|טעמי)/.test(parshaStr)) {
      return true;
    }
    return false;
  }

  function getLeanAgentContextIndex() {
    const st = getAppState();
    const activeSchool = typeof root.getActiveSchool === 'function'
      ? root.getActiveSchool()
      : { id: 'school_main_academy', name: 'TutorPilot Workspace' };
    const uiContext = getActiveUiContextForAgent();

    const students = (Array.isArray(st.students) ? st.students : [])
      .filter(s => s && !s.archived)
      .map(s => {
        const hwList = typeof root.getStudentHomeworkList === 'function' ? root.getStudentHomeworkList(s) : [];
        const goals = (s.skills && Array.isArray(s.skills.customGoals)) ? s.skills.customGoals : [];
        return {
          id: String(s.id || ''),
          name: String(s.name || ''),
          ...(s.nameHe ? { nameHe: String(s.nameHe) } : {}),
          status: String(s.status || 'active'),
          subject: scrubPiiText(s.subject || s.parshaOrDate || ''),
          enrolledCourseIds: Array.isArray(s.enrolledCourseIds) ? s.enrolledCourseIds.slice(0, 20) : [],
          hasParsha: studentUsesParsha(s),
          activeHomeworkCount: hwList.length,
          customGoalCount: goals.length
        };
      });

    const courses = (Array.isArray(st.customCourses) ? st.customCourses : [])
      .filter(c => c && !c.archived)
      .map(c => {
        const activeLessons = (Array.isArray(c.lessons) ? c.lessons : []).filter(l => l && !l.archived);
        let hasBooklet = false;
        if (typeof root.getLessonBookletPageStats === 'function') {
          hasBooklet = activeLessons.some(l => root.getLessonBookletPageStats(null, c, l).totalPages > 0);
        }
        return {
          id: String(c.id || ''),
          title_en: String(c.title_en || c.title || ''),
          title_he: String(c.title_he || ''),
          category: String(c.category || ''),
          lessonCount: activeLessons.length,
          hasBooklet
        };
      });

    return sanitizeAiSafePayload({
      activeTutorLang: st.lang || 'en',
      activeSchoolId: activeSchool.id,
      activeSchoolName: activeSchool.name,
      uiContext,
      totalActiveStudents: students.length,
      students,
      totalActiveCourses: courses.length,
      courses
    });
  }

  // =========================================================================
  // STRICT STUDENT & COURSE RESOLUTION HELPERS
  // =========================================================================
  function resolveStudentStrict(nameOrId, options) {
    const opts = options || {};
    const st = getAppState();
    const raw = String(nameOrId || '').trim();
    const list = (Array.isArray(st.students) ? st.students : []).filter(s => s && (opts.includeArchived || !s.archived));
    if (!raw) {
      return { student: null, ambiguous: false, candidates: list.slice(0, 8).map(s => ({ id: s.id, name: s.name, subject: scrubPiiText(s.subject || '') })) };
    }
    const lower = raw.toLowerCase().replace(/^(a|an|the)\s+/i, '').trim();

    const exactId = list.find(s => String(s.id || '').toLowerCase() === lower);
    if (exactId) return { student: exactId, ambiguous: false, candidates: [] };

    const exactNameMatches = list.filter(s => {
      const nEn = String(s.name || '').toLowerCase().trim();
      const nHe = String(s.nameHe || '').toLowerCase().trim();
      return nEn === lower || (nHe && nHe === lower);
    });
    if (exactNameMatches.length === 1) {
      return { student: exactNameMatches[0], ambiguous: false, candidates: [] };
    }
    if (exactNameMatches.length > 1) {
      return {
        student: null,
        ambiguous: true,
        candidates: exactNameMatches.map(s => ({ id: s.id, name: s.name, subject: scrubPiiText(s.subject || '') }))
      };
    }

    const partialMatches = list.filter(s => {
      const nEn = String(s.name || '').toLowerCase().trim();
      const nHe = String(s.nameHe || '').toLowerCase().trim();
      return (lower.length >= 2 && nEn.includes(lower)) ||
             (nHe && lower.length >= 2 && nHe.includes(lower)) ||
             (nEn.length >= 3 && lower.includes(nEn));
    });

    if (partialMatches.length === 1) {
      return { student: partialMatches[0], ambiguous: false, candidates: [] };
    }
    if (partialMatches.length > 1) {
      return {
        student: null,
        ambiguous: true,
        candidates: partialMatches.map(s => ({ id: s.id, name: s.name, subject: scrubPiiText(s.subject || '') }))
      };
    }
    return {
      student: null,
      ambiguous: false,
      candidates: list.slice(0, 6).map(s => ({ id: s.id, name: s.name, subject: scrubPiiText(s.subject || '') }))
    };
  }

  function resolveCourseFlexible(courseIdOrName) {
    const st = getAppState();
    const list = (Array.isArray(st.customCourses) ? st.customCourses : []).filter(c => c && !c.archived);
    const q = String(courseIdOrName || '').trim().toLowerCase();
    if (!q) {
      const active = st.activeCourseId ? list.find(c => String(c.id) === String(st.activeCourseId)) : null;
      return { course: active || null, candidates: list.map(c => ({ id: c.id, title_en: c.title_en || c.title || '', title_he: c.title_he || '' })) };
    }
    const exact = list.find(c =>
      String(c.id || '').toLowerCase() === q ||
      String(c.title_en || '').toLowerCase().trim() === q ||
      String(c.title_he || '').toLowerCase().trim() === q ||
      String(c.title || '').toLowerCase().trim() === q
    );
    if (exact) return { course: exact, candidates: [] };

    const partials = list.filter(c =>
      [c.title_en, c.title_he, c.title].filter(Boolean).some(t => String(t).toLowerCase().includes(q))
    );
    if (partials.length === 1) return { course: partials[0], candidates: [] };
    return {
      course: null,
      ambiguous: partials.length > 1,
      candidates: (partials.length > 0 ? partials : list).slice(0, 8).map(c => ({
        id: c.id,
        title_en: c.title_en || c.title || '',
        title_he: c.title_he || ''
      }))
    };
  }

  // =========================================================================
  // FULL SESSION & LEDGER HYDRATION FOR 100% UN-TRUNCATED ANALYTICS
  // =========================================================================
  async function syncFullHistoryFromCloudIfAvailable(turnCtx) {
    if (turnCtx && turnCtx._fullHistoryFetched) return turnCtx._fullHistoryPayload || null;
    if (!isLiveCloudAuthenticated()) return null;
    try {
      const res = await root.apiFetch('/api/sessions?full=1&includeLedger=1');
      if (res && res.ok && Array.isArray(res.sessions)) {
        const st = getAppState();
        const byStuSess = new Map();
        res.sessions.forEach(cs => {
          if (!cs || !cs.student_id) return;
          if (!byStuSess.has(cs.student_id)) byStuSess.set(cs.student_id, []);
          byStuSess.get(cs.student_id).push(cs);
        });
        const byStuPay = new Map();
        if (Array.isArray(res.payments)) {
          res.payments.forEach(lp => {
            if (!lp || !lp.student_id) return;
            if (!byStuPay.has(lp.student_id)) byStuPay.set(lp.student_id, []);
            byStuPay.get(lp.student_id).push(lp);
          });
        }
        (Array.isArray(st.students) ? st.students : []).forEach(stu => {
          if (!stu || !stu.id) return;
          if (byStuSess.has(stu.id)) {
            stu.sessionInstances = byStuSess.get(stu.id);
          }
          if (byStuPay.has(stu.id)) {
            stu.recentPayments = byStuPay.get(stu.id);
          }
          stu._localLedgerDirty = true;
          if (typeof root.getStudentLedgerSnapshot === 'function') {
            stu.ledger = root.getStudentLedgerSnapshot(stu);
          }
        });
        if (turnCtx) {
          turnCtx._fullHistoryFetched = true;
          turnCtx._fullHistoryPayload = res;
        }
        return res;
      }
    } catch (_) {}
    if (turnCtx) turnCtx._fullHistoryFetched = true;
    return null;
  }

  function collectUnifiedStudentSessions(student, rangeOpts) {
    const opts = rangeOpts || {};
    const timeKeyFn = typeof root.normalizeSessionTimeKey === 'function'
      ? root.normalizeSessionTimeKey
      : (t => String(t || '').trim().toLowerCase());
    const fmtTimeFn = typeof root.formatCanonicalStartTime === 'function'
      ? root.formatCanonicalStartTime
      : (t => String(t || '').trim());

    const ledger = typeof root.getStudentLedgerSnapshot === 'function'
      ? root.getStudentLedgerSnapshot(student)
      : (student.ledger || {});
    const payMap = (ledger && ledger.sessionPaymentMap) || {};

    const results = [];
    const seenIds = new Set();
    const seenDateSeries = new Set();
    const seenDateTimes = new Set();

    const rawInstances = Array.isArray(student.sessionInstances) ? student.sessionInstances : [];
    rawInstances.forEach(inst => {
      if (!inst) return;
      const sid = String(inst.id || '').trim();
      const dateStr = String(inst.session_date || inst.sessionDate || '').trim();
      if (!dateStr) return;
      const startTime = fmtTimeFn(inst.start_time || inst.startTime || '') || String(inst.start_time || inst.startTime || '').trim();
      const tKey = timeKeyFn(startTime);
      const seriesId = String(inst.series_schedule_id || inst.schedule_slot_id || inst.scheduleSlotId || '').trim();
      const outcome = normalizeOutcomeValue(inst.status) || 'scheduled';

      if (sid) seenIds.add(sid);
      if (seriesId) seenDateSeries.add(`${dateStr}|${seriesId}`);
      if (tKey) seenDateTimes.add(`${dateStr}|${tKey}`);

      const fifoEntry = (sid && payMap[sid])
        || (seriesId && payMap[`${dateStr}|${seriesId}`])
        || (tKey && payMap[`${dateStr}|time:${startTime.toLowerCase()}`])
        || null;

      const chargeCents = fifoEntry
        ? Number(fifoEntry.effectiveChargeCents || 0)
        : Math.max(0, Math.round(Number(inst.charge_cents ?? inst.chargeCents ?? 0) || 0));
      const paymentStatus = fifoEntry
        ? fifoEntry.paymentStatus
        : (outcome === 'scheduled' ? 'scheduled' : (chargeCents === 0 ? 'no_charge' : 'unpaid'));

      results.push({
        sessionId: sid || `inst_${student.id}_${dateStr}_${tKey || results.length}`,
        seriesScheduleId: seriesId,
        studentId: student.id,
        studentName: student.name,
        date: dateStr,
        timeSlot: startTime || '',
        outcome,
        countsAsTaught: outcome === 'completed' ? 1 : 0,
        chargeCents,
        paidCents: fifoEntry ? Number(fifoEntry.paidCents || 0) : 0,
        unpaidCents: fifoEntry ? Number(fifoEntry.unpaidCents || 0) : (paymentStatus === 'unpaid' ? chargeCents : 0),
        paymentStatus,
        waived: Boolean(fifoEntry && fifoEntry.waived),
        isSavedLesson: VALID_SAVED_OUTCOMES.has(outcome),
        topic: scrubPiiText(inst.topic || inst.recap_summary || '')
      });
    });

    // Include one-off schedule slots not yet materialized in sessionInstances
    const sched = Array.isArray(student.schedule) ? student.schedule : [];
    sched.forEach(slot => {
      if (!slot) return;
      if (!slot.repeatWeekly) {
        const dateStr = String(slot.dateStr || slot.date || '').trim();
        if (!dateStr) return;
        const slotId = String(slot.id || '').trim();
        const startTime = fmtTimeFn(slot.time || slot.timeSlot || '') || String(slot.time || slot.timeSlot || '').trim();
        const tKey = timeKeyFn(startTime);
        if (slotId && seenIds.has(slotId)) return;
        if (slotId && seenDateSeries.has(`${dateStr}|${slotId}`)) return;
        if (tKey && seenDateTimes.has(`${dateStr}|${tKey}`)) return;

        const outcome = normalizeOutcomeValue(slot.status || (slot.dateStatuses && slot.dateStatuses[dateStr]) || 'scheduled') || 'scheduled';
        const rateCents = Number(ledger.lessonRateCents || student.lessonRateCents || 0) || 0;
        const chargeCents = outcome === 'completed' ? rateCents : 0;

        if (slotId) {
          seenIds.add(slotId);
          seenDateSeries.add(`${dateStr}|${slotId}`);
        }
        if (tKey) seenDateTimes.add(`${dateStr}|${tKey}`);

        results.push({
          sessionId: slotId || `sched_${student.id}_${dateStr}_${tKey || results.length}`,
          seriesScheduleId: slotId,
          studentId: student.id,
          studentName: student.name,
          date: dateStr,
          timeSlot: startTime || '',
          outcome,
          countsAsTaught: outcome === 'completed' ? 1 : 0,
          chargeCents,
          paidCents: 0,
          unpaidCents: chargeCents,
          paymentStatus: outcome === 'scheduled' ? 'scheduled' : (chargeCents > 0 ? 'unpaid' : 'no_charge'),
          waived: false,
          isSavedLesson: VALID_SAVED_OUTCOMES.has(outcome),
          topic: scrubPiiText(slot.topic || slot.subject || '')
        });
      } else {
        // Recurring weekly slot: include explicitly recorded dateStatuses AND project across requested calendar range
        const slotId = String(slot.id || '').trim();
        const startTime = fmtTimeFn(slot.time || slot.timeSlot || '') || String(slot.time || slot.timeSlot || '').trim();
        const tKey = timeKeyFn(startTime);
        const statusesObj = (slot.dateStatuses && typeof slot.dateStatuses === 'object') ? slot.dateStatuses : {};
        Object.keys(statusesObj).forEach(dateStr => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
          if (slotId && seenDateSeries.has(`${dateStr}|${slotId}`)) return;
          if (tKey && seenDateTimes.has(`${dateStr}|${tKey}`)) return;
          const outcome = normalizeOutcomeValue(statusesObj[dateStr]) || 'scheduled';
          seenDateSeries.add(`${dateStr}|${slotId}`);
          if (tKey) seenDateTimes.add(`${dateStr}|${tKey}`);
          results.push({
            sessionId: slotId || `rec_${student.id}_${dateStr}`,
            seriesScheduleId: slotId,
            studentId: student.id,
            studentName: student.name,
            date: dateStr,
            timeSlot: startTime || '',
            outcome,
            countsAsTaught: outcome === 'completed' ? 1 : 0,
            chargeCents: outcome === 'completed' ? (Number(ledger.lessonRateCents || 0) || 0) : 0,
            paidCents: 0,
            unpaidCents: 0,
            paymentStatus: outcome === 'scheduled' ? 'scheduled' : 'unpaid',
            waived: false,
            isSavedLesson: VALID_SAVED_OUTCOMES.has(outcome),
            isRecurringSeries: true,
            topic: scrubPiiText(slot.topic || slot.subject || '')
          });
        });

        if (opts.projectRecurringFrom && opts.projectRecurringTo && /^\d{4}-\d{2}-\d{2}$/.test(opts.projectRecurringFrom) && /^\d{4}-\d{2}-\d{2}$/.test(opts.projectRecurringTo)) {
          const cur = new Date(`${opts.projectRecurringFrom}T12:00:00`);
          const end = new Date(`${opts.projectRecurringTo}T12:00:00`);
          const targetDow = Number(slot.dayOfWeek);
          let guard = 0;
          while (cur <= end && guard < 120) {
            guard++;
            if (cur.getDay() === targetDow) {
              const ymd = root.TP_AGENT_RULEBOOK
                ? root.TP_AGENT_RULEBOOK.formatLocalYMD(cur)
                : cur.toISOString().slice(0, 10);
              const dupSeries = slotId && seenDateSeries.has(`${ymd}|${slotId}`);
              const dupTime = tKey && seenDateTimes.has(`${ymd}|${tKey}`);
              if (!dupSeries && !dupTime) {
                results.push({
                  sessionId: slotId || `proj_${student.id}_${ymd}`,
                  seriesScheduleId: slotId,
                  studentId: student.id,
                  studentName: student.name,
                  date: ymd,
                  timeSlot: startTime || '',
                  outcome: 'scheduled',
                  countsAsTaught: 0,
                  chargeCents: 0,
                  paidCents: 0,
                  unpaidCents: 0,
                  paymentStatus: 'scheduled',
                  waived: false,
                  isSavedLesson: false,
                  isRecurringProjection: true,
                  topic: scrubPiiText(slot.topic || slot.subject || '')
                });
              }
            }
            cur.setDate(cur.getDate() + 1);
          }
        }
      }
    });

    results.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const ka = timeKeyFn(a.timeSlot);
      const kb = timeKeyFn(b.timeSlot);
      if (ka !== kb) return ka.localeCompare(kb);
      return String(a.sessionId).localeCompare(String(b.sessionId));
    });

    return { sessions: results, ledger };
  }

  // =========================================================================
  // 5 DETERMINISTIC ON-DEMAND READ TOOLS
  // =========================================================================
  async function execQueryLessonsAndBilling(args, turnCtx) {
    const a = args || {};
    await syncFullHistoryFromCloudIfAvailable(turnCtx);
    const st = getAppState();
    const allActiveStudents = (Array.isArray(st.students) ? st.students : []).filter(s => s && !s.archived);

    const rawInc = [
      ...(Array.isArray(a.studentIds) ? a.studentIds : []),
      ...(Array.isArray(a.studentNamesOrIds) ? a.studentNamesOrIds : []),
      ...(a.studentNameOrId ? [a.studentNameOrId] : [])
    ].map(x => String(x || '').trim()).filter(Boolean);

    const rawExc = [
      ...(Array.isArray(a.excludeStudentIds) ? a.excludeStudentIds : []),
      ...(Array.isArray(a.excludeStudentNamesOrIds) ? a.excludeStudentNamesOrIds : [])
    ].map(x => String(x || '').trim()).filter(Boolean);

    const includeSet = new Set();
    if (rawInc.length > 0) {
      rawInc.forEach(tok => {
        const ql = tok.toLowerCase();
        allActiveStudents.forEach(s => {
          if (
            String(s.id).toLowerCase() === ql ||
            String(s.name || '').toLowerCase() === ql ||
            String(s.name || '').toLowerCase().includes(ql) ||
            (s.nameHe && String(s.nameHe).includes(ql))
          ) {
            includeSet.add(s.id);
          }
        });
      });
    }

    const excludeSet = new Set();
    rawExc.forEach(tok => {
      const ql = tok.toLowerCase();
      allActiveStudents.forEach(s => {
        if (
          String(s.id).toLowerCase() === ql ||
          String(s.name || '').toLowerCase() === ql ||
          String(s.name || '').toLowerCase().includes(ql) ||
          (s.nameHe && String(s.nameHe).includes(ql))
        ) {
          excludeSet.add(s.id);
        }
      });
    });

    const fromDate = String(a.fromDate || '').trim();
    const toDate = String(a.toDate || '').trim();
    const fromInclusive = a.fromInclusive !== false;
    const toInclusive = a.toInclusive !== false;

    const outcomeFilter = Array.isArray(a.outcomes) && a.outcomes.length > 0
      ? new Set(a.outcomes.map(normalizeOutcomeValue).filter(Boolean))
      : null;
    const payStatusFilter = Array.isArray(a.paymentStatuses) && a.paymentStatuses.length > 0
      ? new Set(a.paymentStatuses.map(x => String(x || '').trim().toLowerCase()).filter(Boolean))
      : null;
    const onlyOwing = a.onlyStudentsOwingMoney === true;

    const countsByOutcome = { completed: 0, canceled: 0, late_canceled: 0, no_show: 0, scheduled: 0 };
    const countsByPaymentStatus = { paid: 0, unpaid: 0, partial: 0, no_charge: 0, scheduled: 0 };
    let windowBilledCents = 0;
    let windowPaidOnMatchingCents = 0;
    let windowUnpaidOnMatchingCents = 0;

    let portfolioBalanceOwedCents = 0;
    let portfolioCreditCents = 0;
    let portfolioTotalPaidCents = 0;
    let portfolioLessonsTaught = 0;
    let studentsOwingCount = 0;

    const matchingSessions = [];
    const studentLedgers = [];

    for (const stu of allActiveStudents) {
      if (rawInc.length > 0 && !includeSet.has(stu.id)) continue;
      if (excludeSet.has(stu.id)) continue;

      const { sessions, ledger } = collectUnifiedStudentSessions(stu);
      const balanceOwedCents = Math.max(0, Number(ledger.balanceOwedCents || 0));
      const creditCents = Math.max(0, Number(ledger.creditCents || 0));
      const totalPaidCents = Math.max(0, Number(ledger.totalPaidCents || 0));
      const totalBilledCents = Math.max(0, Number(ledger.totalBilledCents || 0));
      const lessonsTaught = Math.max(0, Number(ledger.lessonsTaught || 0));
      const currency = String(stu.lessonCurrency || (stu.ledger && stu.ledger.currency) || 'USD').toUpperCase();
      const rateCents = Math.max(0, Number(ledger.lessonRateCents || stu.lessonRateCents || 0));

      if (onlyOwing && balanceOwedCents <= 0) continue;

      portfolioBalanceOwedCents += balanceOwedCents;
      portfolioCreditCents += creditCents;
      portfolioTotalPaidCents += totalPaidCents;
      portfolioLessonsTaught += lessonsTaught;
      if (balanceOwedCents > 0) studentsOwingCount += 1;

      let stuMatchCount = 0;
      let stuWindowBilledCents = 0;
      let stuWindowTaughtCount = 0;

      for (const sess of sessions) {
        if (fromDate) {
          if (fromInclusive ? (sess.date < fromDate) : (sess.date <= fromDate)) continue;
        }
        if (toDate) {
          if (toInclusive ? (sess.date > toDate) : (sess.date >= toDate)) continue;
        }
        if (outcomeFilter && !outcomeFilter.has(sess.outcome)) continue;
        if (payStatusFilter && !payStatusFilter.has(String(sess.paymentStatus || '').toLowerCase())) continue;

        stuMatchCount += 1;
        stuWindowBilledCents += Number(sess.chargeCents || 0);
        if (sess.outcome === 'completed') stuWindowTaughtCount += 1;

        countsByOutcome[sess.outcome] = (countsByOutcome[sess.outcome] || 0) + 1;
        const pKey = String(sess.paymentStatus || 'scheduled').toLowerCase();
        countsByPaymentStatus[pKey] = (countsByPaymentStatus[pKey] || 0) + 1;
        windowBilledCents += Number(sess.chargeCents || 0);
        windowPaidOnMatchingCents += Number(sess.paidCents || 0);
        windowUnpaidOnMatchingCents += Number(sess.unpaidCents || 0);

        matchingSessions.push(sess);
      }

      studentLedgers.push({
        studentId: stu.id,
        studentName: stu.name,
        currency,
        lessonRateCents: rateCents,
        formattedRate: formatMoneySafe(rateCents, currency),
        lessonsTaught,
        paidLessonsCount: Number(ledger.paidLessonsCount || 0),
        unpaidLessonsCount: Number(ledger.unpaidLessonsCount || 0),
        partialLessonsCount: Number(ledger.partialLessonsCount || 0),
        noChargeSessionsCount: Number(ledger.noChargeSessionsCount || 0),
        totalBilledCents,
        totalPaidCents,
        balanceOwedCents,
        formattedBalanceOwed: formatMoneySafe(balanceOwedCents, currency),
        creditCents,
        formattedCredit: formatMoneySafe(creditCents, currency),
        matchingSessionsInQuery: stuMatchCount,
        matchingTaughtInQuery: stuWindowTaughtCount,
        matchingBilledCentsInQuery: stuWindowBilledCents
      });
    }

    const payload = sanitizeAiSafePayload({
      queryFilters: {
        fromDate: fromDate || null,
        toDate: toDate || null,
        fromInclusive,
        toInclusive,
        outcomes: outcomeFilter ? Array.from(outcomeFilter) : 'all',
        paymentStatuses: payStatusFilter ? Array.from(payStatusFilter) : 'all',
        onlyStudentsOwingMoney: onlyOwing
      },
      totalMatchingSessions: matchingSessions.length,
      countsByOutcome,
      countsByPaymentStatus,
      windowBilledCents,
      formattedWindowBilled: formatMoneySafe(windowBilledCents, 'USD'),
      windowPaidOnMatchingCents,
      windowUnpaidOnMatchingCents,
      overallPortfolioSummary: {
        evaluatedStudentsCount: studentLedgers.length,
        studentsOwingCount,
        totalLessonsTaught: portfolioLessonsTaught,
        totalConfirmedPaidCents: portfolioTotalPaidCents,
        formattedTotalConfirmedPaid: formatMoneySafe(portfolioTotalPaidCents, 'USD'),
        totalBalanceOwedCents: portfolioBalanceOwedCents,
        formattedTotalBalanceOwed: formatMoneySafe(portfolioBalanceOwedCents, 'USD'),
        totalCreditCents: portfolioCreditCents,
        formattedTotalCredit: formatMoneySafe(portfolioCreditCents, 'USD')
      },
      studentLedgers,
      sessions: matchingSessions.slice(0, 400)
    });

    const queryFocusTarget = (studentLedgers.length === 1 && (onlyOwing || (!fromDate && !toDate)))
      ? { view: 'student', studentId: studentLedgers[0].studentId, subTab: 'billing' }
      : { view: 'calendar', dateStr: fromDate || toDate || '', openDayView: Boolean(fromDate && fromDate === toDate) };

    return {
      ok: true,
      success: true,
      data: payload,
      focusTarget: queryFocusTarget
    };
  }

  async function execGetStudentDetail(args, turnCtx) {
    const a = args || {};
    const resolved = resolveStudentStrict(a.studentNameOrId);
    if (resolved.ambiguous) {
      return {
        ok: false,
        success: false,
        error: 'AMBIGUOUS_STUDENT',
        message: `Multiple students match "${a.studentNameOrId}". Ask the tutor which student they mean.`,
        candidates: resolved.candidates
      };
    }
    if (!resolved.student) {
      return {
        ok: false,
        success: false,
        error: 'STUDENT_NOT_FOUND',
        message: `No student found matching "${a.studentNameOrId}".`,
        candidates: resolved.candidates
      };
    }

    const s = resolved.student;
    if (isLiveCloudAuthenticated() && (!turnCtx || !turnCtx._fetchedDetailIds || !turnCtx._fetchedDetailIds.has(s.id))) {
      try {
        const res = await root.apiFetch('/api/students/' + encodeURIComponent(s.id));
        if (res && res.student) {
          if (res.student.ledger) s.ledger = res.student.ledger;
          if (Array.isArray(res.student.sessionInstances)) s.sessionInstances = res.student.sessionInstances;
          if (Array.isArray(res.student.recentPayments)) s.recentPayments = res.student.recentPayments;
        }
      } catch (_) {}
      if (turnCtx) {
        if (!turnCtx._fetchedDetailIds) turnCtx._fetchedDetailIds = new Set();
        turnCtx._fetchedDetailIds.add(s.id);
      }
    }

    const st = getAppState();
    const courses = (Array.isArray(st.customCourses) ? st.customCourses : []).filter(c => c && !c.archived);
    const ledger = typeof root.getStudentLedgerSnapshot === 'function'
      ? root.getStudentLedgerSnapshot(s)
      : (s.ledger || {});
    const currency = String(s.lessonCurrency || (s.ledger && s.ledger.currency) || 'USD').toUpperCase();
    const hwList = typeof root.getStudentHomeworkList === 'function' ? root.getStudentHomeworkList(s) : [];

    const homeworkItems = hwList.map(it => {
      const prog = typeof root.getHomeworkProgressStats === 'function'
        ? root.getHomeworkProgressStats(it)
        : { loggedCount: 0, timesTarget: it.timesTarget || 1, minDurationMinutes: it.minDurationMinutes || 0, doneToday: false };
      const lp = typeof root.getHomeworkLastPracticeInfo === 'function'
        ? root.getHomeworkLastPracticeInfo(it)
        : {};
      const atts = (typeof root.getHomeworkAttachments === 'function' ? root.getHomeworkAttachments(it) : (it.attachments || [])).map(att => ({
        id: String(att.id || ''),
        kind: String(att.kind || ''),
        label: String(att.label || att.pageLabel || ''),
        courseId: String(att.courseId || ''),
        lessonId: String(att.lessonId || ''),
        pageNum: att.pageNum || null,
        pdfMode: att.pdfMode || '',
        selectedPages: Array.isArray(att.selectedPages) ? att.selectedPages : [],
        hasPdf: Boolean(att.pdfUrl),
        hasAudio: Boolean(att.audioUrl),
        hasImage: Boolean(att.imageUrl),
        externalUrl: att.externalUrl && !String(att.externalUrl).startsWith('data:') ? String(att.externalUrl) : '',
        goalId: String(att.goalId || '')
      }));
      return {
        homeworkId: String(it.id || '__primary__'),
        task: String(it.task || ''),
        assignedDate: String(it.assignedDate || ''),
        sourceType: String(it.sourceType || 'custom'),
        timesTarget: prog.timesTarget,
        loggedCount: prog.loggedCount,
        minDurationMinutes: prog.minDurationMinutes,
        doneToday: Boolean(prog.doneToday),
        completed: Boolean(it.completed),
        pdfMode: it.pdfMode || '',
        selectedPages: Array.isArray(it.selectedPages) ? it.selectedPages : [],
        lastPracticeDate: lp.lastPracticeDate || '',
        lastConfidence: lp.lastConfidence || '',
        studentAudioCount: lp.studentAudioCount || 0,
        hasHelpRequest: Boolean(it.helpRequest && !it.helpRequest.resolved),
        helpNote: (it.helpRequest && !it.helpRequest.resolved) ? scrubPiiText(it.helpRequest.note || '') : '',
        formatting: it.formatting || null,
        checklist: Array.isArray(it.checklist) ? it.checklist : [],
        confidenceCheckIn: Boolean(it.confidenceCheckIn),
        studentConfidence: String(it.studentConfidence || ''),
        requestAudioSubmission: Boolean(it.requestAudioSubmission),
        linkCards: Array.isArray(it.linkCards) ? it.linkCards : [],
        attachments: atts
      };
    });

    const customGoals = ((s.skills && Array.isArray(s.skills.customGoals)) ? s.skills.customGoals : []).map(g => ({
      id: String(g.id || ''),
      title: String(g.title || ''),
      completed: Boolean(g.completed),
      style: g.style || null,
      blocks: (Array.isArray(g.blocks) ? g.blocks : []).map(b => ({
        id: String(b.id || ''),
        type: String(b.type || 'text'),
        title: String(b.title || ''),
        teacherOnly: Boolean(b.teacherOnly || (b.style && b.style.teacherOnly))
      })),
      recordings: (Array.isArray(g.recordings) ? g.recordings : []).map((r, idx) => ({
        index: idx,
        title: String((r && r.title) || `Recording ${idx + 1}`),
        hasAudio: Boolean(r && (r.url || r.audioUrl))
      })),
      pdfs: (Array.isArray(g.pdfs) ? g.pdfs : []).map((p, idx) => ({
        index: idx,
        title: String((p && p.title) || `PDF ${idx + 1}`),
        pageNum: Number((p && p.pageNum) || 1),
        pdfMode: (p && p.pdfMode) || 'all',
        selectedPages: Array.isArray(p && p.selectedPages) ? p.selectedPages : [],
        hasPdf: Boolean(p && (p.url || p.pdfUrl))
      })),
      imagesCount: (Array.isArray(g.images) ? g.images : []).length
    }));

    const enrolledIds = Array.isArray(s.enrolledCourseIds) ? s.enrolledCourseIds : [];
    const courseProgress = [];
    courses.forEach(c => {
      const activeLessons = (Array.isArray(c.lessons) ? c.lessons : []).filter(l => l && !l.archived);
      const completedLessons = [];
      const remainingLessons = [];
      const bookletLessons = [];
      let touched = enrolledIds.includes(c.id);

      activeLessons.forEach((l, idx) => {
        const key = `${c.id}_${l.id}`;
        const isDone = Boolean(s.completedTopics && (s.completedTopics[key] || s.completedTopics[l.id]));
        const title = l.title_en || l.title_he || l.title || `Lesson ${l.lesson_num || (idx + 1)}`;
        if (isDone) {
          completedLessons.push({ id: l.id, title });
          touched = true;
        } else {
          remainingLessons.push({ id: l.id, title });
        }
        if (typeof root.getLessonBookletPageStats === 'function') {
          const pgStats = root.getLessonBookletPageStats(s, c, l);
          if (pgStats.totalPages > 0) {
            if (pgStats.completedPages > 0) touched = true;
            bookletLessons.push({
              lessonId: l.id,
              lessonTitle: title,
              completedPages: pgStats.completedPages,
              totalPages: pgStats.totalPages,
              completedPageNums: pgStats.pages.filter(pg => pg.done).map(pg => pg.pageNum),
              unfinishedPages: pgStats.pages.filter(pg => !pg.done).map(pg => ({ pageNum: pg.pageNum, title: pg.title || '' }))
            });
          }
        }
      });

      if (touched || courses.length <= 3) {
        courseProgress.push({
          courseId: c.id,
          courseTitle: c.title_en || c.title_he || c.title || c.id,
          enrolled: enrolledIds.includes(c.id),
          completedCount: completedLessons.length,
          totalLessons: activeLessons.length,
          completedLessons,
          remainingLessons,
          bookletLessons
        });
      }
    });

    const recentPayments = (Array.isArray(s.recentPayments) ? s.recentPayments : []).slice(0, 25).map(p => ({
      paymentId: String(p.id || ''),
      amountCents: Math.round(Number(p.amount_cents ?? p.amountCents ?? 0) || 0),
      formattedAmount: formatMoneySafe(p.amount_cents ?? p.amountCents ?? 0, p.currency || currency),
      method: String(p.method || 'other'),
      paidAt: String(p.paid_at || p.paidAt || p.created_at || ''),
      note: scrubPiiText(p.reference_note || p.note || '')
    }));

    const { sessions: studentSessions } = collectUnifiedStudentSessions(s);
    const pacing = typeof root.computeStudentPacingSummary === 'function' ? root.computeStudentPacingSummary(s) : {};
    const rateCents = Math.max(0, Number(ledger.lessonRateCents || s.lessonRateCents || 0));

    const detail = sanitizeAiSafePayload({
      id: s.id,
      name: s.name,
      nameHe: s.nameHe || '',
      status: s.status || 'active',
      learnerType: s.learnerType || 'child',
      subject: scrubPiiText(s.subject || s.parsha || ''),
      gradeLevel: s.gradeLevel || '',
      targetEndDate: s.targetEndDate || s.gradeOrDate || s.barMitzvahDate || '',
      startDate: s.startDate || '',
      lessonsCadenceCount: Number(s.lessonsCadenceCount || 0),
      lessonsCadenceUnit: s.lessonsCadenceUnit || 'week',
      enrolledClassesTarget: Number(s.enrolledClassesTarget || 0),
      pacing,
      continuity: {
        lastTaught: scrubPiiText((s.skills && s.skills.lastTaught) || ''),
        lastTaughtAt: (s.skills && s.skills.lastTaughtAt) || '',
        nextToTeach: scrubPiiText((s.skills && s.skills.nextToTeach) || '')
      },
      privateTeacherNotes: scrubPiiText(s.notes || ''),
      privateTeacherNotesFormatting: s.notesFormatting || null,
      sharedNotes: (Array.isArray(s.sharedNotes) ? s.sharedNotes : []).map(n => ({
        id: String(n.id || ''),
        dateLabel: String(n.dateLabel || n.dateStr || ''),
        pinned: Boolean(n.pinned),
        formatting: n.formatting || null,
        linksCount: Array.isArray(n.links) ? n.links.length : 0,
        attachmentsCount: Array.isArray(n.attachments) ? n.attachments.length : 0,
        text: scrubPiiText(n.text || '')
      })),
      homeworkItems,
      customGoals,
      courseProgress,
      billing: {
        currency,
        lessonRateCents: rateCents,
        formattedRate: formatMoneySafe(rateCents, currency),
        customBillingPolicy: s.customBillingPolicy || {},
        lessonsTaught: Number(ledger.lessonsTaught || 0),
        paidLessonsCount: Number(ledger.paidLessonsCount || 0),
        unpaidLessonsCount: Number(ledger.unpaidLessonsCount || 0),
        partialLessonsCount: Number(ledger.partialLessonsCount || 0),
        noChargeSessionsCount: Number(ledger.noChargeSessionsCount || 0),
        totalBilledCents: Number(ledger.totalBilledCents || 0),
        totalPaidCents: Number(ledger.totalPaidCents || 0),
        balanceOwedCents: Number(ledger.balanceOwedCents || 0),
        formattedBalanceOwed: formatMoneySafe(ledger.balanceOwedCents || 0, currency),
        creditCents: Number(ledger.creditCents || 0),
        formattedCredit: formatMoneySafe(ledger.creditCents || 0, currency),
        recentPayments
      },
      recentAndUpcomingSessions: studentSessions.slice(-40)
    });

    return {
      ok: true,
      success: true,
      data: detail,
      focusTarget: { view: 'student', studentId: s.id }
    };
  }

  function execGetCourseStructure(args) {
    const a = args || {};
    const resolved = resolveCourseFlexible(a.courseIdOrName);
    if (!resolved.course) {
      return {
        ok: false,
        success: false,
        error: resolved.ambiguous ? 'AMBIGUOUS_COURSE' : 'COURSE_NOT_FOUND',
        message: resolved.ambiguous
          ? `Multiple courses match "${a.courseIdOrName}". Ask the tutor which course they mean.`
          : `Course "${a.courseIdOrName || ''}" was not found.`,
        candidates: resolved.candidates
      };
    }

    const c = resolved.course;
    const bpSections = (c.blueprint && Array.isArray(c.blueprint.sections)) ? c.blueprint.sections : [];
    const activeLessons = (Array.isArray(c.lessons) ? c.lessons : []).filter(l => l && !l.archived);

    const lessons = activeLessons.map((l, idx) => {
      const lNum = l.lesson_num || (idx + 1);
      const bookletStats = typeof root.getLessonBookletPageStats === 'function'
        ? root.getLessonBookletPageStats(null, c, l)
        : { totalPages: 0, pages: [] };

      const sectionSummaries = [];
      const secsObj = (l.sections && typeof l.sections === 'object') ? l.sections : {};
      Object.keys(secsObj).forEach(secId => {
        const bpMeta = bpSections.find(b => b && b.id === secId) || {};
        const secType = String(bpMeta.type || (secsObj[secId] && secsObj[secId].type) || 'text');
        const parsed = typeof root.parseStructuredSectionData === 'function'
          ? root.parseStructuredSectionData(secsObj[secId], secType)
          : {};
        sectionSummaries.push({
          sectionId: secId,
          name: String(bpMeta.name || secId),
          type: secType,
          teacherOnly: Boolean(bpMeta.teacher_only || (parsed && parsed.teacherOnly) || secType === 'teacher_cue'),
          style: bpMeta._style || (parsed && parsed._style) || null,
          hasPdf: Boolean(parsed && parsed.pdfUrl),
          hasAudio: Boolean((parsed && (parsed.audioUrl || parsed.url)) || (parsed && Array.isArray(parsed.items) && parsed.items.length > 0)),
          pageCount: (parsed && Array.isArray(parsed.pages)) ? parsed.pages.length : 0
        });
      });

      return {
        id: String(l.id || ''),
        lesson_num: lNum,
        title_en: String(l.title_en || l.title || ''),
        title_he: String(l.title_he || ''),
        hook_en: scrubPiiText(l.hook_en || ''),
        hook_he: scrubPiiText(l.hook_he || ''),
        anchorsCount: Array.isArray(l.anchors_en) ? l.anchors_en.length : 0,
        recordingsCount: Array.isArray(l.recordings) ? l.recordings.length : 0,
        sections: sectionSummaries,
        toolboxBlocks: (Array.isArray(l.toolboxBlocks) ? l.toolboxBlocks : []).map(b => ({
          id: String(b.id || ''),
          type: String(b.type || 'text'),
          title: String(b.title || ''),
          teacherOnly: Boolean(b.teacherOnly || (b.style && b.style.teacherOnly)),
          style: b.style || null
        })),
        bookletTotalPages: bookletStats.totalPages,
        bookletPages: bookletStats.pages.map(pg => ({
          pageNum: Number(pg.pageNum),
          title: String(pg.title || `Page ${pg.pageNum}`),
          secId: String(pg.secId || '')
        }))
      };
    });

    return {
      ok: true,
      success: true,
      data: sanitizeAiSafePayload({
        id: c.id,
        title_en: c.title_en || c.title || '',
        title_he: c.title_he || '',
        category: c.category || '',
        target_level: c.target_level || '',
        description_en: c.description_en || '',
        description_he: c.description_he || '',
        blueprintSections: bpSections.map(s => ({ id: s.id, name: s.name, type: s.type })),
        totalLessons: lessons.length,
        lessons
      }),
      focusTarget: { view: 'course', courseId: c.id }
    };
  }

  async function execGetCalendarRange(args, turnCtx) {
    const a = args || {};
    await syncFullHistoryFromCloudIfAvailable(turnCtx);
    const st = getAppState();
    const cal = root.TP_AGENT_RULEBOOK ? root.TP_AGENT_RULEBOOK.buildLocalReferenceCalendar() : { todayYmd: new Date().toISOString().slice(0, 10) };
    const fromDate = String(a.fromDate || cal.todayYmd).trim();
    const toDate = String(a.toDate || fromDate).trim();
    const includeProjections = a.includeRecurringProjections !== false;

    let targetStudents = (Array.isArray(st.students) ? st.students : []).filter(s => s && !s.archived);
    if (a.studentNameOrId) {
      const res = resolveStudentStrict(a.studentNameOrId);
      if (res.ambiguous) {
        return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: res.candidates };
      }
      if (!res.student) {
        return { ok: false, success: false, error: 'STUDENT_NOT_FOUND', candidates: res.candidates };
      }
      targetStudents = [res.student];
    }

    const slots = [];
    for (const stu of targetStudents) {
      const { sessions } = collectUnifiedStudentSessions(stu, includeProjections ? {
        projectRecurringFrom: fromDate,
        projectRecurringTo: toDate
      } : {});
      sessions.forEach(sess => {
        if (fromDate && sess.date < fromDate) return;
        if (toDate && sess.date > toDate) return;
        slots.push(sess);
      });
    }

    const timeKeyFn = typeof root.normalizeSessionTimeKey === 'function'
      ? root.normalizeSessionTimeKey
      : (t => String(t || '').trim().toLowerCase());
    slots.sort((x, y) => {
      if (x.date !== y.date) return x.date.localeCompare(y.date);
      const tx = timeKeyFn(x.timeSlot);
      const ty = timeKeyFn(y.timeSlot);
      if (tx !== ty) return tx.localeCompare(ty);
      return String(x.studentName || '').localeCompare(String(y.studentName || ''));
    });

    return {
      ok: true,
      success: true,
      data: sanitizeAiSafePayload({
        fromDate,
        toDate,
        totalSlots: slots.length,
        slots
      }),
      focusTarget: { view: 'calendar', dateStr: fromDate }
    };
  }

  function execGetTutorSettingsSummary() {
    const st = getAppState();
    const policy = typeof root.getEffectiveTutorBillingPolicy === 'function'
      ? root.getEffectiveTutorBillingPolicy()
      : (st.billingPolicy || { defaultRateCents: 0, currency: 'USD', defaultDurationMins: 60, cancelRule: { mode: 'free', value: 0 }, lateCancelRule: { mode: 'free', value: 0 }, noShowRule: { mode: 'free', value: 0 } });
    const currency = String(policy.currency || 'USD').toUpperCase();
    return {
      ok: true,
      success: true,
      data: sanitizeAiSafePayload({
        activeLanguage: st.lang || 'en',
        currency,
        defaultRateCents: Number(policy.defaultRateCents || 0),
        formattedDefaultRate: formatMoneySafe(policy.defaultRateCents || 0, currency),
        defaultDurationMinutes: Number(policy.defaultDurationMins || 60),
        cancellationPolicy: {
          regularCancel: policy.cancelRule || { mode: 'free', value: 0 },
          lateCancel: policy.lateCancelRule || { mode: 'free', value: 0 },
          noShow: policy.noShowRule || { mode: 'free', value: 0 }
        },
        personalRulesEnabledCount: getCachedPersonalRules().filter(r => r && r.enabled !== false).length
      })
    };
  }

  // =========================================================================
  // NEW & UPGRADED WRITE TOOLS (AWAITED & GUARDRAILED)
  // =========================================================================
  async function execRecordStudentPayment(args) {
    const a = args || {};
    const isHe = isHebrewUi();
    const resolved = resolveStudentStrict(a.studentNameOrId);
    if (resolved.ambiguous) {
      return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: resolved.candidates };
    }
    if (!resolved.student) {
      return { ok: false, success: false, error: 'STUDENT_NOT_FOUND', errorText: `Student not found: ${a.studentNameOrId}`, candidates: resolved.candidates };
    }
    const student = resolved.student;
    const ledgerBefore = typeof root.getStudentLedgerSnapshot === 'function'
      ? root.getStudentLedgerSnapshot(student)
      : (student.ledger || { balanceOwedCents: 0 });
    const currency = String(student.lessonCurrency || (student.ledger && student.ledger.currency) || 'USD').toUpperCase();

    let amountCents = 0;
    if (a.amountCents !== undefined && a.amountCents !== null && a.amountCents !== '') {
      amountCents = Math.round(Number(a.amountCents));
    } else if (a.amountDollars !== undefined && a.amountDollars !== null && a.amountDollars !== '') {
      amountCents = Math.round(Number(a.amountDollars) * 100);
    } else if (a.amount !== undefined && a.amount !== null && a.amount !== '') {
      const cleaned = Number(String(a.amount).replace(/[^0-9.-]/g, ''));
      amountCents = Math.round(cleaned * 100);
    }

    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      return {
        ok: false,
        success: false,
        error: 'INVALID_OR_MISSING_PAYMENT_AMOUNT',
        message: 'A positive payment amount (amountCents or amountDollars) is required. Check with the tutor if unspecified.',
        data: {
          studentId: student.id,
          studentName: student.name,
          currentBalanceOwedCents: Number(ledgerBefore.balanceOwedCents || 0),
          formattedCurrentBalanceOwed: formatMoneySafe(ledgerBefore.balanceOwedCents || 0, currency)
        }
      };
    }

    const rawMethod = String(a.method || 'other').trim().toLowerCase().replace(/[\s-]+/g, '_');
    const methodAlias = rawMethod === 'cash_app' ? 'cashapp' : (rawMethod === 'bank' ? 'bank_transfer' : (rawMethod === 'stripe' ? 'stripe_direct' : rawMethod));
    const method = VALID_PAYMENT_METHODS.has(methodAlias) ? methodAlias : 'other';
    const todayYmd = root.TP_AGENT_RULEBOOK ? root.TP_AGENT_RULEBOOK.buildLocalReferenceCalendar().todayYmd : new Date().toISOString().slice(0, 10);
    const payDate = /^\d{4}-\d{2}-\d{2}$/.test(String(a.date || '').trim()) ? String(a.date).trim() : todayYmd;
    const note = scrubPiiText(String(a.note || `Recorded via My Agent (${method})`).trim().slice(0, 240));
    const reqId = String(a.paymentRequestId || '').trim();

    let paymentId = 'payrec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);

    if (isLiveCloudAuthenticated()) {
      try {
        const apiRes = await root.apiFetch('/api/payments/settle', {
          method: 'POST',
          body: JSON.stringify({
            action: 'record_direct_payment',
            studentId: student.id,
            amountCents,
            method,
            note,
            paymentRequestId: reqId
          })
        });
        if (!apiRes || apiRes.ok === false) {
          return {
            ok: false,
            success: false,
            error: (apiRes && apiRes.error) || 'PAYMENT_SAVE_FAILED'
          };
        }
        paymentId = apiRes.paymentId || paymentId;
        student._localLedgerDirty = false;
        if (apiRes.ledger) student.ledger = apiRes.ledger;
        if (Array.isArray(apiRes.payments)) student.recentPayments = apiRes.payments;
        if (Array.isArray(apiRes.sessions)) student.sessionInstances = apiRes.sessions;
      } catch (err) {
        return {
          ok: false,
          success: false,
          error: (err && err.message) || 'Failed to record payment in Cloudflare D1.'
        };
      }
    } else {
      if (!Array.isArray(student.recentPayments)) student.recentPayments = [];
      student.recentPayments.unshift({
        id: paymentId,
        student_id: student.id,
        payment_request_id: reqId,
        amount_cents: amountCents,
        currency,
        method,
        confirmed_by_tutor: 1,
        reference_note: note,
        paid_at: `${payDate}T12:00:00.000Z`,
        created_at: new Date().toISOString()
      });
      student._localLedgerDirty = true;
      if (typeof root.getStudentLedgerSnapshot === 'function') {
        student.ledger = root.getStudentLedgerSnapshot(student);
      }
    }

    if (typeof root.saveStudentsToStorage === 'function') root.saveStudentsToStorage(true);
    if (typeof root.renderStudents === 'function') root.renderStudents();
    if (typeof root.renderCalendar === 'function') root.renderCalendar();
    const st = getAppState();
    if (st.activeStudentDrawerId === student.id && typeof root.renderStudentDrawer === 'function') {
      root.renderStudentDrawer(student.id, true);
    }

    const ledgerAfter = typeof root.getStudentLedgerSnapshot === 'function'
      ? root.getStudentLedgerSnapshot(student)
      : (student.ledger || {});
    const balanceAfter = Math.max(0, Number(ledgerAfter.balanceOwedCents || 0));
    const creditAfter = Math.max(0, Number(ledgerAfter.creditCents || 0));
    const paidCount = Number(ledgerAfter.paidLessonsCount || 0);
    const unpaidCount = Number(ledgerAfter.unpaidLessonsCount || 0);
    const partialCount = Number(ledgerAfter.partialLessonsCount || 0);
    const fmtPaidNow = formatMoneySafe(amountCents, currency);
    const fmtBalAfter = formatMoneySafe(balanceAfter, currency);

    return {
      ok: true,
      success: true,
      paymentId,
      data: sanitizeAiSafePayload({
        paymentId,
        studentId: student.id,
        studentName: student.name,
        amountCents,
        formattedAmount: fmtPaidNow,
        currency,
        method,
        date: payDate,
        lessonsTaught: Number(ledgerAfter.lessonsTaught || 0),
        paidCount,
        unpaidCount,
        partialCount,
        balanceOwedCents: balanceAfter,
        formattedBalanceOwed: fmtBalAfter,
        creditCents: creditAfter,
        formattedCredit: formatMoneySafe(creditAfter, currency)
      }),
      actionCards: [{
        type: 'student',
        title: isHe ? `תשלום נקלט: ${student.name}` : `Payment Recorded: ${student.name}`,
        studentId: student.id,
        studentName: student.name,
        detail: `${fmtPaidNow} (${method}) · Balance: ${fmtBalAfter}${creditAfter > 0 ? ` · Credit: ${formatMoneySafe(creditAfter, currency)}` : ''}`
      }],
      focusTarget: { view: 'student', studentId: student.id, subTab: 'billing' },
      message: isHe
        ? `נרשם תשלום בסך ${fmtPaidNow} (${method}) עבור ${student.name}. יתרה לתשלום: ${fmtBalAfter}.`
        : `Recorded ${fmtPaidNow} (${method}) for ${student.name}. Balance owed: ${fmtBalAfter} (${paidCount} paid, ${unpaidCount} unpaid${creditAfter > 0 ? `, ${formatMoneySafe(creditAfter, currency)} credit` : ''}).`
    };
  }

  function buildClosestHomeworkResourceCandidates(student, queryHints) {
    const hints = queryHints || {};
    const st = getAppState();
    const candidates = [];
    const goals = (student.skills && Array.isArray(student.skills.customGoals)) ? student.skills.customGoals : [];
    const courses = (Array.isArray(st.customCourses) ? st.customCourses : []).filter(c => c && !c.archived);

    goals.forEach(g => {
      if (!g || !g.title) return;
      candidates.push({
        kind: 'goal_item',
        goalId: g.id,
        title: g.title,
        hasAudio: Array.isArray(g.recordings) && g.recordings.length > 0,
        hasPdf: Array.isArray(g.pdfs) && g.pdfs.length > 0
      });
    });

    courses.forEach(c => {
      const cTitle = c.title_en || c.title_he || c.title || c.id;
      (Array.isArray(c.lessons) ? c.lessons : []).filter(l => l && !l.archived).forEach((l, idx) => {
        const lTitle = l.title_en || l.title_he || l.title || `Lesson ${idx + 1}`;
        const pgStats = typeof root.getLessonBookletPageStats === 'function'
          ? root.getLessonBookletPageStats(student, c, l)
          : { totalPages: 0, pages: [] };
        candidates.push({
          kind: pgStats.totalPages > 0 ? 'booklet_page' : 'course_lesson',
          courseId: c.id,
          courseTitle: cTitle,
          lessonId: l.id,
          lessonTitle: lTitle,
          availablePages: pgStats.totalPages > 0
            ? pgStats.pages.map(p => p.pageNum)
            : []
        });
      });
    });

    const rawSearch = [hints.goalQuery, hints.lessonQuery, hints.courseQuery]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .trim();

    if (!rawSearch) return candidates.slice(0, 8);

    const tokens = rawSearch.split(/\s+/).filter(t => t.length >= 2);
    const scored = candidates.map(cand => {
      const hay = `${cand.title || ''} ${cand.courseTitle || ''} ${cand.lessonTitle || ''}`.toLowerCase();
      let score = 0;
      if (hay.includes(rawSearch)) score += 10;
      tokens.forEach(t => { if (hay.includes(t)) score += 3; });
      return { cand, score };
    }).sort((a, b) => b.score - a.score);

    const top = scored.filter(x => x.score > 0).map(x => x.cand);
    return (top.length > 0 ? top : candidates).slice(0, 8);
  }

  function validateAndBuildHomeworkSpec(student, subArgs, parentArgs) {
    const isHe = isHebrewUi();
    const st = getAppState();
    const coursesList = (Array.isArray(st.customCourses) ? st.customCourses : []).filter(c => c && !c.archived);
    const localYMD = typeof root.getLocalPracticeDayKey === 'function'
      ? root.getLocalPracticeDayKey(new Date())
      : new Date().toISOString().split('T')[0];

    const explicitMode = String(subArgs.mode || '').toLowerCase().trim();
    const selectedPages = parsePageNumbersSpec(subArgs.selectedPages);
    const requestedPageNums = parsePageNumbersSpec(subArgs.pageNums);
    const singlePageNum = subArgs.pageNum != null && subArgs.pageNum !== '' ? Number(subArgs.pageNum) : null;

    const inferredMode = explicitMode || (
      (singlePageNum || requestedPageNums.length > 0)
        ? 'booklet_page'
        : (subArgs.goalIdOrTitle ? 'goal_item' : ((subArgs.courseIdOrName || subArgs.lessonIdOrTitle) ? 'course_lesson' : 'custom'))
    );

    const mins = Math.max(0, parseInt((subArgs.minDurationMinutes != null ? subArgs.minDurationMinutes : subArgs.timerMinutes) || 0, 10) || 0);
    const timesTarget = Math.max(1, parseInt((subArgs.timesTarget != null ? subArgs.timesTarget : subArgs.targetReps) || 1, 10) || 1);
    const externalUrl = String(subArgs.externalUrl || '').trim();
    const goalQuery = String(subArgs.goalIdOrTitle || '').trim().toLowerCase();
    const courseQuery = String(subArgs.courseIdOrName || '').trim().toLowerCase();
    const lessonQuery = String(subArgs.lessonIdOrTitle || '').trim().toLowerCase();
    const cleanTaskInput = stripMarkdownForStudentOrParent(subArgs.taskText || '');
    const dayPrefix = subArgs.dayLabel ? `${stripMarkdownForStudentOrParent(subArgs.dayLabel)}: ` : '';

    const requestedStructuredResource =
      ['booklet_page', 'course_lesson', 'course_recording', 'goal_item', 'pdf'].includes(inferredMode) ||
      Boolean(goalQuery || courseQuery || lessonQuery || singlePageNum !== null || requestedPageNums.length > 0 || selectedPages.length > 0 || subArgs.pdfMode);

    // Additional Goal Attachments validation (zero silent drop!)
    const extraGoalAtts = [];
    if (Array.isArray(subArgs.additionalGoalTitles) && subArgs.additionalGoalTitles.length > 0) {
      const goalsArr = Array.isArray(student.skills.customGoals) ? student.skills.customGoals : [];
      for (const gqRaw of subArgs.additionalGoalTitles) {
        const gq = String(gqRaw || '').toLowerCase().trim();
        if (!gq) continue;
        const mg = goalsArr.find(g => g && (String(g.id || '').toLowerCase() === gq || String(g.title || '').toLowerCase().includes(gq)));
        if (!mg) {
          const closest = buildClosestHomeworkResourceCandidates(student, { goalQuery: gq });
          return {
            ok: false,
            error: 'RESOURCE_NOT_FOUND',
            closestMatches: closest,
            message: `Custom goal "${gqRaw}" was not found on ${student.name}'s profile.`
          };
        }
        const gRec = Array.isArray(mg.recordings) && mg.recordings[0] ? mg.recordings[0] : null;
        const gPdf = Array.isArray(mg.pdfs) && mg.pdfs[0] ? mg.pdfs[0] : null;
        const gImg = Array.isArray(mg.images) && mg.images[0] ? mg.images[0] : null;
        const pdfUrlVal = String((gPdf && (gPdf.url || gPdf.pdfUrl)) || '').trim();
        const usePagesMode = pdfUrlVal && (subArgs.pdfMode === 'pages' || selectedPages.length > 0);
        extraGoalAtts.push({
          id: 'att_ai_goal_' + mg.id,
          kind: gRec ? 'audio' : ((gPdf || gImg) ? 'page' : 'goal'),
          label: mg.title || 'Goal',
          goalId: String(mg.id),
          audioUrl: String((gRec && (gRec.url || gRec.audioUrl)) || '').trim(),
          pdfUrl: pdfUrlVal,
          imageUrl: String((gImg && (gImg.url || gImg.imageUrl)) || '').trim(),
          pageNum: usePagesMode && selectedPages[0] ? selectedPages[0] : (Number((gPdf && gPdf.pageNum) || 1) || 1),
          pdfMode: pdfUrlVal ? (usePagesMode ? 'pages' : 'all') : '',
          selectedPages: usePagesMode ? selectedPages : []
        });
      }
    }

    // 1. Goal Item Mode
    if (inferredMode === 'goal_item' || goalQuery) {
      const goalsArr = Array.isArray(student.skills.customGoals) ? student.skills.customGoals : [];
      const exactGoal = goalsArr.find(g => g && (String(g.id || '').toLowerCase() === goalQuery || String(g.title || '').toLowerCase().trim() === goalQuery));
      const partialGoals = goalQuery ? goalsArr.filter(g => g && String(g.title || '').toLowerCase().includes(goalQuery)) : [];

      if (!exactGoal && partialGoals.length >= 2 && !subArgs.exactMatch && !(parentArgs && parentArgs.exactMatch)) {
        const clarifyCard = {
          type: 'homework_clarify',
          studentId: student.id,
          prompt: isHe
            ? `נמצאו כמה יעדים המתאימים ל-"${subArgs.goalIdOrTitle}". איזה מהם לצרף?`
            : `Multiple goals match "${subArgs.goalIdOrTitle}". Which one should I attach?`,
          options: partialGoals.slice(0, 4).map(pg => ({
            label: pg.title || pg.id,
            args: { mode: 'goal_item', goalIdOrTitle: pg.id, timesTarget, minDurationMinutes: mins, externalUrl, taskText: cleanTaskInput }
          }))
        };
        return {
          ok: true,
          needsClarification: true,
          actionCards: [clarifyCard],
          candidates: partialGoals.map(pg => ({ kind: 'goal_item', goalId: pg.id, title: pg.title })),
          message: clarifyCard.prompt
        };
      }

      const matchedGoal = exactGoal || partialGoals[0] || (!goalQuery && goalsArr.length === 1 && inferredMode === 'goal_item' ? goalsArr[0] : null);
      if (!matchedGoal) {
        const closest = buildClosestHomeworkResourceCandidates(student, { goalQuery });
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: closest,
          message: `Goal "${subArgs.goalIdOrTitle || ''}" was not found for ${student.name}. Never fall back to plain Custom text — ask the tutor which goal to attach.`
        };
      }

      const gRec = Array.isArray(matchedGoal.recordings) && matchedGoal.recordings[0] ? matchedGoal.recordings[0] : null;
      const gPdf = Array.isArray(matchedGoal.pdfs) && matchedGoal.pdfs[0] ? matchedGoal.pdfs[0] : null;
      const gImg = Array.isArray(matchedGoal.images) && matchedGoal.images[0] ? matchedGoal.images[0] : null;
      const gPdfUrl = String((gPdf && (gPdf.url || gPdf.pdfUrl)) || '').trim();
      const usePages = gPdfUrl && (subArgs.pdfMode === 'pages' || selectedPages.length > 0);
      const baseTitle = cleanTaskInput || `Goal: ${matchedGoal.title || 'Practice'}`;
      const gTitle = dayPrefix && !baseTitle.startsWith(dayPrefix) ? `${dayPrefix}${baseTitle}` : baseTitle;

      const attObj = gPdfUrl ? [{
        id: 'att_goal_pdf_' + matchedGoal.id,
        kind: 'page',
        sourceType: 'goal_item',
        label: matchedGoal.title || 'Goal PDF',
        goalId: String(matchedGoal.id),
        pdfUrl: gPdfUrl,
        pageNum: usePages && selectedPages[0] ? selectedPages[0] : (Number((gPdf && gPdf.pageNum) || 1) || 1),
        pdfMode: usePages ? 'pages' : 'all',
        selectedPages: usePages ? selectedPages : [],
        audioUrl: String((gRec && (gRec.url || gRec.audioUrl)) || '').trim(),
        imageUrl: String((gImg && (gImg.url || gImg.imageUrl)) || '').trim()
      }, ...extraGoalAtts] : (extraGoalAtts.length > 0 ? extraGoalAtts : undefined);

      return {
        ok: true,
        homeworkMode: 'goal_item',
        sourceBadge: 'Goal',
        summaryTitle: gTitle,
        matchedLabel: matchedGoal.title,
        itemPayload: {
          task: gTitle,
          assignedDate: localYMD,
          sourceType: 'goal_item',
          goalId: String(matchedGoal.id),
          audioUrl: String((gRec && (gRec.url || gRec.audioUrl)) || '').trim(),
          pdfUrl: gPdfUrl,
          ...(gPdfUrl ? {
            pageNum: usePages && selectedPages[0] ? selectedPages[0] : 1,
            pdfMode: usePages ? 'pages' : 'all',
            selectedPages: usePages ? selectedPages : []
          } : {}),
          imageUrl: String((gImg && (gImg.url || gImg.imageUrl)) || '').trim(),
          ...(attObj ? { attachments: attObj } : {}),
          externalUrl,
          timesTarget,
          minDurationMinutes: mins
        }
      };
    }

    // 2. Course / Lesson / Booklet / PDF Resolution
    const filteredCourses = courseQuery
      ? coursesList.filter(c => [c.id, c.title, c.title_en, c.title_he].filter(Boolean).some(t => String(t).toLowerCase().includes(courseQuery)))
      : coursesList;

    const targetPagesForLookup = requestedPageNums.length > 0
      ? requestedPageNums
      : (singlePageNum !== null && Number.isFinite(singlePageNum) ? [singlePageNum] : []);

    let resolvedCourse = null;
    let resolvedLesson = null;
    for (const c of filteredCourses) {
      const activeLessons = (Array.isArray(c.lessons) ? c.lessons : []).filter(l => l && !l.archived);
      for (let i = 0; i < activeLessons.length; i++) {
        const l = activeLessons[i];
        const lNum = l.lesson_num || (i + 1);
        const stats = typeof root.getLessonBookletPageStats === 'function'
          ? root.getLessonBookletPageStats(student, c, l)
          : { totalPages: 0, pages: [] };
        const hasRequestedPage = targetPagesForLookup.length > 0 && stats.pages.some(pg => Number(pg.pageNum) === Number(targetPagesForLookup[0]));

        if (lessonQuery) {
          const numMatch = lessonQuery.match(/^(?:lesson|שיעור)\s*(\d+)$/i);
          const titleMatch = [l.id, l.title, l.title_en, l.title_he].filter(Boolean).some(t => {
            const tl = String(t).toLowerCase();
            return tl === lessonQuery || (lessonQuery.length >= 2 && tl.includes(lessonQuery));
          });
          if (titleMatch || (numMatch && Number(numMatch[1]) === Number(lNum))) {
            resolvedCourse = c;
            resolvedLesson = l;
            break;
          }
        } else if (hasRequestedPage) {
          resolvedCourse = c;
          resolvedLesson = l;
          break;
        } else if (courseQuery && filteredCourses.length === 1 && activeLessons.length === 1) {
          resolvedCourse = c;
          resolvedLesson = l;
          break;
        }
      }
      if (resolvedLesson) break;
    }

    // Course Audio Recording
    if (inferredMode === 'course_recording') {
      if (!resolvedCourse || !resolvedLesson) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: 'Matching course lesson for audio recording was not found.'
        };
      }
      const secs = resolvedLesson.sections || {};
      const bpSecs = (resolvedCourse.blueprint && Array.isArray(resolvedCourse.blueprint.sections)) ? resolvedCourse.blueprint.sections : [];
      let audioRec = (Array.isArray(resolvedLesson.recordings) && resolvedLesson.recordings[0]) ? resolvedLesson.recordings[0] : null;
      if (!audioRec) {
        for (const secId of Object.keys(secs)) {
          const sec = secs[secId];
          const bpMeta = bpSecs.find(b => b && b.id === secId);
          if ((sec && sec.type === 'audio') || (bpMeta && bpMeta.type === 'audio')) {
            const aData = typeof root.parseStructuredSectionData === 'function' ? root.parseStructuredSectionData(sec, 'audio') : {};
            const items = Array.isArray(aData.items) ? aData.items : ((aData.audioUrl || aData.url) ? [aData] : []);
            if (items[0]) { audioRec = items[0]; break; }
          }
        }
      }
      if (!audioRec || !(audioRec.audioUrl || audioRec.url)) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `No audio recording is attached to lesson "${resolvedLesson.title_en || resolvedLesson.title_he || resolvedLesson.id}".`
        };
      }
      const lTitle = resolvedLesson.title_en || resolvedLesson.title_he || 'Lesson';
      const baseDesc = cleanTaskInput || `Listen & Practice: ${audioRec.title || lTitle}`;
      const taskDesc = dayPrefix && !baseDesc.startsWith(dayPrefix) ? `${dayPrefix}${baseDesc}` : baseDesc;
      return {
        ok: true,
        homeworkMode: 'course_recording',
        sourceBadge: 'Course Audio',
        summaryTitle: taskDesc,
        itemPayload: {
          task: taskDesc,
          assignedDate: localYMD,
          sourceType: 'course_recording',
          audioUrl: String(audioRec.audioUrl || audioRec.url || '').trim(),
          courseId: resolvedCourse.id,
          lessonId: resolvedLesson.id,
          lessonTitle: lTitle,
          externalUrl,
          timesTarget,
          minDurationMinutes: mins
        }
      };
    }

    // PDF Specific Pages or Full PDF on a Course/Booklet Lesson (or explicit pdf mode)
    if ((inferredMode === 'pdf' || subArgs.pdfMode || selectedPages.length > 0) && resolvedCourse && resolvedLesson && requestedPageNums.length === 0 && singlePageNum === null) {
      const stats = typeof root.getLessonBookletPageStats === 'function'
        ? root.getLessonBookletPageStats(student, resolvedCourse, resolvedLesson)
        : { totalPages: 0, pages: [] };
      let pdfUrlFound = '';
      if (stats.pages[0] && resolvedLesson.sections && resolvedLesson.sections[stats.pages[0].secId]) {
        const d = typeof root.parseStructuredSectionData === 'function'
          ? root.parseStructuredSectionData(resolvedLesson.sections[stats.pages[0].secId], 'booklet_pages')
          : {};
        pdfUrlFound = String((d && d.pdfUrl) || '').trim();
      }
      if (!pdfUrlFound && resolvedLesson.sections) {
        for (const secKey of Object.keys(resolvedLesson.sections)) {
          const rawSec = resolvedLesson.sections[secKey];
          const parsedAny = typeof root.parseStructuredSectionData === 'function'
            ? root.parseStructuredSectionData(rawSec, 'pdf')
            : (typeof rawSec === 'object' ? rawSec : {});
          if (parsedAny && parsedAny.pdfUrl) {
            pdfUrlFound = String(parsedAny.pdfUrl).trim();
            break;
          }
        }
      }
      if (!pdfUrlFound) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `Lesson "${resolvedLesson.title_en || resolvedLesson.id}" does not have an attached PDF.`
        };
      }
      const isPages = subArgs.pdfMode === 'pages' || selectedPages.length > 0;
      if (isPages && stats.totalPages > 0) {
        const missingP = selectedPages.filter(p => !stats.pages.some(pg => Number(pg.pageNum) === Number(p)));
        if (missingP.length > 0) {
          return {
            ok: false,
            error: 'RESOURCE_NOT_FOUND',
            closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
            message: `PDF page(s) ${missingP.join(', ')} are out of range for "${resolvedLesson.title_en || resolvedLesson.id}" (available pages: 1-${stats.totalPages}).`
          };
        }
      }
      const lTitle = resolvedLesson.title_en || resolvedLesson.title_he || 'Document';
      const pagesLabel = isPages && selectedPages.length > 0 ? `Pages ${selectedPages.join(', ')}` : 'Full PDF';
      const baseDesc = cleanTaskInput || `${lTitle} · ${pagesLabel}`;
      const taskStr = dayPrefix && !baseDesc.startsWith(dayPrefix) ? `${dayPrefix}${baseDesc}` : baseDesc;
      const pdfAtt = {
        id: `att_ai_pdf_${resolvedLesson.id}_${Date.now()}`,
        kind: 'page',
        sourceType: 'course_page',
        label: `${lTitle} (${pagesLabel})`,
        pdfUrl: pdfUrlFound,
        pageNum: isPages && selectedPages[0] ? selectedPages[0] : 1,
        pdfMode: isPages ? 'pages' : 'all',
        selectedPages: isPages ? selectedPages : [],
        courseId: resolvedCourse.id,
        lessonId: resolvedLesson.id,
        lessonTitle: lTitle
      };
      const allAtts = [pdfAtt, ...extraGoalAtts];
      return {
        ok: true,
        homeworkMode: 'pdf',
        sourceBadge: pagesLabel,
        summaryTitle: taskStr,
        itemPayload: {
          task: taskStr,
          assignedDate: localYMD,
          sourceType: allAtts.length > 1 ? 'multi' : 'course_page',
          pdfUrl: pdfUrlFound,
          pageNum: pdfAtt.pageNum,
          pdfMode: pdfAtt.pdfMode,
          selectedPages: pdfAtt.selectedPages,
          courseId: resolvedCourse.id,
          lessonId: resolvedLesson.id,
          lessonTitle: lTitle,
          attachments: allAtts,
          externalUrl,
          timesTarget,
          minDurationMinutes: mins
        }
      };
    }

    // Multi-Page Booklet Bundle (pageNums array)
    if (requestedPageNums.length > 0) {
      if (!resolvedCourse || !resolvedLesson) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `No matching booklet course/lesson found for pages [${requestedPageNums.join(', ')}].`
        };
      }
      const stats = typeof root.getLessonBookletPageStats === 'function'
        ? root.getLessonBookletPageStats(student, resolvedCourse, resolvedLesson)
        : { pages: [] };
      const missingPages = requestedPageNums.filter(pNum => !stats.pages.some(pg => Number(pg.pageNum) === Number(pNum)));
      if (missingPages.length > 0) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `Booklet page(s) ${missingPages.join(', ')} do not exist in "${resolvedLesson.title_en || resolvedLesson.title_he || resolvedLesson.id}".`
        };
      }

      const lTitle = resolvedLesson.title_en || resolvedLesson.title_he || 'Lesson';
      const bundledPages = [];
      let sharedPdfUrl = '';
      requestedPageNums.forEach(pNum => {
        const pgMatch = stats.pages.find(pg => Number(pg.pageNum) === Number(pNum));
        const data = typeof root.parseStructuredSectionData === 'function'
          ? root.parseStructuredSectionData(resolvedLesson.sections && resolvedLesson.sections[pgMatch.secId], 'booklet_pages')
          : {};
        const pageRow = (Array.isArray(data.pages) ? data.pages : []).find(p => Number(p.pageNum) === Number(pgMatch.pageNum)) || {};
        const pLabel = pgMatch.title || `Page ${pgMatch.pageNum}`;
        const pPdf = String(data.pdfUrl || '').trim();
        if (pPdf && !sharedPdfUrl) sharedPdfUrl = pPdf;
        bundledPages.push({
          id: `att_ai_pg_${resolvedLesson.id}_${pgMatch.pageNum}`,
          kind: 'page',
          label: `${lTitle} · Pg ${pgMatch.pageNum}: ${pLabel}`,
          pdfUrl: pPdf,
          pdfMode: pPdf ? 'pages' : '',
          selectedPages: pPdf ? [Number(pgMatch.pageNum)] : [],
          imageUrl: String(pageRow.imageUrl || '').trim(),
          pageText: String(pageRow.pageText || '').trim(),
          pageNum: Number(pgMatch.pageNum) || 1,
          pageLabel: pLabel,
          courseId: resolvedCourse.id,
          lessonId: resolvedLesson.id,
          lessonTitle: lTitle
        });
      });
      const allAtts = [...bundledPages, ...extraGoalAtts];
      if (externalUrl) allAtts.push({ id: 'att_ai_link', kind: 'link', label: externalUrl, externalUrl });
      const defaultBundleTitle = typeof root.formatHomeworkBundleTitle === 'function'
        ? root.formatHomeworkBundleTitle(allAtts, '')
        : `${lTitle} · pp. ${requestedPageNums[0]}-${requestedPageNums[requestedPageNums.length - 1]}`;
      const baseTask = cleanTaskInput || defaultBundleTitle;
      const taskStr = dayPrefix && !baseTask.startsWith(dayPrefix) ? `${dayPrefix}${baseTask}` : baseTask;
      return {
        ok: true,
        homeworkMode: allAtts.length > 1 ? 'multi' : 'booklet_page',
        sourceBadge: `${bundledPages.length} Pages`,
        summaryTitle: taskStr,
        bundledCount: bundledPages.length,
        itemPayload: {
          task: taskStr,
          assignedDate: localYMD,
          sourceType: allAtts.length > 1 ? 'multi' : 'course_page',
          ...(sharedPdfUrl ? {
            pdfUrl: sharedPdfUrl,
            pageNum: requestedPageNums[0],
            pdfMode: 'pages',
            selectedPages: requestedPageNums.slice()
          } : {}),
          courseId: resolvedCourse.id,
          lessonId: resolvedLesson.id,
          lessonTitle: lTitle,
          attachments: allAtts,
          externalUrl,
          timesTarget,
          minDurationMinutes: mins
        }
      };
    }

    // Single Booklet Page Mode
    if (inferredMode === 'booklet_page' || singlePageNum !== null) {
      if (!resolvedCourse || !resolvedLesson || singlePageNum === null) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `Booklet lesson or page number (${singlePageNum ?? 'unspecified'}) could not be resolved. Ask the tutor which booklet and page number to attach.`
        };
      }
      const stats = typeof root.getLessonBookletPageStats === 'function'
        ? root.getLessonBookletPageStats(student, resolvedCourse, resolvedLesson)
        : { pages: [] };
      const pgMatch = stats.pages.find(pg => Number(pg.pageNum) === Number(singlePageNum));
      if (!pgMatch) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `Page ${singlePageNum} does not exist in "${resolvedLesson.title_en || resolvedLesson.title_he || resolvedLesson.id}".`
        };
      }
      const data = typeof root.parseStructuredSectionData === 'function'
        ? root.parseStructuredSectionData(resolvedLesson.sections && resolvedLesson.sections[pgMatch.secId], 'booklet_pages')
        : {};
      const pageRow = (Array.isArray(data.pages) ? data.pages : []).find(p => Number(p.pageNum) === Number(pgMatch.pageNum)) || {};
      const lTitle = resolvedLesson.title_en || resolvedLesson.title_he || 'Lesson';
      const pLabel = pgMatch.title || `Page ${pgMatch.pageNum}`;
      const baseStr = `${lTitle} · Page ${pgMatch.pageNum}: ${pLabel}${cleanTaskInput ? ' — ' + cleanTaskInput : ''}`;
      const taskStr = dayPrefix && !baseStr.startsWith(dayPrefix) ? `${dayPrefix}${baseStr}` : baseStr;
      const pdfUrlVal = String(data.pdfUrl || '').trim();
      return {
        ok: true,
        homeworkMode: 'booklet_page',
        sourceBadge: `Page ${pgMatch.pageNum}`,
        summaryTitle: taskStr,
        pageNum: pgMatch.pageNum,
        itemPayload: {
          task: taskStr,
          assignedDate: localYMD,
          sourceType: 'course_page',
          pdfUrl: pdfUrlVal,
          ...(pdfUrlVal ? { pdfMode: 'pages', selectedPages: [Number(pgMatch.pageNum)] } : {}),
          imageUrl: String(pageRow.imageUrl || '').trim(),
          pageText: String(pageRow.pageText || '').trim(),
          pageNum: Number(pgMatch.pageNum) || 1,
          pageLabel: pLabel,
          courseId: resolvedCourse.id,
          lessonId: resolvedLesson.id,
          lessonTitle: lTitle,
          externalUrl,
          timesTarget,
          minDurationMinutes: mins
        }
      };
    }

    // Course Lesson Mode
    if (inferredMode === 'course_lesson') {
      if (!resolvedCourse || !resolvedLesson) {
        return {
          ok: false,
          error: 'RESOURCE_NOT_FOUND',
          closestMatches: buildClosestHomeworkResourceCandidates(student, { courseQuery, lessonQuery }),
          message: `Course lesson "${subArgs.lessonIdOrTitle || subArgs.courseIdOrName || ''}" was not found.`
        };
      }
      const lTitle = resolvedLesson.title_en || resolvedLesson.title_he || resolvedLesson.title || 'Lesson';
      const baseTask = cleanTaskInput || `Review lesson: ${lTitle}`;
      const taskTitle = dayPrefix && !baseTask.startsWith(dayPrefix) ? `${dayPrefix}${baseTask}` : baseTask;
      return {
        ok: true,
        homeworkMode: 'course_lesson',
        sourceBadge: 'Course Lesson',
        summaryTitle: taskTitle,
        assignCourseId: resolvedCourse.id,
        assignLessonId: resolvedLesson.id,
        lessonTitle: lTitle,
        itemPayload: {
          task: taskTitle,
          assignedDate: localYMD,
          sourceType: extraGoalAtts.length > 0 ? 'multi' : 'course_lesson',
          courseId: resolvedCourse.id,
          lessonId: resolvedLesson.id,
          lessonTitle: lTitle,
          externalUrl,
          attachments: extraGoalAtts.length > 0
            ? [{ id: 'att_ai_les_' + resolvedLesson.id, kind: 'lesson', label: lTitle, courseId: resolvedCourse.id, lessonId: resolvedLesson.id, lessonTitle: lTitle }, ...extraGoalAtts]
            : undefined,
          timesTarget,
          minDurationMinutes: mins
        }
      };
    }

    // Hard Guardrail: If any structured resource hint was supplied and failed above, NEVER fall back to Custom!
    if (requestedStructuredResource) {
      return {
        ok: false,
        error: 'RESOURCE_NOT_FOUND',
        closestMatches: buildClosestHomeworkResourceCandidates(student, { goalQuery, courseQuery, lessonQuery }),
        message: 'Requested learning resource could not be matched. Present closestMatches to the tutor instead of creating plain Custom text.'
      };
    }

    // Pure Custom Task (only when mode === 'custom' and no unmatched resource references were passed)
    const baseCustom = cleanTaskInput || 'Practice assignment';
    const customTask = dayPrefix && !baseCustom.startsWith(dayPrefix) ? `${dayPrefix}${baseCustom}` : baseCustom;
    return {
      ok: true,
      homeworkMode: 'custom',
      sourceBadge: 'Custom',
      summaryTitle: customTask,
      itemPayload: {
        task: customTask,
        assignedDate: localYMD,
        sourceType: extraGoalAtts.length > 0 ? 'multi' : 'custom',
        externalUrl,
        attachments: extraGoalAtts.length > 0 ? extraGoalAtts : undefined,
        timesTarget,
        minDurationMinutes: mins
      }
    };
  }

  function expandHomeworkSubItems(args) {
    const a = args || {};
    if (Array.isArray(a.splitDays) && a.splitDays.length > 0) {
      return a.splitDays.map((dObj, idx) => ({
        ...a,
        items: undefined,
        splitDays: undefined,
        ...dObj,
        dayLabel: dObj.dayLabel || `Day ${idx + 1}`,
        courseIdOrName: dObj.courseIdOrName || a.courseIdOrName,
        lessonIdOrTitle: dObj.lessonIdOrTitle || a.lessonIdOrTitle,
        timesTarget: dObj.timesTarget != null ? dObj.timesTarget : (a.timesTarget != null ? a.timesTarget : 1),
        minDurationMinutes: dObj.minDurationMinutes != null ? dObj.minDurationMinutes : a.minDurationMinutes
      }));
    }
    if (typeof a.splitDays === 'number' && a.splitDays >= 2) {
      const nDays = Math.min(14, Math.max(2, Math.trunc(a.splitDays)));
      const pagesPool = parsePageNumbersSpec(a.pageNums && a.pageNums.length ? a.pageNums : a.selectedPages);
      const out = [];
      if (pagesPool.length >= nDays) {
        const baseChunk = Math.floor(pagesPool.length / nDays);
        const rem = pagesPool.length % nDays;
        let cursor = 0;
        for (let d = 0; d < nDays; d++) {
          const take = baseChunk + (d < rem ? 1 : 0);
          const slice = pagesPool.slice(cursor, cursor + take);
          cursor += take;
          out.push({
            ...a,
            splitDays: undefined,
            dayLabel: `Day ${d + 1}`,
            pageNum: slice.length === 1 && (!a.selectedPages || !a.selectedPages.length) ? slice[0] : undefined,
            pageNums: (a.pageNums && a.pageNums.length) || (!a.selectedPages || !a.selectedPages.length)
              ? (slice.length > 1 ? slice : undefined)
              : undefined,
            selectedPages: (a.selectedPages && a.selectedPages.length) ? slice : undefined,
            timesTarget: 1
          });
        }
        return out;
      }
      for (let d = 0; d < nDays; d++) {
        out.push({
          ...a,
          splitDays: undefined,
          dayLabel: `Day ${d + 1}`,
          timesTarget: 1
        });
      }
      return out;
    }
    if (Array.isArray(a.items) && a.items.length > 0) {
      return a.items.filter(it => it && typeof it === 'object').map(it => ({
        ...it,
        courseIdOrName: it.courseIdOrName || a.courseIdOrName,
        lessonIdOrTitle: it.lessonIdOrTitle || a.lessonIdOrTitle,
        timesTarget: it.timesTarget != null ? it.timesTarget : a.timesTarget,
        minDurationMinutes: it.minDurationMinutes != null ? it.minDurationMinutes : a.minDurationMinutes
      }));
    }
    return [a];
  }

  function execAssignStudentHomeworkSyncCore(args) {
    const a = args || {};
    const isHe = isHebrewUi();
    const resolved = resolveStudentStrict(a.studentNameOrId);
    if (resolved.ambiguous) {
      return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: resolved.candidates };
    }
    const student = resolved.student || (typeof root.findStudentFlexible === 'function' ? root.findStudentFlexible(a.studentNameOrId) : null);
    if (!student) {
      return { ok: false, success: false, error: `Student not found: ${a.studentNameOrId}`, candidates: resolved.candidates };
    }
    if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);

    const subItems = expandHomeworkSubItems(a);
    const validatedSpecs = [];
    for (const sub of subItems) {
      const spec = validateAndBuildHomeworkSpec(student, sub, a);
      if (!spec.ok) {
        return {
          ok: false,
          success: false,
          error: spec.error || 'RESOURCE_NOT_FOUND',
          closestMatches: spec.closestMatches || [],
          candidates: spec.closestMatches || [],
          message: spec.message || 'Requested resource was not found.'
        };
      }
      if (spec.needsClarification) {
        return {
          ok: true,
          success: true,
          needsClarification: true,
          actionCards: spec.actionCards,
          candidates: spec.candidates || [],
          message: spec.message
        };
      }
      validatedSpecs.push(spec);
    }

    if (a.replaceExisting === true) {
      student.skills.homework = { task: '', assignedDate: '', completed: false };
      student.skills.homeworkItems = [];
    }

    const actionCards = [];
    const createdIds = [];
    const messages = [];

    validatedSpecs.forEach(spec => {
      if (spec.assignCourseId && spec.assignLessonId && typeof root.assignLessonToStudent === 'function') {
        root.assignLessonToStudent(spec.assignCourseId, spec.assignLessonId, null, student.id);
      }
      const created = root.addStudentHomeworkItem(student.id, spec.itemPayload);
      const itemId = (created && created.id) || '__primary__';
      createdIds.push(itemId);
      const p = spec.itemPayload;
      actionCards.push({
        type: 'homework',
        studentId: student.id,
        studentName: student.name,
        itemId,
        title: spec.summaryTitle,
        sourceBadge: spec.sourceBadge,
        timesTarget: p.timesTarget,
        minDurationMinutes: p.minDurationMinutes,
        externalUrl: p.externalUrl || ''
      });
      messages.push(
        isHe
          ? `נוספה משימת שיעורי בית ל-${student.name}: ${spec.summaryTitle}`
          : `Assigned Homework to ${student.name}: ${spec.summaryTitle} (${p.timesTarget}x${p.minDurationMinutes ? `, ${p.minDurationMinutes}m` : ''})`
      );
    });

    const single = validatedSpecs.length === 1 ? validatedSpecs[0] : null;
    return {
      ok: true,
      success: true,
      student,
      homeworkMode: single ? single.homeworkMode : 'multi',
      assignedCount: actionCards.length,
      createdHomeworkIds: createdIds,
      data: {
        studentId: student.id,
        studentName: student.name,
        assignedCount: actionCards.length,
        createdHomeworkIds: createdIds,
        homeworkMode: single ? single.homeworkMode : 'multi'
      },
      actionCards,
      focusTarget: { view: 'student', studentId: student.id, subTab: 'homework', itemId: createdIds[0] || '' },
      message: messages.join(' | ')
    };
  }

  async function execUpdateHomework(args) {
    const a = args || {};
    const isHe = isHebrewUi();
    const resolved = resolveStudentStrict(a.studentNameOrId);
    if (resolved.ambiguous) {
      return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: resolved.candidates };
    }
    if (!resolved.student) {
      return { ok: false, success: false, error: 'STUDENT_NOT_FOUND', candidates: resolved.candidates };
    }
    const student = resolved.student;
    if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);

    const hwList = typeof root.getStudentHomeworkList === 'function' ? root.getStudentHomeworkList(student) : [];
    if (hwList.length === 0) {
      return { ok: false, success: false, error: 'NO_ACTIVE_HOMEWORK', message: `${student.name} has no active homework cards to update.` };
    }

    const reqId = String(a.homeworkId || '').trim();
    let targetId = '';
    if (reqId) {
      const exact = hwList.find(h => String(h.id) === reqId);
      if (exact) targetId = String(exact.id);
      else {
        const bySub = hwList.filter(h => String(h.task || '').toLowerCase().includes(reqId.toLowerCase()));
        if (bySub.length === 1) targetId = String(bySub[0].id);
        else {
          return {
            ok: false,
            success: false,
            error: bySub.length > 1 ? 'AMBIGUOUS_HOMEWORK_ID' : 'HOMEWORK_NOT_FOUND',
            candidates: hwList.map(h => ({ homeworkId: h.id, task: h.task }))
          };
        }
      }
    } else if (hwList.length === 1) {
      targetId = String(hwList[0].id);
    } else {
      return {
        ok: false,
        success: false,
        error: 'MISSING_HOMEWORK_ID',
        message: `${student.name} has ${hwList.length} homework cards. Pass exact homeworkId from get_student_detail.`,
        candidates: hwList.map(h => ({ homeworkId: h.id, task: h.task }))
      };
    }

    const targetObj = targetId === '__primary__'
      ? student.skills.homework
      : (Array.isArray(student.skills.homeworkItems) ? student.skills.homeworkItems.find(h => h && String(h.id) === targetId) : null);
    if (!targetObj) {
      return { ok: false, success: false, error: 'HOMEWORK_NOT_FOUND', candidates: hwList.map(h => ({ homeworkId: h.id, task: h.task })) };
    }

    let currentAtts = typeof root.getHomeworkAttachments === 'function'
      ? root.getHomeworkAttachments(targetObj).map(att => ({ ...att, selectedPages: Array.isArray(att.selectedPages) ? att.selectedPages.slice() : [] }))
      : (Array.isArray(targetObj.attachments) ? targetObj.attachments.slice() : []);

    // Remove specified attachment IDs
    let attachmentsMutated = false;
    if (Array.isArray(a.removeAttachmentIds) && a.removeAttachmentIds.length > 0) {
      const remSet = new Set(a.removeAttachmentIds.map(String));
      currentAtts = currentAtts.filter(att => att && !remSet.has(String(att.id)));
      attachmentsMutated = true;
    }

    // Add booklet pages if requested (validating strictly against real resources)
    const addPages = parsePageNumbersSpec(a.addBookletPageNums);
    if (addPages.length > 0) {
      const spec = validateAndBuildHomeworkSpec(student, {
        mode: 'booklet_page',
        courseIdOrName: a.courseIdOrName || targetObj.courseId || '',
        lessonIdOrTitle: a.lessonIdOrTitle || targetObj.lessonId || '',
        pageNums: addPages
      }, a);
      if (!spec.ok) {
        return { ok: false, success: false, error: spec.error || 'RESOURCE_NOT_FOUND', closestMatches: spec.closestMatches || [], message: spec.message };
      }
      const newAtts = (spec.itemPayload && Array.isArray(spec.itemPayload.attachments)) ? spec.itemPayload.attachments : [];
      newAtts.forEach(na => {
        if (!currentAtts.some(ex => ex.id === na.id)) currentAtts.push(na);
      });
      attachmentsMutated = true;
    }

    // Add custom goal attachment if requested
    if (a.addGoalIdOrTitle) {
      const gSpec = validateAndBuildHomeworkSpec(student, { mode: 'goal_item', goalIdOrTitle: a.addGoalIdOrTitle, exactMatch: true }, a);
      if (!gSpec.ok) {
        return { ok: false, success: false, error: gSpec.error || 'RESOURCE_NOT_FOUND', closestMatches: gSpec.closestMatches || [], message: gSpec.message };
      }
      const gp = gSpec.itemPayload || {};
      currentAtts.push({
        id: 'att_upd_goal_' + (gp.goalId || Date.now()),
        kind: gp.audioUrl ? 'audio' : ((gp.pdfUrl || gp.imageUrl) ? 'page' : 'goal'),
        sourceType: 'goal_item',
        label: gSpec.matchedLabel || 'Goal',
        goalId: gp.goalId || '',
        audioUrl: gp.audioUrl || '',
        pdfUrl: gp.pdfUrl || '',
        imageUrl: gp.imageUrl || '',
        pageNum: gp.pageNum || 1,
        pdfMode: gp.pdfMode || '',
        selectedPages: Array.isArray(gp.selectedPages) ? gp.selectedPages : []
      });
      attachmentsMutated = true;
    }

    // Update PDF mode / selectedPages if specified
    const nextSelectedPages = parsePageNumbersSpec(a.selectedPages);
    if (a.pdfMode || nextSelectedPages.length > 0) {
      const modeVal = (a.pdfMode === 'pages' || nextSelectedPages.length > 0) ? 'pages' : 'all';
      currentAtts = currentAtts.map(att => {
        if (!att || !att.pdfUrl) return att;
        return {
          ...att,
          pdfMode: modeVal,
          selectedPages: modeVal === 'pages' ? nextSelectedPages : [],
          pageNum: modeVal === 'pages' && nextSelectedPages[0] ? nextSelectedPages[0] : (att.pageNum || 1)
        };
      });
      targetObj.pdfMode = modeVal;
      targetObj.selectedPages = modeVal === 'pages' ? nextSelectedPages : [];
      if (modeVal === 'pages' && nextSelectedPages[0]) targetObj.pageNum = nextSelectedPages[0];
      attachmentsMutated = true;
    }

    if (a.taskText !== undefined && String(a.taskText).trim()) {
      targetObj.task = stripMarkdownForStudentOrParent(a.taskText);
    }
    if (a.timesTarget !== undefined && a.timesTarget !== null) {
      const nextTimes = Math.max(1, parseInt(a.timesTarget, 10) || 1);
      targetObj.timesTarget = nextTimes;
      targetObj.targetReps = nextTimes;
    }
    if (a.minDurationMinutes !== undefined || a.timerMinutes !== undefined) {
      const rawM = a.minDurationMinutes !== undefined ? a.minDurationMinutes : a.timerMinutes;
      const nextMins = Math.max(0, parseInt(rawM, 10) || 0);
      targetObj.minDurationMinutes = nextMins;
      targetObj.timerMinutes = nextMins;
    }
    if (a.externalUrl !== undefined) {
      const nextUrl = String(a.externalUrl || '').trim();
      targetObj.externalUrl = nextUrl;
      currentAtts = currentAtts.filter(att => att && att.kind !== 'link');
      if (nextUrl) currentAtts.push({ id: 'att_link_' + Date.now(), kind: 'link', label: nextUrl, externalUrl: nextUrl });
      attachmentsMutated = true;
    }

    if (attachmentsMutated) {
      targetObj.attachments = currentAtts;
      const pdfAtt = currentAtts.find(x => x && x.pdfUrl) || null;
      const audioAtt = currentAtts.find(x => x && x.audioUrl) || null;
      const imgAtt = currentAtts.find(x => x && x.imageUrl) || null;
      targetObj.sourceType = currentAtts.length > 1 ? 'multi' : (targetObj.sourceType || 'custom');
      targetObj.pdfUrl = pdfAtt ? String(pdfAtt.pdfUrl) : (currentAtts.length === 0 ? '' : (targetObj.pdfUrl || ''));
      if (pdfAtt) {
        targetObj.pdfMode = pdfAtt.pdfMode || 'all';
        targetObj.selectedPages = Array.isArray(pdfAtt.selectedPages) ? pdfAtt.selectedPages : [];
        targetObj.pageNum = Number(pdfAtt.selectedPages?.[0] || pdfAtt.pageNum || 1) || 1;
      }
      targetObj.audioUrl = audioAtt ? String(audioAtt.audioUrl) : (currentAtts.length === 0 ? '' : (targetObj.audioUrl || ''));
      targetObj.imageUrl = imgAtt ? String(imgAtt.imageUrl) : (currentAtts.length === 0 ? '' : (targetObj.imageUrl || ''));
    }

    student.skills._updatedAt = Date.now();
    if (typeof root.saveStudentsToStorage === 'function') root.saveStudentsToStorage(true);
    if (typeof root.pushStudentToCloud === 'function') {
      await root.pushStudentToCloud(student);
    }
    const st = getAppState();
    if (st.activeStudentDrawerId === student.id && typeof root.renderStudentDrawer === 'function') {
      root.renderStudentDrawer(student.id, true);
    }

    return {
      ok: true,
      success: true,
      homeworkId: targetId,
      data: sanitizeAiSafePayload({
        studentId: student.id,
        studentName: student.name,
        homeworkId: targetId,
        task: targetObj.task,
        timesTarget: targetObj.timesTarget,
        minDurationMinutes: targetObj.minDurationMinutes,
        pdfMode: targetObj.pdfMode || '',
        selectedPages: targetObj.selectedPages || [],
        attachmentsCount: Array.isArray(targetObj.attachments) ? targetObj.attachments.length : 0
      }),
      actionCards: [{
        type: 'homework',
        studentId: student.id,
        studentName: student.name,
        itemId: targetId,
        title: targetObj.task,
        sourceBadge: 'Updated',
        timesTarget: targetObj.timesTarget,
        minDurationMinutes: targetObj.minDurationMinutes,
        externalUrl: targetObj.externalUrl || ''
      }],
      focusTarget: { view: 'student', studentId: student.id, subTab: 'homework', itemId: targetId },
      message: isHe
        ? `משימת שיעורי הבית עודכנה עבור ${student.name}: ${targetObj.task}`
        : `Updated homework card for ${student.name}: ${targetObj.task}`
    };
  }

  async function execDeleteHomework(args) {
    const a = args || {};
    const isHe = isHebrewUi();
    const resolved = resolveStudentStrict(a.studentNameOrId);
    if (resolved.ambiguous) {
      return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: resolved.candidates };
    }
    if (!resolved.student) {
      return { ok: false, success: false, error: 'STUDENT_NOT_FOUND', candidates: resolved.candidates };
    }
    const student = resolved.student;
    const beforeList = typeof root.getStudentHomeworkList === 'function' ? root.getStudentHomeworkList(student) : [];
    const reqId = String(a.homeworkId || '').trim();
    if (!reqId) {
      return {
        ok: false,
        success: false,
        error: 'MISSING_HOMEWORK_ID',
        message: 'Exact homeworkId is required to delete a homework card safely.',
        candidates: beforeList.map(h => ({ homeworkId: h.id, task: h.task }))
      };
    }

    const hit = beforeList.find(h => String(h.id) === reqId);
    if (!hit) {
      return {
        ok: false,
        success: false,
        error: 'HOMEWORK_NOT_FOUND',
        message: `Homework card "${reqId}" was not found on ${student.name}.`,
        candidates: beforeList.map(h => ({ homeworkId: h.id, task: h.task }))
      };
    }

    const deletedTitle = String(hit.task || '');
    if (typeof root.deleteStudentHomeworkItem === 'function') {
      root.deleteStudentHomeworkItem(student.id, reqId);
    }
    if (typeof root.pushStudentToCloud === 'function') {
      await root.pushStudentToCloud(student);
    }
    const afterList = typeof root.getStudentHomeworkList === 'function' ? root.getStudentHomeworkList(student) : [];

    return {
      ok: true,
      success: true,
      deletedHomeworkId: reqId,
      remainingCount: afterList.length,
      data: sanitizeAiSafePayload({
        studentId: student.id,
        studentName: student.name,
        deletedHomeworkId: reqId,
        deletedTitle,
        remainingCount: afterList.length,
        remainingHomeworkIds: afterList.map(h => h.id)
      }),
      focusTarget: { view: 'student', studentId: student.id, subTab: 'homework' },
      message: isHe
        ? `נמחקה משימת שיעורי הבית "${deletedTitle}" עבור ${student.name} (נותרו ${afterList.length}).`
        : `Deleted homework "${deletedTitle}" for ${student.name} (${afterList.length} remaining).`
    };
  }

  async function execSaveAgentRule(args) {
    const a = args || {};
    const isHe = isHebrewUi();
    const ruleText = scrubPiiText(String(a.ruleText || a.rule || '').replace(/\s+/g, ' ').trim().slice(0, 500));
    if (!ruleText) {
      return { ok: false, success: false, error: 'EMPTY_RULE_TEXT', message: 'ruleText is required.' };
    }

    let scope = String(a.scope || 'global').toLowerCase().trim() === 'student' ? 'student' : 'global';
    let targetStudent = null;
    if (a.studentNameOrId) {
      const res = resolveStudentStrict(a.studentNameOrId);
      if (res.ambiguous) {
        return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: res.candidates };
      }
      if (!res.student) {
        return { ok: false, success: false, error: 'STUDENT_NOT_FOUND', candidates: res.candidates };
      }
      targetStudent = res.student;
      scope = 'student';
    } else if (scope === 'student') {
      return { ok: false, success: false, error: 'MISSING_STUDENT_FOR_RULE', message: 'studentNameOrId is required when scope is "student".' };
    }

    let savedRule = null;
    if (isLiveCloudAuthenticated()) {
      try {
        const res = await root.apiFetch('/api/agent-rules', {
          method: 'POST',
          body: JSON.stringify({
            scope,
            studentId: targetStudent ? targetStudent.id : null,
            ruleText,
            enabled: true
          })
        });
        if (!res || !res.ok || !res.rule) {
          return { ok: false, success: false, error: (res && res.error) || 'SAVE_RULE_FAILED' };
        }
        savedRule = res.rule;
      } catch (err) {
        return { ok: false, success: false, error: (err && err.message) || 'Failed to save rule to D1.' };
      }
    } else {
      const nowIso = new Date().toISOString();
      savedRule = {
        id: 'arule_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        scope,
        studentId: targetStudent ? targetStudent.id : null,
        studentName: targetStudent ? targetStudent.name : '',
        ruleText,
        enabled: true,
        createdAt: nowIso,
        updatedAt: nowIso
      };
    }

    const current = getCachedPersonalRules().filter(r =>
      r &&
      r.id !== savedRule.id &&
      !(r.scope === savedRule.scope && String(r.studentId || '') === String(savedRule.studentId || '') && String(r.ruleText || '').toLowerCase() === ruleText.toLowerCase())
    );
    persistPersonalRulesCache([savedRule, ...current]);
    renderAgentPersonalRulesDrawer();

    return {
      ok: true,
      success: true,
      rule: savedRule,
      data: { rule: savedRule, confirmation: 'Rule saved.' },
      message: isHe ? `הכלל נשמר: "${ruleText}"` : `Rule saved: "${ruleText}"`
    };
  }

  async function execDeleteAgentRule(args) {
    const a = args || {};
    const isHe = isHebrewUi();
    const list = getCachedPersonalRules();
    const reqId = String(a.ruleId || a.id || '').trim();
    const textMatch = String(a.ruleTextMatch || '').trim().toLowerCase();

    let target = null;
    if (reqId) {
      target = list.find(r => r && String(r.id) === reqId) || null;
    } else if (textMatch) {
      const matches = list.filter(r => r && String(r.ruleText || '').toLowerCase().includes(textMatch));
      if (matches.length > 1) {
        return { ok: false, success: false, error: 'AMBIGUOUS_RULE', candidates: matches };
      }
      target = matches[0] || null;
    }

    if (!target) {
      return { ok: false, success: false, error: 'RULE_NOT_FOUND', candidates: list };
    }

    if (isLiveCloudAuthenticated()) {
      try {
        const res = await root.apiFetch('/api/agent-rules?id=' + encodeURIComponent(target.id), { method: 'DELETE' });
        if (!res || !res.ok) {
          return { ok: false, success: false, error: (res && res.error) || 'DELETE_RULE_FAILED' };
        }
      } catch (err) {
        return { ok: false, success: false, error: (err && err.message) || 'Failed to delete personal rule.' };
      }
    }

    persistPersonalRulesCache(list.filter(r => r && String(r.id) !== String(target.id)));
    renderAgentPersonalRulesDrawer();

    return {
      ok: true,
      success: true,
      deletedRuleId: target.id,
      data: { deletedRuleId: target.id, deletedRuleText: target.ruleText },
      message: isHe ? `הכלל הוסר: "${target.ruleText}"` : `Rule deleted: "${target.ruleText}"`
    };
  }

  // Guardrailed multi-slot check for cancel_lesson & record_session_recap
  function findDistinctSlotsForStudentOnDate(student, targetDate) {
    if (!student || !targetDate) return [];
    const { sessions } = collectUnifiedStudentSessions(student, {
      projectRecurringFrom: targetDate,
      projectRecurringTo: targetDate
    });
    return sessions.filter(s => s.date === targetDate);
  }

  // =========================================================================
  // SECTION 2 & 3: 5 STRUCTURED 3-TIER TOOLBOX OPERATOR TOOLS (SHARED ACTION LAYER)
  // =========================================================================
  function deepCloneAgentSafe(val) {
    if (val === null || val === undefined) return val;
    try { return JSON.parse(JSON.stringify(val)); } catch (_) { return val; }
  }

  function captureStudentHomeworkBeforeSnapshot(student) {
    if (!student) return null;
    if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);
    return {
      homework: deepCloneAgentSafe(student.skills.homework || { task: '', assignedDate: '', completed: false }),
      homeworkItems: deepCloneAgentSafe(student.skills.homeworkItems || []),
      assignedLessons: deepCloneAgentSafe(student.skills.assignedLessons || [])
    };
  }

  function captureStudentFullUndoSnapshot(student) {
    if (!student) return null;
    const keys = [
      'name', 'nameHe', 'status', 'subject', 'shortNote', 'parshaOrDate',
      'gradeLevel', 'startDate', 'targetEndDate', 'targetDate', 'gradeOrDate',
      'lessonsCadenceCount', 'lessonsCadenceUnit', 'enrolledClassesTarget',
      'hourlyRate', 'lessonRateCents', 'lessonCurrency', 'notes', 'notesFormatting',
      'sharedNotes', 'parentMessages', 'enrolledCourseIds', 'completedTopics',
      'completedParshiot', 'skills'
    ];
    const snap = {};
    keys.forEach(k => {
      if (student[k] !== undefined) snap[k] = deepCloneAgentSafe(student[k]);
    });
    return snap;
  }

  function captureStudentCalendarUndoSnapshot(student, targetDate, sessionIdHint, timeSlotHint) {
    if (!student) return null;
    if (typeof root.ensureStudentSkills === 'function') root.ensureStudentSkills(student);
    const sessions = Array.isArray(student.sessionInstances) ? student.sessionInstances : [];
    const timeKeyFn = typeof root.normalizeSessionTimeKey === 'function'
      ? root.normalizeSessionTimeKey
      : (t => String(t || '').trim().toLowerCase());
    const targetTimeKey = timeKeyFn(timeSlotHint || '');
    const sid = String(sessionIdHint || '').trim();
    const dStr = String(targetDate || '').trim();

    let matchedRow = null;
    if (sid) {
      matchedRow = sessions.find(r => r && (String(r.id) === sid || String(r.series_schedule_id || '') === sid)) || null;
    }
    if (!matchedRow && dStr && targetTimeKey) {
      matchedRow = sessions.find(r => r && String(r.session_date || r.date || '') === dStr && timeKeyFn(r.start_time || r.time || '') === targetTimeKey) || null;
    }
    if (!matchedRow && dStr && !targetTimeKey && !sid) {
      const sameDay = sessions.filter(r => r && String(r.session_date || r.date || '') === dStr);
      if (sameDay.length === 1) matchedRow = sameDay[0];
    }

    return {
      beforeSessionRow: matchedRow ? deepCloneAgentSafe(matchedRow) : null,
      beforeSchedule: deepCloneAgentSafe(student.schedule || []),
      beforeSessionInstances: deepCloneAgentSafe(sessions),
      beforeSkillsContinuity: {
        lastTaught: (student.skills && student.skills.lastTaught) || '',
        lastTaughtAt: (student.skills && student.skills.lastTaughtAt) || '',
        nextToTeach: (student.skills && student.skills.nextToTeach) || ''
      },
      beforeCompletedTopics: deepCloneAgentSafe(student.completedTopics || {}),
      beforeNotes: student.notes || ''
    };
  }

  function emitAgentReadFocus(res) {
    if (!res || res.ok === false || !res.focusTarget) return res;
    if (root.TP_OPERATOR_WORKSPACE && typeof root.TP_OPERATOR_WORKSPACE.notifyAgentFocusTarget === 'function') {
      root.TP_OPERATOR_WORKSPACE.notifyAgentFocusTarget(res.focusTarget);
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent('tp:agent-focus', { detail: { focusTarget: res.focusTarget } }));
      } catch (_) {}
    }
    return res;
  }

  async function execUpdateLessonBlocks(args, turnId) {
    const a = args || {};
    const isHe = isHebrewUi();
    if (!root.TP_SHARED_ACTIONS || typeof root.TP_SHARED_ACTIONS.executeTutorPilotAction !== 'function') {
      return { ok: false, success: false, error: 'SHARED_ACTION_LAYER_UNAVAILABLE' };
    }
    const res = await root.TP_SHARED_ACTIONS.executeTutorPilotAction('lesson.update_blocks', {
      courseIdOrName: a.courseIdOrName || a.courseId || '',
      lessonIdOrTitle: a.lessonIdOrTitle || a.lessonId || '',
      sectionId: a.sectionId || '',
      style: a.style || null,
      lessonStyle: a.lessonStyle || null,
      operations: Array.isArray(a.operations) ? a.operations : [],
      addBlocks: Array.isArray(a.addBlocks) ? a.addBlocks : [],
      sectionUpdates: Array.isArray(a.sectionUpdates) ? a.sectionUpdates : []
    }, { source: 'agent', turnId });

    if (!res || !res.ok) {
      return sanitizeAiSafePayload({
        ok: false,
        success: false,
        error: (res && res.error) || 'UPDATE_LESSON_BLOCKS_FAILED',
        candidates: (res && res.candidates) || []
      });
    }
    return sanitizeAiSafePayload({
      ok: true,
      success: true,
      data: res.data,
      focusTarget: res.focusTarget,
      undoDescriptor: res.undoDescriptor ? { entityKind: res.undoDescriptor.entityKind, lessonId: res.undoDescriptor.lessonId } : null,
      message: isHe
        ? `עודכנו הבלוקים והעיצוב של "${res.data.lessonTitle}".`
        : `Updated blocks and layout on "${res.data.lessonTitle}".`
    });
  }

  async function execUpdateGoalBlocks(args, turnId) {
    const a = args || {};
    const isHe = isHebrewUi();
    if (!root.TP_SHARED_ACTIONS || typeof root.TP_SHARED_ACTIONS.executeTutorPilotAction !== 'function') {
      return { ok: false, success: false, error: 'SHARED_ACTION_LAYER_UNAVAILABLE' };
    }
    const res = await root.TP_SHARED_ACTIONS.executeTutorPilotAction('goal.update_blocks', {
      studentNameOrId: a.studentNameOrId || a.studentId || '',
      goalIdOrTitle: a.goalIdOrTitle || a.goalId || '',
      createIfMissing: Boolean(a.createIfMissing),
      mode: a.mode || 'append',
      removeBlockId: a.removeBlockId || '',
      goalTitle: a.goalTitle || '',
      style: a.style || null,
      blocks: Array.isArray(a.blocks) ? a.blocks : []
    }, { source: 'agent', turnId });

    if (!res || !res.ok) {
      return sanitizeAiSafePayload({
        ok: false,
        success: false,
        error: (res && res.error) || 'UPDATE_GOAL_BLOCKS_FAILED',
        candidates: (res && res.candidates) || []
      });
    }
    return sanitizeAiSafePayload({
      ok: true,
      success: true,
      data: res.data,
      focusTarget: res.focusTarget,
      message: isHe
        ? `עודכנו בלוקי הלמידה של היעד "${res.data.goalTitle}" עבור ${res.data.studentName}.`
        : `Updated study blocks on goal "${res.data.goalTitle}" for ${res.data.studentName}.`
    });
  }

  async function execUpdateHomeworkFormatting(args, turnId) {
    const a = args || {};
    const isHe = isHebrewUi();
    if (!root.TP_SHARED_ACTIONS || typeof root.TP_SHARED_ACTIONS.executeTutorPilotAction !== 'function') {
      return { ok: false, success: false, error: 'SHARED_ACTION_LAYER_UNAVAILABLE' };
    }
    const res = await root.TP_SHARED_ACTIONS.executeTutorPilotAction('homework.update_formatting', {
      studentNameOrId: a.studentNameOrId || a.studentId || '',
      homeworkId: a.homeworkId || '',
      taskText: a.taskText,
      formatting: a.formatting || {
        heading: a.heading,
        listStyle: a.listStyle,
        calloutTip: a.calloutTip,
        icon: a.icon,
        dir: a.dir,
        spacing: a.spacing
      },
      checklist: a.checklist,
      confidenceCheckIn: a.confidenceCheckIn,
      requestAudioSubmission: a.requestAudioSubmission,
      linkCards: a.linkCards
    }, { source: 'agent', turnId });

    if (!res || !res.ok) {
      return sanitizeAiSafePayload({
        ok: false,
        success: false,
        error: (res && res.error) || 'UPDATE_HOMEWORK_FORMATTING_FAILED',
        candidates: (res && res.candidates) || []
      });
    }
    return sanitizeAiSafePayload({
      ok: true,
      success: true,
      data: res.data,
      focusTarget: res.focusTarget,
      message: isHe
        ? `עודכן עיצוב ומבנה שיעורי הבית עבור ${res.data.studentName}.`
        : `Updated homework structure and formatting for ${res.data.studentName}.`
    });
  }

  async function execUpdateNoteFormatting(args, turnId) {
    const a = args || {};
    const isHe = isHebrewUi();
    if (!root.TP_SHARED_ACTIONS || typeof root.TP_SHARED_ACTIONS.executeTutorPilotAction !== 'function') {
      return { ok: false, success: false, error: 'SHARED_ACTION_LAYER_UNAVAILABLE' };
    }
    const target = String(a.target || 'shared').toLowerCase() === 'private' ? 'private' : 'shared';
    const actionType = (target === 'shared' && !a.noteId && a.createNew !== false && a.text)
      ? 'shared_note.add'
      : 'shared_note.update_formatting';

    const res = await root.TP_SHARED_ACTIONS.executeTutorPilotAction(actionType, {
      studentNameOrId: a.studentNameOrId || a.studentId || '',
      target,
      noteId: a.noteId || '',
      text: a.text,
      append: Boolean(a.append),
      pinned: a.pinned,
      sizePreset: a.sizePreset,
      dir: a.dir,
      callout: a.callout,
      links: a.links
    }, { source: 'agent', turnId });

    if (!res || !res.ok) {
      return sanitizeAiSafePayload({
        ok: false,
        success: false,
        error: (res && res.error) || 'UPDATE_NOTE_FORMATTING_FAILED',
        candidates: (res && res.candidates) || []
      });
    }
    return sanitizeAiSafePayload({
      ok: true,
      success: true,
      data: res.data,
      focusTarget: res.focusTarget,
      message: isHe
        ? `עודכנה ההערה עבור ${res.data.studentName}.`
        : `Updated ${target === 'private' ? 'private teacher note' : 'shared student note'} for ${res.data.studentName}.`
    });
  }

  async function execDraftParentOutreach(args, turnId) {
    const a = args || {};
    const isHe = isHebrewUi();
    if (!root.TP_SHARED_ACTIONS || typeof root.TP_SHARED_ACTIONS.executeTutorPilotAction !== 'function') {
      return { ok: false, success: false, error: 'SHARED_ACTION_LAYER_UNAVAILABLE' };
    }
    const res = await root.TP_SHARED_ACTIONS.executeTutorPilotAction('parent_message.draft', {
      studentNameOrId: a.studentNameOrId || a.studentId || '',
      template: a.template || 'progress_update',
      tone: a.tone || 'standard',
      customText: a.customText || '',
      existingText: a.existingText || '',
      postToPortal: Boolean(a.postToPortal)
    }, { source: 'agent', turnId });

    if (!res || !res.ok) {
      return sanitizeAiSafePayload({
        ok: false,
        success: false,
        error: (res && res.error) || 'DRAFT_OUTREACH_FAILED',
        candidates: (res && res.candidates) || []
      });
    }
    return sanitizeAiSafePayload({
      ok: true,
      success: true,
      data: res.data,
      focusTarget: res.focusTarget,
      message: res.data.postedToPortal
        ? (isHe ? `ההודעה פורסמה בפורטל עבור ${res.data.studentName}.` : `Posted message to portal for ${res.data.studentName}.`)
        : (isHe ? `הוכנה טיוטת הודעה נקייה עבור ${res.data.studentName}.` : `Prepared clean plain-text outreach draft for ${res.data.studentName}.`)
    });
  }

  // =========================================================================
  // UNIFIED TOOL DISPATCHER (SYNC COMPATIBLE + AWAITED ASYNC CLOUD VERIFICATION)
  // =========================================================================
  async function executeAiToolCallAsync(functionCall, turnCtx) {
    if (!functionCall || !functionCall.name) {
      return { ok: false, success: false, error: 'INVALID_TOOL_CALL' };
    }
    const name = String(functionCall.name).trim();
    const args = (functionCall.args && typeof functionCall.args === 'object') ? functionCall.args : {};
    const turnId = (turnCtx && turnCtx.turnId) ? String(turnCtx.turnId) : '';

    // 1. Read Tools (with Auto-Follow Live Focus emission)
    if (name === 'query_lessons_and_billing') return emitAgentReadFocus(await execQueryLessonsAndBilling(args, turnCtx));
    if (name === 'get_student_detail') return emitAgentReadFocus(await execGetStudentDetail(args, turnCtx));
    if (name === 'get_course_structure') return emitAgentReadFocus(execGetCourseStructure(args));
    if (name === 'get_calendar_range') return emitAgentReadFocus(await execGetCalendarRange(args, turnCtx));
    if (name === 'get_tutor_settings_summary') return execGetTutorSettingsSummary();

    // 2. New Write, Rule & Section 2 Toolbox Tools (100% Reversible via Shared Action Layer)
    if (name === 'record_student_payment') {
      const preStu = resolveStudentStrict(args.studentNameOrId).student;
      const beforePaySnap = preStu ? deepCloneAgentSafe(preStu.recentPayments || []) : [];
      const r = await execRecordStudentPayment(args);
      if (r && r.ok && root.TP_SHARED_ACTIONS) {
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('billing.record_payment', {
          source: 'agent',
          turnId,
          focusTarget: r.focusTarget,
          data: r.data,
          undoDescriptor: (r.data && r.data.studentId && r.paymentId) ? {
            entityKind: 'payment_recorded',
            studentId: r.data.studentId,
            paymentId: r.paymentId,
            beforePaymentsSnapshot: beforePaySnap
          } : null
        });
      }
      return r;
    }
    if (name === 'update_homework') {
      const preStu = resolveStudentStrict(args.studentNameOrId).student;
      const beforeHw = captureStudentHomeworkBeforeSnapshot(preStu);
      const r = await execUpdateHomework(args);
      if (r && r.ok && root.TP_SHARED_ACTIONS) {
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('homework.update', {
          source: 'agent',
          turnId,
          focusTarget: r.focusTarget,
          data: r.data,
          undoDescriptor: (preStu && beforeHw) ? {
            entityKind: 'student_homework',
            studentId: preStu.id,
            homeworkId: r.homeworkId || '',
            beforeSnapshot: beforeHw
          } : null
        });
      }
      return r;
    }
    if (name === 'delete_homework') {
      const preStu = resolveStudentStrict(args.studentNameOrId).student;
      const beforeHw = captureStudentHomeworkBeforeSnapshot(preStu);
      const r = await execDeleteHomework(args);
      if (r && r.ok && root.TP_SHARED_ACTIONS) {
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('homework.delete', {
          source: 'agent',
          turnId,
          focusTarget: r.focusTarget,
          data: r.data,
          undoDescriptor: (preStu && beforeHw) ? {
            entityKind: 'student_homework',
            studentId: preStu.id,
            homeworkId: r.deletedHomeworkId || '',
            beforeSnapshot: beforeHw
          } : null
        });
      }
      return r;
    }
    if (name === 'save_agent_rule') {
      const beforeRules = deepCloneAgentSafe(getCachedPersonalRules());
      const r = await execSaveAgentRule(args);
      if (r && r.ok && r.rule && root.TP_SHARED_ACTIONS) {
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('agent_rule.save', {
          source: 'agent',
          turnId,
          data: r.data,
          undoDescriptor: {
            entityKind: 'agent_rule_saved',
            ruleId: r.rule.id,
            beforeRules
          }
        });
      }
      return r;
    }
    if (name === 'delete_agent_rule') {
      const beforeRules = deepCloneAgentSafe(getCachedPersonalRules());
      const r = await execDeleteAgentRule(args);
      if (r && r.ok && r.deletedRuleId && root.TP_SHARED_ACTIONS) {
        const deletedRule = beforeRules.find(x => x && String(x.id) === String(r.deletedRuleId)) || null;
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('agent_rule.delete', {
          source: 'agent',
          turnId,
          data: r.data,
          undoDescriptor: {
            entityKind: 'agent_rule_deleted',
            deletedRule,
            beforeRules
          }
        });
      }
      return r;
    }
    if (name === 'update_lesson_blocks') return execUpdateLessonBlocks(args, turnId);
    if (name === 'update_goal_blocks') return execUpdateGoalBlocks(args, turnId);
    if (name === 'update_homework_formatting') return execUpdateHomeworkFormatting(args, turnId);
    if (name === 'update_note_formatting') return execUpdateNoteFormatting(args, turnId);
    if (name === 'draft_parent_outreach') return execDraftParentOutreach(args, turnId);

    // 3. Upgraded Homework Assignment with Hard JS Guardrail, Awaited Cloud Sync & Undo Snapshot
    if (name === 'assign_student_homework') {
      const preStu = resolveStudentStrict(args.studentNameOrId).student ||
        (typeof root.findStudentFlexible === 'function' ? root.findStudentFlexible(args.studentNameOrId) : null);
      const beforeHw = captureStudentHomeworkBeforeSnapshot(preStu);
      const res = execAssignStudentHomeworkSyncCore(args);
      if (res.ok && res.student && typeof root.pushStudentToCloud === 'function') {
        await root.pushStudentToCloud(res.student);
      }
      const { student: targetStu, ...cleanRes } = res;
      const sanitized = sanitizeAiSafePayload(cleanRes);
      if (sanitized && sanitized.ok && !sanitized.needsClarification && root.TP_SHARED_ACTIONS) {
        const stuId = (targetStu && targetStu.id) || (preStu && preStu.id) || '';
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('homework.assign', {
          source: 'agent',
          turnId,
          focusTarget: sanitized.focusTarget,
          data: sanitized.data,
          undoDescriptor: (stuId && beforeHw) ? {
            entityKind: 'student_homework',
            studentId: stuId,
            beforeSnapshot: beforeHw
          } : null
        });
      }
      return sanitized;
    }

    // 4. Upgraded Calendar & Recap Guardrails + Awaited Cloud Sync + Reversible Session Snapshots
    if (name === 'record_session_recap') {
      const rawOutcome = String(args.outcome || '').trim().toLowerCase().replace(/-/g, '_');
      if (rawOutcome === 'scheduled') {
        return {
          ok: false,
          success: false,
          error: 'INVALID_OUTCOME_SCHEDULED',
          message: 'Outcome cannot be "scheduled" on record_session_recap. Valid outcomes are strictly: completed, canceled, late_canceled, no_show. Use schedule_lesson to schedule a future class.'
        };
      }
      const stuLookup = resolveStudentStrict(args.studentNameOrId);
      if (stuLookup.ambiguous) {
        return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: stuLookup.candidates };
      }
      const cal = root.TP_AGENT_RULEBOOK ? root.TP_AGENT_RULEBOOK.buildLocalReferenceCalendar() : { todayYmd: new Date().toISOString().slice(0, 10) };
      const tDate = String(args.date || cal.todayYmd).trim();
      const explicitSlotId = String(args.lessonId || args.sessionId || '').trim();
      const explicitTime = String(args.timeSlot || args.startTime || '').trim();
      if (stuLookup.student) {
        const hasExplicitSlot = Boolean(explicitSlotId || explicitTime);
        if (!hasExplicitSlot) {
          const daySlots = findDistinctSlotsForStudentOnDate(stuLookup.student, tDate);
          if (daySlots.length >= 2) {
            return {
              ok: false,
              success: false,
              error: 'MULTIPLE_SLOTS_ON_DATE',
              message: `${stuLookup.student.name} has ${daySlots.length} lesson slots on ${tDate}. Pass exact timeSlot or lessonId.`,
              candidates: daySlots.map(sl => ({ sessionId: sl.sessionId, timeSlot: sl.timeSlot, outcome: sl.outcome }))
            };
          }
        }
      }
      const beforeCalSnap = stuLookup.student
        ? captureStudentCalendarUndoSnapshot(stuLookup.student, tDate, explicitSlotId, explicitTime)
        : null;

      const syncArgs = { ...args, lessonId: args.lessonId || args.sessionId };
      const baseRes = typeof root.executeLegacyAiToolCall === 'function'
        ? root.executeLegacyAiToolCall({ name, args: syncArgs })
        : { success: false, error: 'Legacy tool executor missing' };
      if (!baseRes || baseRes.success === false) {
        return { ok: false, success: false, error: (baseRes && baseRes.error) || 'RECAP_FAILED' };
      }
      if (isLiveCloudAuthenticated() && baseRes.studentId && typeof root.sessionRecapSyncQueueMap === 'object') {
        const pendingRecap = root.sessionRecapSyncQueueMap[String(baseRes.studentId)];
        if (pendingRecap && typeof pendingRecap.then === 'function') {
          const cloudRes = await pendingRecap;
          if (!cloudRes || cloudRes.ok === false) {
            return { ok: false, success: false, error: 'CLOUD_RECAP_SYNC_FAILED', message: 'Server failed to persist session recap.' };
          }
          const st = getAppState();
          const stuAfter = (st.students || []).find(s => s && s.id === baseRes.studentId);
          if (stuAfter && stuAfter.ledger) {
            baseRes.lessonsTaught = stuAfter.ledger.lessonsTaught || 0;
            baseRes.balanceOwedCents = stuAfter.ledger.balanceOwedCents || 0;
          }
          if (cloudRes.session && cloudRes.session.id) {
            baseRes.sessionId = cloudRes.session.id;
          }
        }
      }
      const focusObj = { view: 'calendar', dateStr: baseRes.sessionDate || tDate, studentId: baseRes.studentId || '', sessionId: baseRes.sessionId || '' };
      if (root.TP_SHARED_ACTIONS && beforeCalSnap && baseRes.studentId) {
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('calendar.record_recap', {
          source: 'agent',
          turnId,
          focusTarget: focusObj,
          data: { studentId: baseRes.studentId, sessionId: baseRes.sessionId, sessionDate: baseRes.sessionDate || tDate },
          undoDescriptor: {
            entityKind: 'calendar_session_mutation',
            mutationKind: 'recap',
            studentId: baseRes.studentId,
            targetDate: baseRes.sessionDate || tDate,
            afterSessionId: String(baseRes.sessionId || explicitSlotId || ''),
            ...beforeCalSnap
          }
        });
      }
      return sanitizeAiSafePayload({
        ok: true,
        ...baseRes,
        data: {
          studentId: baseRes.studentId,
          sessionId: baseRes.sessionId,
          sessionDate: baseRes.sessionDate,
          timeSlot: baseRes.timeSlot,
          outcome: baseRes.outcome,
          lessonsTaught: baseRes.lessonsTaught,
          chargeCents: baseRes.chargeCents,
          balanceOwedCents: baseRes.balanceOwedCents
        },
        focusTarget: focusObj
      });
    }

    if (name === 'cancel_lesson') {
      const stuLookup = resolveStudentStrict(args.studentNameOrId);
      if (stuLookup.ambiguous) {
        return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: stuLookup.candidates };
      }
      const targetId = String(args.lessonId || args.sessionId || '').trim();
      const rawTime = String(args.timeSlot || args.startTime || '').trim();
      const targetDate = String(args.date || '').trim();
      if (stuLookup.student && targetDate && !targetId && !rawTime) {
        const daySlots = findDistinctSlotsForStudentOnDate(stuLookup.student, targetDate);
        if (daySlots.length >= 2) {
          return {
            ok: false,
            success: false,
            error: 'MULTIPLE_SLOTS_ON_DATE',
            message: `${stuLookup.student.name} has ${daySlots.length} lessons on ${targetDate}. Specify exact lessonId/sessionId or timeSlot so sibling lessons are not deleted.`,
            candidates: daySlots.map(sl => ({ sessionId: sl.sessionId, timeSlot: sl.timeSlot, outcome: sl.outcome }))
          };
        }
      }
      const beforeCalSnap = stuLookup.student
        ? captureStudentCalendarUndoSnapshot(stuLookup.student, targetDate, targetId, rawTime)
        : null;

      const syncArgs = { ...args, lessonId: targetId || args.lessonId };
      const baseRes = typeof root.executeLegacyAiToolCall === 'function'
        ? root.executeLegacyAiToolCall({ name, args: { ...syncArgs, _skipAutoCloudDelete: isLiveCloudAuthenticated() } })
        : { success: false, error: 'Legacy tool executor missing' };
      if (!baseRes || baseRes.success === false) {
        return { ok: false, success: false, error: (baseRes && baseRes.error) || 'CANCEL_LESSON_FAILED' };
      }
      const stu = stuLookup.student;
      if (isLiveCloudAuthenticated() && stu) {
        const qs = new URLSearchParams();
        qs.set('studentId', stu.id);
        if (targetDate) qs.set('sessionDate', targetDate);
        if (baseRes.removedSessionId) qs.set('sessionId', baseRes.removedSessionId);
        if (baseRes.timeSlot) qs.set('startTime', baseRes.timeSlot);
        const delCloud = await root.apiFetch('/api/sessions?' + qs.toString(), { method: 'DELETE' });
        if (delCloud && delCloud.ledger) {
          stu._localLedgerDirty = false;
          stu.ledger = delCloud.ledger;
          if (Array.isArray(delCloud.sessions)) stu.sessionInstances = delCloud.sessions;
          if (Array.isArray(delCloud.payments)) stu.recentPayments = delCloud.payments;
        }
        if (typeof root.pushStudentToCloud === 'function') {
          await root.pushStudentToCloud(stu);
        }
      }
      const postLedger = stu && typeof root.getStudentLedgerSnapshot === 'function'
        ? root.getStudentLedgerSnapshot(stu)
        : ((stu && stu.ledger) || {});
      const focusObj = { view: 'calendar', dateStr: targetDate };
      if (root.TP_SHARED_ACTIONS && stu && beforeCalSnap) {
        let resolvedBeforeRow = beforeCalSnap.beforeSessionRow;
        if (!resolvedBeforeRow && baseRes.removedSessionId) {
          resolvedBeforeRow = {
            id: baseRes.removedSessionId,
            session_date: targetDate,
            start_time: baseRes.timeSlot || rawTime || '4:30 PM',
            status: 'scheduled',
            charge_cents: 0
          };
        }
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('calendar.cancel_lesson', {
          source: 'agent',
          turnId,
          focusTarget: focusObj,
          data: { studentId: stu.id, removedSessionId: baseRes.removedSessionId || '', date: targetDate },
          undoDescriptor: {
            entityKind: 'calendar_session_mutation',
            mutationKind: 'cancel',
            studentId: stu.id,
            targetDate,
            afterSessionId: String(baseRes.removedSessionId || targetId || ''),
            ...beforeCalSnap,
            beforeSessionRow: resolvedBeforeRow
          }
        });
      }
      return sanitizeAiSafePayload({
        ok: true,
        ...baseRes,
        lessonsTaught: Number(postLedger.lessonsTaught || 0),
        balanceOwedCents: Number(postLedger.balanceOwedCents || 0),
        data: {
          studentId: stu ? stu.id : '',
          removedSessionId: baseRes.removedSessionId || '',
          date: targetDate,
          timeSlot: baseRes.timeSlot || '',
          lessonsTaught: Number(postLedger.lessonsTaught || 0),
          balanceOwedCents: Number(postLedger.balanceOwedCents || 0)
        },
        focusTarget: focusObj
      });
    }

    if (name === 'schedule_lesson') {
      const stuLookup = resolveStudentStrict(args.studentNameOrId);
      if (stuLookup.ambiguous) {
        return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: stuLookup.candidates };
      }
      const beforeCalSnap = stuLookup.student
        ? captureStudentCalendarUndoSnapshot(stuLookup.student, args.date || '', '', args.timeSlot || args.startTime || '')
        : null;
      const baseRes = typeof root.executeLegacyAiToolCall === 'function'
        ? root.executeLegacyAiToolCall({ name, args })
        : { success: false, error: 'Legacy tool executor missing' };
      if (!baseRes || baseRes.success === false) {
        return { ok: false, success: false, error: (baseRes && baseRes.error) || 'SCHEDULE_FAILED' };
      }
      const st = getAppState();
      const targetStu = stuLookup.student || (st.students || []).find(s => s && s.name === baseRes.studentName);
      if (isLiveCloudAuthenticated() && targetStu) {
        try {
          await root.apiFetch('/api/sessions', {
            method: 'POST',
            body: JSON.stringify({
              id: baseRes.lessonId,
              studentId: targetStu.id,
              sessionDate: baseRes.date,
              startTime: baseRes.timeSlot,
              topic: args.subject || 'Tutoring Session',
              status: 'scheduled'
            })
          });
        } catch (_) {}
        if (typeof root.pushStudentToCloud === 'function') {
          await root.pushStudentToCloud(targetStu);
        }
      }
      const focusObj = { view: 'calendar', dateStr: baseRes.date || '', sessionId: baseRes.lessonId || '' };
      if (root.TP_SHARED_ACTIONS && targetStu) {
        const snapToUse = beforeCalSnap || {
          beforeSessionRow: null,
          beforeSchedule: [],
          beforeSessionInstances: [],
          beforeSkillsContinuity: { lastTaught: '', lastTaughtAt: '', nextToTeach: '' },
          beforeCompletedTopics: {},
          beforeNotes: targetStu.notes || ''
        };
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('calendar.schedule_lesson', {
          source: 'agent',
          turnId,
          focusTarget: focusObj,
          data: { lessonId: baseRes.lessonId, studentId: targetStu.id, date: baseRes.date, timeSlot: baseRes.timeSlot },
          undoDescriptor: {
            entityKind: 'calendar_session_mutation',
            mutationKind: 'schedule',
            studentId: targetStu.id,
            targetDate: baseRes.date || '',
            afterSessionId: String(baseRes.lessonId || ''),
            ...snapToUse,
            // A newly scheduled slot did not previously exist under `baseRes.lessonId`
            beforeSessionRow: (snapToUse.beforeSessionRow && String(snapToUse.beforeSessionRow.id) === String(baseRes.lessonId)) ? snapToUse.beforeSessionRow : null
          }
        });
      }
      return sanitizeAiSafePayload({
        ok: true,
        ...baseRes,
        data: {
          lessonId: baseRes.lessonId,
          studentId: targetStu ? targetStu.id : '',
          studentName: baseRes.studentName,
          date: baseRes.date,
          timeSlot: baseRes.timeSlot
        },
        focusTarget: focusObj
      });
    }

    // 5. All other existing write/read tools via executeLegacyAiToolCall + awaited cloud persistence + reversible snapshots
    if (typeof root.executeLegacyAiToolCall === 'function') {
      const st = getAppState();
      const preStudentIds = new Set((Array.isArray(st.students) ? st.students : []).filter(Boolean).map(s => String(s.id)));
      const preCourseMap = new Map((Array.isArray(st.customCourses) ? st.customCourses : []).filter(Boolean).map(c => [String(c.id), deepCloneAgentSafe(c)]));
      const preTargetStu = args.studentNameOrId
        ? (resolveStudentStrict(args.studentNameOrId).student || (typeof root.findStudentFlexible === 'function' ? root.findStudentFlexible(args.studentNameOrId) : null))
        : null;
      const preStuSnap = preTargetStu ? captureStudentFullUndoSnapshot(preTargetStu) : null;

      const legRes = root.executeLegacyAiToolCall({ name, args });
      const ok = Boolean(legRes && legRes.success !== false);
      if (ok && isLiveCloudAuthenticated()) {
        if (legRes.studentId && typeof root.pushStudentToCloud === 'function') {
          const stu = (st.students || []).find(s => s && s.id === legRes.studentId);
          if (stu) await root.pushStudentToCloud(stu);
        } else if ((name === 'create_course' || name === 'create_lesson' || name === 'create_full_class') && typeof root.pushCustomCoursesToCloud === 'function') {
          await root.pushCustomCoursesToCloud();
        } else if (name === 'add_study_material' && typeof root.pushStudyMaterialsToCloud === 'function') {
          await root.pushStudyMaterialsToCloud();
        }
      }

      let legacyFocus = null;
      if (ok && root.TP_SHARED_ACTIONS) {
        if (legRes.createdCourse && legRes.createdCourse.courseId && !preCourseMap.has(String(legRes.createdCourse.courseId))) {
          legacyFocus = { view: 'course', courseId: legRes.createdCourse.courseId };
          root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry(`course.${name}`, {
            source: 'agent',
            turnId,
            focusTarget: legacyFocus,
            undoDescriptor: { entityKind: 'course_created', courseId: legRes.createdCourse.courseId }
          });
        } else if (legRes.createdLesson && legRes.createdLesson.courseId) {
          const cid = String(legRes.createdLesson.courseId);
          legacyFocus = { view: 'course', courseId: cid, lessonId: legRes.createdLesson.lessonId || '' };
          if (preCourseMap.has(cid)) {
            root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry(`course.${name}`, {
              source: 'agent',
              turnId,
              focusTarget: legacyFocus,
              undoDescriptor: { entityKind: 'course_modified', courseId: cid, beforeSnapshot: preCourseMap.get(cid) }
            });
          }
        } else if (legRes.studentId && !preStudentIds.has(String(legRes.studentId))) {
          legacyFocus = { view: 'student', studentId: legRes.studentId };
          root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry(`student.${name}`, {
            source: 'agent',
            turnId,
            focusTarget: legacyFocus,
            undoDescriptor: { entityKind: 'student_created', studentId: legRes.studentId }
          });
        } else if ((legRes.studentId || preTargetStu) && preStuSnap) {
          const sid = String(legRes.studentId || preTargetStu.id);
          legacyFocus = { view: 'student', studentId: sid };
          root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry(`student.${name}`, {
            source: 'agent',
            turnId,
            focusTarget: legacyFocus,
            undoDescriptor: { entityKind: 'student_full', studentId: sid, beforeSnapshot: preStuSnap }
          });
        }
      }

      return sanitizeAiSafePayload({
        ok,
        ...(typeof legRes === 'object' && legRes ? legRes : { data: legRes }),
        ...(legacyFocus ? { focusTarget: legacyFocus } : {})
      });
    }

    return { ok: false, success: false, error: `Unknown tool: ${name}` };
  }

  /**
   * Synchronous adapter for direct VM test callers (`sandbox.executeAiToolCall(...)`).
   * Production `runAgentConversationTurn` ALWAYS awaits `executeAiToolCallAsync`.
   */
  function executeOperatorToolSyncAdapter(functionCall) {
    if (!functionCall || !functionCall.name) return { ok: false, success: false, error: 'INVALID_TOOL_CALL' };
    const name = String(functionCall.name).trim();
    const args = (functionCall.args && typeof functionCall.args === 'object') ? functionCall.args : {};

    if (name === 'assign_student_homework') {
      const preStu = resolveStudentStrict(args.studentNameOrId).student ||
        (typeof root.findStudentFlexible === 'function' ? root.findStudentFlexible(args.studentNameOrId) : null);
      const beforeHw = captureStudentHomeworkBeforeSnapshot(preStu);
      const res = execAssignStudentHomeworkSyncCore(args);
      const { student: targetStu, ...clean } = res;
      const sanitized = sanitizeAiSafePayload(clean);
      if (sanitized && sanitized.ok && !sanitized.needsClarification && root.TP_SHARED_ACTIONS) {
        const stuId = (targetStu && targetStu.id) || (preStu && preStu.id) || '';
        root.TP_SHARED_ACTIONS.recordExternalCoreActionTelemetry('homework.assign', {
          source: 'agent',
          focusTarget: sanitized.focusTarget,
          data: sanitized.data,
          undoDescriptor: (stuId && beforeHw) ? {
            entityKind: 'student_homework',
            studentId: stuId,
            beforeSnapshot: beforeHw
          } : null
        });
      }
      return sanitized;
    }
    if (name === 'get_course_structure') return emitAgentReadFocus(execGetCourseStructure(args));
    if (name === 'get_tutor_settings_summary') return execGetTutorSettingsSummary();
    if (
      name === 'query_lessons_and_billing' ||
      name === 'get_student_detail' ||
      name === 'get_calendar_range' ||
      name === 'record_student_payment' ||
      name === 'update_homework' ||
      name === 'delete_homework' ||
      name === 'save_agent_rule' ||
      name === 'delete_agent_rule' ||
      name === 'update_lesson_blocks' ||
      name === 'update_goal_blocks' ||
      name === 'update_homework_formatting' ||
      name === 'update_note_formatting' ||
      name === 'draft_parent_outreach'
    ) {
      // Returns Promise when called directly, or resolves synchronously in async callers
      return executeAiToolCallAsync(functionCall, {});
    }
    if (name === 'cancel_lesson') {
      const stuLookup = resolveStudentStrict(args.studentNameOrId);
      if (stuLookup.ambiguous) return { ok: false, success: false, error: 'AMBIGUOUS_STUDENT', candidates: stuLookup.candidates };
      const targetId = String(args.lessonId || args.sessionId || '').trim();
      const rawTime = String(args.timeSlot || args.startTime || '').trim();
      const targetDate = String(args.date || '').trim();
      if (stuLookup.student && targetDate && !targetId && !rawTime) {
        const daySlots = findDistinctSlotsForStudentOnDate(stuLookup.student, targetDate);
        if (daySlots.length >= 2) {
          return {
            ok: false,
            success: false,
            error: 'MULTIPLE_SLOTS_ON_DATE',
            candidates: daySlots.map(sl => ({ sessionId: sl.sessionId, timeSlot: sl.timeSlot, outcome: sl.outcome }))
          };
        }
      }
    }
    if (name === 'record_session_recap' && String(args.outcome || '').trim().toLowerCase() === 'scheduled') {
      return { ok: false, success: false, error: 'INVALID_OUTCOME_SCHEDULED' };
    }
    if (typeof root.executeLegacyAiToolCall === 'function') {
      const r = root.executeLegacyAiToolCall({ name, args });
      if (r && typeof r === 'object') r.ok = r.success !== false;
      return r;
    }
    return { ok: false, success: false, error: `Unknown tool: ${name}` };
  }

  // =========================================================================
  // EXPANDED TOOL DECLARATIONS (ALL LEGACY + 10 NEW OPERATOR TOOLS)
  // =========================================================================
  function buildOperatorToolsDeclaration(baseLegacyDeclarations) {
    const legacyArr = (
      Array.isArray(baseLegacyDeclarations) &&
      baseLegacyDeclarations[0] &&
      Array.isArray(baseLegacyDeclarations[0].functionDeclarations)
    ) ? baseLegacyDeclarations[0].functionDeclarations : [];

    // Enrich assign_student_homework with pdfMode, selectedPages, and splitDays while keeping 100% of existing props
    const upgradedLegacy = legacyArr.map(decl => {
      if (!decl || decl.name !== 'assign_student_homework') return decl;
      return {
        ...decl,
        description: "Assign one or multiple Homework items onto the student's portal using real built-in resources first (Booklet Page, PDF Full/Specific Pages, Course Lesson, Course Audio Recording, Personal Goal, or Custom task). Supports multi-day splitting via splitDays or items[]. Never silently downgrades unmatched resources to Custom text.",
        parameters: {
          ...decl.parameters,
          properties: {
            ...decl.parameters.properties,
            pdfMode: { type: 'STRING', description: "Optional PDF display mode: 'all' for Full PDF or 'pages' for Specific Pages" },
            selectedPages: { type: 'ARRAY', items: { type: 'NUMBER' }, description: "Optional specific PDF page numbers when pdfMode is 'pages' (e.g. [16, 17, 18])" },
            splitDays: { type: 'NUMBER', description: 'Optional number of separate day-labeled cards (Day 1, Day 2, ...) to split the assignment across' }
          }
        }
      };
    });

    const operatorAdditions = [
      {
        name: 'query_lessons_and_billing',
        description: 'Deterministic 100% full-history analytics query across all calendar_sessions and FIFO billing ledgers. Use for lesson counts, date-range reports, double-lesson days, revenue totals, student exclusions, and checking who owes money.',
        parameters: {
          type: 'OBJECT',
          properties: {
            fromDate: { type: 'STRING', description: 'Optional start date YYYY-MM-DD' },
            toDate: { type: 'STRING', description: 'Optional end date YYYY-MM-DD' },
            fromInclusive: { type: 'BOOLEAN', description: 'Default true (>= fromDate). Pass false for strictly after (> fromDate).' },
            toInclusive: { type: 'BOOLEAN', description: 'Default true (<= toDate). Pass false for strictly before (< toDate).' },
            studentNamesOrIds: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Optional list of student names or IDs to include' },
            excludeStudentNamesOrIds: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Optional list of student names or IDs to exclude' },
            outcomes: { type: 'ARRAY', items: { type: 'STRING' }, description: "Optional filter over outcomes: 'completed', 'canceled', 'late_canceled', 'no_show', 'scheduled'" },
            paymentStatuses: { type: 'ARRAY', items: { type: 'STRING' }, description: "Optional filter over FIFO payment statuses: 'paid', 'unpaid', 'partial', 'no_charge', 'scheduled'" },
            onlyStudentsOwingMoney: { type: 'BOOLEAN', description: 'Pass true to filter strictly to students with balanceOwedCents > 0' }
          }
        }
      },
      {
        name: 'get_student_detail',
        description: 'Retrieve complete, un-truncated operational profile for a single student (excluding private contact PII/codes): full Last Taught & Next to Teach continuity, private notes, full Shared Notes, active Homework cards with IDs/attachments/practice logs, Custom Goals, course/booklet progress, and exact FIFO billing summary.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or exact student ID' }
          },
          required: ['studentNameOrId']
        }
      },
      {
        name: 'get_course_structure',
        description: 'Retrieve full course metadata, complete un-truncated lesson list, lesson sections, and full booklet page directory (pageNum and title) before planning, teaching, or assigning course/booklet homework.',
        parameters: {
          type: 'OBJECT',
          properties: {
            courseIdOrName: { type: 'STRING', description: 'Course ID or title (English or Hebrew)' }
          }
        }
      },
      {
        name: 'get_calendar_range',
        description: 'Inspect every scheduled, recurring, and saved calendar lesson slot across a date range with exact sessionId, date, timeSlot, studentId, outcome, chargeCents, and paymentStatus.',
        parameters: {
          type: 'OBJECT',
          properties: {
            fromDate: { type: 'STRING', description: 'Start date YYYY-MM-DD' },
            toDate: { type: 'STRING', description: 'End date YYYY-MM-DD' },
            studentNameOrId: { type: 'STRING', description: 'Optional student name or ID filter' },
            includeRecurringProjections: { type: 'BOOLEAN', description: 'Default true; project weekly recurring schedule slots into the range' }
          },
          required: ['fromDate', 'toDate']
        }
      },
      {
        name: 'get_tutor_settings_summary',
        description: 'Retrieve non-PII workspace operational settings including default lesson currency, default rate, default duration, and global cancellation policy (regular cancel, late cancel, and no-show fee rules).',
        parameters: {
          type: 'OBJECT',
          properties: {}
        }
      },
      {
        name: 'record_student_payment',
        description: 'Record a verified lesson payment for a student (Cash, Zelle, Venmo, CashApp, PayPal, Bank Transfer, Stripe, or Other), automatically settle oldest unpaid billable sessions first via the FIFO ledger (holding any overpayment as Credit), and return exact post-payment balances and counts.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            amountDollars: { type: 'NUMBER', description: 'Payment amount in major currency units (e.g. 120 for $120.00 or 200 for 200 ILS)' },
            amountCents: { type: 'NUMBER', description: 'Optional exact payment amount in cents (e.g. 12000 for $120.00)' },
            method: { type: 'STRING', description: "Payment method: 'zelle', 'venmo', 'cashapp', 'paypal', 'cash', 'bank_transfer', 'stripe_direct', or 'other'" },
            date: { type: 'STRING', description: 'Optional payment date YYYY-MM-DD (defaults to today)' },
            note: { type: 'STRING', description: 'Optional reference note' },
            paymentRequestId: { type: 'STRING', description: 'Optional open paymentRequestId to close' }
          },
          required: ['studentNameOrId']
        }
      },
      {
        name: 'update_homework',
        description: 'Edit an existing homework card by homeworkId (update task instructions, timer minutes, target reps/times, external URL, PDF Full vs Specific Pages, or add/remove booklet page & custom goal attachments) without modifying sibling homework cards.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            homeworkId: { type: 'STRING', description: "Exact homeworkId from get_student_detail (e.g. '__primary__' or 'hw_...')" },
            taskText: { type: 'STRING', description: 'Optional updated student-facing instructions' },
            timesTarget: { type: 'NUMBER', description: 'Optional updated target completions count' },
            minDurationMinutes: { type: 'NUMBER', description: 'Optional updated practice timer duration in minutes (0 = no timer)' },
            externalUrl: { type: 'STRING', description: 'Optional updated external link URL (pass empty string to remove)' },
            pdfMode: { type: 'STRING', description: "Optional PDF display mode: 'all' or 'pages'" },
            selectedPages: { type: 'ARRAY', items: { type: 'NUMBER' }, description: 'Optional specific PDF page numbers when pdfMode is pages' },
            courseIdOrName: { type: 'STRING', description: 'Optional course ID/title when adding booklet pages' },
            lessonIdOrTitle: { type: 'STRING', description: 'Optional lesson ID/title when adding booklet pages' },
            addBookletPageNums: { type: 'ARRAY', items: { type: 'NUMBER' }, description: 'Optional booklet page numbers to attach to this card' },
            addGoalIdOrTitle: { type: 'STRING', description: 'Optional custom goal ID or title to attach to this card' },
            removeAttachmentIds: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Optional attachment IDs to remove from this card' }
          },
          required: ['studentNameOrId']
        }
      },
      {
        name: 'delete_homework',
        description: 'Delete a single homework card by exact homeworkId without touching any other homework cards assigned to the student.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            homeworkId: { type: 'STRING', description: "Exact homeworkId from get_student_detail (e.g. '__primary__' or 'hw_...')" }
          },
          required: ['studentNameOrId', 'homeworkId']
        }
      },
      {
        name: 'save_agent_rule',
        description: 'Save a persistent Personal Tutor Rule (Layer 3 D1 memory) when the tutor teaches a lasting preference or habit (global or for a specific student). Confirm concisely with "Rule saved."',
        parameters: {
          type: 'OBJECT',
          properties: {
            ruleText: { type: 'STRING', description: 'Clear operational rule to remember across sessions' },
            scope: { type: 'STRING', description: "'global' (all students/workspace) or 'student' (scoped to one student)" },
            studentNameOrId: { type: 'STRING', description: "Required when scope is 'student'" }
          },
          required: ['ruleText']
        }
      },
      {
        name: 'delete_agent_rule',
        description: 'Delete a previously saved Personal Tutor Rule by ruleId or matching rule text.',
        parameters: {
          type: 'OBJECT',
          properties: {
            ruleId: { type: 'STRING', description: 'Exact personal rule ID (arule_...)' },
            ruleTextMatch: { type: 'STRING', description: 'Substring match if ruleId is omitted' }
          }
        }
      },
      {
        name: 'update_lesson_blocks',
        description: 'Tier 1 Heavy Toolbox control for Course Lessons: style existing sections (spacing compact/normal/airy, 2-column layout with right-column PDF Full/Specific Pages or media, collapsible accordions, font sans/serif/study, size sm/md/lg, LTR/RTL direction, teacherOnly visibility) or add rich interactive study blocks (multi_column, callout, divider, checklist, fill_blank, vocab_cards, flashcards, practice_timer, inline_pdf, image_gallery, video_embed, link_card, cross_link).',
        parameters: {
          type: 'OBJECT',
          properties: {
            courseIdOrName: { type: 'STRING', description: 'Course ID or title' },
            lessonIdOrTitle: { type: 'STRING', description: 'Lesson ID, lesson number, or lesson title' },
            sectionId: { type: 'STRING', description: 'Optional target sectionId when styling a single section directly' },
            style: { type: 'OBJECT', description: 'Optional style object ({ spacing, layoutCols, rightColumn, collapsible, defaultOpen, headingLevel, fontPreset, sizePreset, accentColor, surfacePreset, dir, icon, badges, teacherOnly })' },
            operations: {
              type: 'ARRAY',
              description: "Ordered block operations: { op: 'style_section' | 'update_section' | 'add_section' | 'add_block' | 'remove_block' | 'reorder_blocks', sectionId, type, title, name, body, data, style, teacherOnly }",
              items: { type: 'OBJECT' }
            },
            addBlocks: {
              type: 'ARRAY',
              description: 'Convenience array of rich Tier 1 blocks to append to the lesson',
              items: { type: 'OBJECT' }
            }
          },
          required: ['courseIdOrName']
        }
      },
      {
        name: 'update_goal_blocks',
        description: 'Tier 1 Heavy Toolbox control for a student Custom Goal: attach, update, or style rich study blocks (checklist, callout, vocab_cards, fill_blank, flashcards, inline_pdf with specific pages, practice_timer, multi_column, or teacherOnly cues hidden from students).',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            goalIdOrTitle: { type: 'STRING', description: 'Goal ID or title from get_student_detail' },
            createIfMissing: { type: 'BOOLEAN', description: 'Create the custom goal if not found' },
            mode: { type: 'STRING', description: "'append' (default), 'replace', or 'remove_block'" },
            removeBlockId: { type: 'STRING', description: "Block ID to remove when mode is 'remove_block'" },
            style: { type: 'OBJECT', description: 'Optional goal-level style metadata' },
            blocks: {
              type: 'ARRAY',
              description: 'Array of Tier 1 study blocks ({ id, type, title, body, data, style, teacherOnly })',
              items: { type: 'OBJECT' }
            }
          },
          required: ['studentNameOrId', 'goalIdOrTitle']
        }
      },
      {
        name: 'update_homework_formatting',
        description: 'Tier 2 Medium Toolbox control for an active Homework card: apply structured formatting (heading, bullets/numbered steps, highlighted tip callout, spacing compact/normal/airy, LTR/RTL direction), add interactive student checklists, enable student confidence check-in, or request student practice audio submission.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            homeworkId: { type: 'STRING', description: 'Exact homeworkId from get_student_detail' },
            taskText: { type: 'STRING', description: 'Optional updated plain-text homework instructions' },
            formatting: { type: 'OBJECT', description: '{ heading, listStyle ("plain"|"bullets"|"numbered"), calloutTip, icon, dir ("auto"|"ltr"|"rtl"), spacing ("compact"|"normal"|"airy") }' },
            checklist: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Optional step-by-step checkable items for the student' },
            confidenceCheckIn: { type: 'BOOLEAN', description: 'Show 3-choice confidence check-in on the student homework card' },
            requestAudioSubmission: { type: 'BOOLEAN', description: 'Prompt the student to record and submit practice audio' },
            linkCards: { type: 'ARRAY', items: { type: 'OBJECT' }, description: 'Optional [{ title, url }] resource link cards' }
          },
          required: ['studentNameOrId']
        }
      },
      {
        name: 'update_note_formatting',
        description: 'Tier 3 Simple Toolbox control for Shared Student Notes or Private Teacher Notes: create or update notes with pin-to-top, Normal/Large text size, LTR/RTL direction, Tip/Important callout styling, quick link chips, and inline bold/italic/underline/highlight/dividers.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            target: { type: 'STRING', description: "'shared' (visible to student) or 'private' (private teacher notes)" },
            noteId: { type: 'STRING', description: 'Optional existing Shared Note ID to update' },
            text: { type: 'STRING', description: 'Note text content' },
            append: { type: 'BOOLEAN', description: 'For private notes, append to existing notes instead of replacing' },
            pinned: { type: 'BOOLEAN', description: 'Pin shared note to the top of the student portal list' },
            sizePreset: { type: 'STRING', description: "'normal' or 'large'" },
            dir: { type: 'STRING', description: "'auto', 'ltr', or 'rtl'" },
            callout: { type: 'STRING', description: "'none', 'tip', or 'important'" },
            links: { type: 'ARRAY', items: { type: 'OBJECT' }, description: 'Optional [{ label, url }] quick link chips' }
          },
          required: ['studentNameOrId']
        }
      },
      {
        name: 'draft_parent_outreach',
        description: 'Tier 3 Simple Toolbox outreach generator & tone polisher: builds clean plain-text (zero markdown, zero emojis) Parent or Adult Student messages grounded strictly in verified continuity, active homework, and FIFO billing balance. Supports Progress Update, Lesson Reminder, Payment Follow-Up, and Warm/Concise tone polish.',
        parameters: {
          type: 'OBJECT',
          properties: {
            studentNameOrId: { type: 'STRING', description: 'Student name or ID' },
            template: { type: 'STRING', description: "'progress_update', 'lesson_reminder', 'payment_followup', 'polish_existing', or 'custom'" },
            tone: { type: 'STRING', description: "'standard', 'warm' (or 'warm_up'), or 'concise' (or 'shorten')" },
            customText: { type: 'STRING', description: "Custom message text when template is 'custom'" },
            existingText: { type: 'STRING', description: "Draft text to polish when template is 'polish_existing'" },
            postToPortal: { type: 'BOOLEAN', description: 'Default false (populates message draft box ready for WhatsApp/SMS/Email/Portal). Set true only when tutor explicitly asks to post to Parent/Student Portal immediately.' }
          },
          required: ['studentNameOrId']
        }
      }
    ];

    const existingNames = new Set(upgradedLegacy.map(d => d && d.name));
    const merged = [...upgradedLegacy];
    operatorAdditions.forEach(add => {
      if (!existingNames.has(add.name)) merged.push(add);
    });

    return [{ functionDeclarations: merged }];
  }

  // =========================================================================
  // PRODUCTION 5-ROUND ASYNC MULTI-STEP CONVERSATION LOOP
  // =========================================================================
  function buildCompactedChatHistory(messages) {
    const rawList = Array.isArray(messages) ? messages.slice(-CHAT_HISTORY_WINDOW) : [];
    const contents = [];
    rawList.forEach(m => {
      if (!m) return;
      const role = m.role === 'user' ? 'user' : 'model';
      let text = String(m.content || '').trim();
      if (text.length > 2600) {
        text = text.slice(0, 2600) + ' … [truncated earlier message]';
      }
      if (role === 'model' && Array.isArray(m.actionBadges) && m.actionBadges.length > 0) {
        const badgeSummary = m.actionBadges.slice(0, 5).join('; ').slice(0, 320);
        text = text ? `${text}\n[Verified Actions: ${badgeSummary}]` : `[Verified Actions: ${badgeSummary}]`;
      }
      if (!text) return;
      contents.push({
        role,
        parts: [{ text: scrubPiiText(text) }]
      });
    });
    while (contents.length > 0 && contents[0].role !== 'user') {
      contents.shift();
    }
    return contents;
  }

  async function runAgentConversationTurn(userText, options) {
    const opts = options || {};
    const st = getAppState();
    if (st.accessMode === 'read_only' && typeof root.guardTutorWriteAllowed === 'function' && !root.guardTutorWriteAllowed()) {
      st.aiIsThinking = false;
      if (typeof root.renderAiMessages === 'function') root.renderAiMessages();
      return null;
    }

    const apiKey = typeof root.getEffectiveGeminiApiKey === 'function' ? root.getEffectiveGeminiApiKey() : '';
    const taskTier = opts.taskTier || (typeof root.getAiQualityTier === 'function' ? root.getAiQualityTier() : 'standard');
    const rulebook = root.TP_AGENT_RULEBOOK;
    const router = root.TP_AGENT_ROUTER;

    const personalRules = await loadPersonalAgentRulesFromCloud();
    const leanIndex = getLeanAgentContextIndex();
    const uiContext = leanIndex.uiContext || getActiveUiContextForAgent();
    const calendar = rulebook ? rulebook.buildLocalReferenceCalendar() : null;

    const route = router
      ? router.routeAgentIntent({
          userText,
          uiContext,
          leanIndex,
          previousChapters: Array.isArray(st._lastRoutedChapters) ? st._lastRoutedChapters : []
        })
      : { activeChapterIds: ['ch5_recap', 'ch4_homework', 'ch2_calendar', 'ch7_students_outreach'], mentionedStudentIds: [], includeJudaicTools: true, usedFallback: true };

    st._lastRoutedChapters = route.activeChapterIds;

    const recentMemory = typeof root.loadAiAgentMemory === 'function' ? root.loadAiAgentMemory() : [];
    const recentMemoryText = recentMemory.length > 0
      ? recentMemory.map(it => `- [${it.date}] ${scrubPiiText(it.note)}`).join('\n')
      : '';

    const systemInstruction = rulebook
      ? rulebook.assembleDynamicSystemInstruction({
          lang: st.lang || 'en',
          calendar,
          activeChapterIds: route.activeChapterIds,
          personalRules,
          activeStudentIds: route.mentionedStudentIds,
          leanIndex,
          recentMemoryText
        })
      : 'You are My Agent inside TutorPilot.';

    const allTools = typeof root.buildGeminiToolsDeclaration === 'function'
      ? root.buildGeminiToolsDeclaration()
      : buildOperatorToolsDeclaration([]);
    const scopedTools = router
      ? router.selectToolsForRoute(route, allTools)
      : allTools;

    const baseContents = buildCompactedChatHistory(st.aiMessages);
    if (baseContents.length === 0 && userText) {
      baseContents.push({ role: 'user', parts: [{ text: scrubPiiText(userText) }] });
    }

    const turnId = generateTurnUuid();
    const turnCtx = { turnId, route, executedCalls: [] };
    const loopContents = baseContents.slice();

    let finalModelText = '';
    const actionBadges = [];
    const actionCards = [];
    let createdLessonInfo = null;
    let createdCourseInfo = null;
    let lastFocusTarget = null;

    try {
      let pendingSynthesisNeeded = false;
      const isHeStatus = isHebrewUi();
      const READ_ONLY_TOOL_NAMES = new Set([
        'query_lessons_and_billing',
        'get_student_detail',
        'get_course_structure',
        'get_calendar_range',
        'get_tutor_settings_summary'
      ]);
      const pickThinkingLevel = (stepIdx, withTools) => {
        if (!withTools) return 'minimal';
        const chapters = Array.isArray(route && route.chapters) ? route.chapters : [];
        const isDeepChapter = chapters.some(c => c === 'ch1_analytics' || c === 'ch6_courses' || c === 'ch8_styling_toolbox');
        if (stepIdx > 0) return isDeepChapter ? 'low' : 'minimal';
        if (taskTier === 'pro') return 'high';
        if (isDeepChapter) return 'medium';
        return 'low';
      };
      const formatStepStatus = (toolName) => {
        const t = String(toolName || '').toLowerCase();
        if (t === 'get_student_detail') return isHeStatus ? 'בודק תלמיד...' : 'Checking student...';
        if (t === 'get_calendar_range') return isHeStatus ? 'בודק יומן...' : 'Checking calendar...';
        if (t === 'query_lessons_and_billing') return isHeStatus ? 'בודק שיעורים וחיובים...' : 'Checking lessons & billing...';
        if (t === 'get_course_structure') return isHeStatus ? 'בודק מבנה קורס...' : 'Checking course...';
        if (t === 'get_tutor_settings_summary') return isHeStatus ? 'בודק הגדרות...' : 'Checking settings...';
        if (t.includes('homework')) return isHeStatus ? 'מעדכן שיעורי בית...' : 'Updating homework...';
        if (t.includes('lesson') || t.includes('calendar') || t.includes('recap')) return isHeStatus ? 'מעדכן יומן...' : 'Updating calendar...';
        if (t.includes('payment') || t.includes('billing')) return isHeStatus ? 'מעדכן חיוב...' : 'Updating billing...';
        if (t.includes('course') || t.includes('block')) return isHeStatus ? 'מעדכן קורס...' : 'Updating course...';
        if (t.includes('note') || t.includes('goal') || t.includes('rule')) return isHeStatus ? 'שומר עדכון...' : 'Saving update...';
        return isHeStatus ? 'חושב ומבצע...' : 'Working on it...';
      };
      const setLiveStatus = (lbl) => {
        st.aiProgressLabel = lbl || '';
        if (typeof root.renderAiMessages === 'function') {
          try { root.renderAiMessages(); } catch (_) {}
        }
      };

      const applyToolOutcome = (fc, toolResult) => {
        turnCtx.executedCalls.push({ name: fc.name, ok: Boolean(toolResult && toolResult.ok) });
        if (toolResult && toolResult.message && toolResult.ok !== false) {
          actionBadges.push(toolResult.message);
        }
        if (toolResult && Array.isArray(toolResult.actionCards)) {
          actionCards.push(...toolResult.actionCards);
        }
        if (toolResult && toolResult.createdLesson) {
          createdLessonInfo = toolResult.createdLesson;
        }
        if (toolResult && toolResult.createdCourse) {
          createdCourseInfo = toolResult.createdCourse;
        }
        if (toolResult && toolResult.focusTarget) {
          lastFocusTarget = toolResult.focusTarget;
        }
        const fnRespObj = {
          name: fc.name,
          response: {
            ok: Boolean(toolResult && toolResult.ok !== false),
            ...(toolResult && toolResult.data !== undefined ? { data: toolResult.data } : {}),
            ...(toolResult && toolResult.message ? { message: toolResult.message } : {}),
            ...(toolResult && toolResult.error ? { error: toolResult.error } : {}),
            ...(toolResult && Array.isArray(toolResult.candidates) && toolResult.candidates.length > 0 ? { candidates: toolResult.candidates } : {}),
            ...(toolResult && Array.isArray(toolResult.closestMatches) && toolResult.closestMatches.length > 0 ? { closestMatches: toolResult.closestMatches } : {}),
            ...(toolResult && toolResult.needsClarification ? { needsClarification: true } : {})
          }
        };
        if (fc.id) fnRespObj.id = fc.id;
        return { functionResponse: fnRespObj };
      };

      for (let stepIndex = 0; stepIndex < MAX_TOOL_ROUNDS; stepIndex++) {
        if (stepIndex > 0) setLiveStatus(isHeStatus ? 'מסיים...' : 'Finishing up...');
        const rawRes = await root.callGeminiApi(loopContents, apiKey, {
          systemInstruction,
          tools: scopedTools,
          rawResponse: true,
          taskTier,
          thinkingLevel: pickThinkingLevel(stepIndex, true),
          turnId,
          stepIndex
        });
        const data = rawRes && rawRes.data ? rawRes.data : rawRes;
        if (!data) {
          throw new Error('No available Gemini model supported for this API key');
        }

        const candidateContent = data.candidates && data.candidates[0] && data.candidates[0].content;
        const rawParts = Array.isArray(candidateContent && candidateContent.parts) ? candidateContent.parts : [];

        // Extract visible non-thought text ONLY (never leak internal thought parts into chat UI)
        const visibleStepText = rawParts
          .filter(p => p && !p.thought && typeof p.text === 'string' && p.text.length > 0)
          .map(p => p.text)
          .join('');

        const fnCallParts = rawParts.filter(p => p && p.functionCall);

        if (fnCallParts.length === 0) {
          if (visibleStepText) finalModelText = visibleStepText;
          pendingSynthesisNeeded = false;
          break;
        }

        // CRITICAL GEMINI 3 COMPLIANCE:
        // Append the exact unmodified `rawParts` array on the model turn so every
        // `thought`, `thoughtSignature`, and `thought_signature` field stays intact.
        loopContents.push({
          role: 'model',
          parts: rawParts
        });

        const allReadOnlyBatch = fnCallParts.length > 1 && fnCallParts.every(p => READ_ONLY_TOOL_NAMES.has(String(p.functionCall && p.functionCall.name || '')));
        const functionResponseParts = [];
        if (allReadOnlyBatch) {
          setLiveStatus(isHeStatus ? 'בודק נתונים במקביל...' : 'Checking details...');
          const parallelResults = await Promise.all(
            fnCallParts.map(p => executeAiToolCallAsync(p.functionCall, turnCtx))
          );
          for (let i = 0; i < fnCallParts.length; i++) {
            functionResponseParts.push(applyToolOutcome(fnCallParts[i].functionCall, parallelResults[i]));
          }
        } else {
          for (const part of fnCallParts) {
            const fc = part.functionCall;
            setLiveStatus(formatStepStatus(fc.name));
            const toolResult = await executeAiToolCallAsync(fc, turnCtx);
            functionResponseParts.push(applyToolOutcome(fc, toolResult));
          }
        }

        // Pair all parallel/sequential functionResponse parts in one single user content turn in exact order
        loopContents.push({
          role: 'user',
          parts: functionResponseParts
        });

        if (visibleStepText) {
          finalModelText = visibleStepText;
        }
        pendingSynthesisNeeded = true;
      }

      // If all 5 tool rounds executed function calls and we still need the final natural-language answer,
      // run the 5th continuation (stepIndex === MAX_TOOL_ROUNDS) without tools to synthesize verified outputs.
      if (pendingSynthesisNeeded) {
        try {
          setLiveStatus(isHeStatus ? 'מסיים...' : 'Finishing up...');
          const synthText = await root.callGeminiApi(loopContents, apiKey, {
            systemInstruction,
            taskTier,
            thinkingLevel: pickThinkingLevel(MAX_TOOL_ROUNDS, false),
            turnId,
            stepIndex: MAX_TOOL_ROUNDS
          });
          if (synthText && String(synthText).trim()) {
            finalModelText = String(synthText).trim();
          }
        } catch (synthErr) {
          console.warn('Final synthesis step warning:', synthErr);
        }
      }

      if (actionCards.some(c => c && c.type === 'homework')) {
        for (let i = actionCards.length - 1; i >= 0; i--) {
          if (actionCards[i] && actionCards[i].type === 'homework_suggest') actionCards.splice(i, 1);
        }
      }

      if (!finalModelText && actionBadges.length > 0) {
        finalModelText = actionBadges.join('\n');
      }

      st.aiProgressLabel = '';
      st.aiIsThinking = false;
      st.lastAgentFocusTarget = lastFocusTarget;
      const undoStack = (root.TP_SHARED_ACTIONS && typeof root.TP_SHARED_ACTIONS.getActionHistoryStack === 'function')
        ? root.TP_SHARED_ACTIONS.getActionHistoryStack()
        : [];
      const hasUndoForTurn = undoStack.some(e => e && String(e.turnId || '') === String(turnId));
      const assistantMsg = {
        role: 'model',
        content: finalModelText || (st.lang === 'he' ? 'הפעולה הושלמה בהצלחה.' : 'Operation completed.'),
        actionBadges: actionBadges.length > 0 ? actionBadges : null,
        actionCards: actionCards.length > 0 ? actionCards : null,
        createdLesson: createdLessonInfo,
        createdCourse: createdCourseInfo,
        ...(hasUndoForTurn ? { undoTurnId: turnId, undoCompleted: false } : {})
      };
      st.aiMessages.push(assistantMsg);

      if (typeof root.saveAiMessagesToStorage === 'function') root.saveAiMessagesToStorage(false);
      if (typeof root.renderAiMessages === 'function') root.renderAiMessages();
      if (typeof root.renderAllViews === 'function') root.renderAllViews();
      if (root.TP_OPERATOR_WORKSPACE && typeof root.TP_OPERATOR_WORKSPACE.updateUndoBadgeUi === 'function') {
        root.TP_OPERATOR_WORKSPACE.updateUndoBadgeUi();
      }

      return {
        ok: true,
        turnId,
        routedChapters: route.activeChapterIds,
        executedCalls: turnCtx.executedCalls,
        message: assistantMsg,
        focusTarget: lastFocusTarget
      };
    } catch (err) {
      console.error('My Agent Engine Error:', err);
      st.aiIsThinking = false;
      const errLower = String((err && err.message) || '').toLowerCase();
      const isNetErr = errLower.includes('failed to fetch') || errLower.includes('networkerror') || errLower.includes('network request failed');
      const friendlyErr = isNetErr
        ? (st.lang === 'he' ? 'חיבור אינטרנט חלש. נא ללחוץ על שלח שוב.' : 'Weak internet connection. Please tap Send again.')
        : ((st.lang === 'he' ? 'שגיאה בתקשורת עם הסוכן: ' : 'Error communicating with My Agent: ') + ((err && err.message) || 'Unknown error'));
      st.aiMessages.push({
        role: 'model',
        content: friendlyErr
      });
      if (typeof root.saveAiMessagesToStorage === 'function') root.saveAiMessagesToStorage(false);
      if (typeof root.renderAiMessages === 'function') root.renderAiMessages();
      return { ok: false, error: friendlyErr };
    }
  }

  // =========================================================================
  // "MY RULES" PERSONAL RULES SLIDE-OVER DRAWER UI CONTROLLER
  // =========================================================================
  function escapeHtmlSafe(s) {
    if (typeof root.escapeHtml === 'function') return root.escapeHtml(s);
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function updateMyRulesHeaderBadge() {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('agent-my-rules-count-badge');
    const lbl = document.getElementById('lbl-ai-btn-my-rules');
    const isHe = isHebrewUi();
    if (lbl) {
      lbl.textContent = isHe ? 'הכללים שלי' : 'My Rules';
    }
    if (!badge) return;
    const activeCount = getCachedPersonalRules().filter(r => r && r.enabled !== false).length;
    badge.textContent = String(activeCount);
    if (activeCount > 0) badge.classList.remove('hidden');
    else badge.classList.add('hidden');
  }

  function openAgentPersonalRulesDrawer() {
    if (typeof document === 'undefined') return;
    const drawer = document.getElementById('drawer-agent-personal-rules');
    if (!drawer) return;
    drawer.classList.remove('hidden');
    renderAgentPersonalRulesDrawer();
    loadPersonalAgentRulesFromCloud();
  }

  function closeAgentPersonalRulesDrawer() {
    if (typeof document === 'undefined') return;
    const drawer = document.getElementById('drawer-agent-personal-rules');
    if (!drawer) return;
    drawer.classList.add('hidden');
  }

  function onPersonalRuleScopeChange(scopeVal) {
    if (typeof document === 'undefined') return;
    const wrap = document.getElementById('agent-rule-student-select-wrap');
    if (!wrap) return;
    if (scopeVal === 'student') wrap.classList.remove('hidden');
    else wrap.classList.add('hidden');
  }

  async function submitNewPersonalAgentRule(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof document === 'undefined') return;
    const textEl = document.getElementById('input-agent-personal-rule-text');
    const scopeEl = document.getElementById('select-agent-personal-rule-scope');
    const stuEl = document.getElementById('select-agent-personal-rule-student');
    const rawText = textEl ? String(textEl.value || '').trim() : '';
    if (!rawText) {
      if (textEl) textEl.focus();
      return;
    }
    const scope = scopeEl && scopeEl.value === 'student' ? 'student' : 'global';
    const studentId = scope === 'student' && stuEl ? String(stuEl.value || '').trim() : '';
    if (scope === 'student' && !studentId) {
      if (typeof root.showToast === 'function') {
        root.showToast(isHebrewUi() ? 'נא לבחור תלמיד עבור כלל אישי זה' : 'Please select a student for this rule', true);
      }
      return;
    }

    const res = await execSaveAgentRule({
      ruleText: rawText,
      scope,
      studentNameOrId: scope === 'student' ? studentId : undefined
    });
    if (res && res.ok) {
      if (textEl) textEl.value = '';
      if (typeof root.showToast === 'function') {
        root.showToast(isHebrewUi() ? 'הכלל האישי נשמר' : 'Personal rule saved');
      }
      renderAgentPersonalRulesDrawer();
    } else if (typeof root.showToast === 'function') {
      root.showToast((res && res.error) || 'Could not save rule', true);
    }
  }

  async function togglePersonalAgentRuleEnabled(ruleId) {
    const id = String(ruleId || '').trim();
    if (!id) return;
    const list = getCachedPersonalRules();
    const hit = list.find(r => r && String(r.id) === id);
    if (!hit) return;
    const nextEnabled = hit.enabled === false;

    if (isLiveCloudAuthenticated()) {
      try {
        const res = await root.apiFetch('/api/agent-rules', {
          method: 'PATCH',
          body: JSON.stringify({ id, enabled: nextEnabled })
        });
        if (!res || !res.ok) {
          if (typeof root.showToast === 'function') root.showToast((res && res.error) || 'Failed to update rule', true);
          return;
        }
      } catch (err) {
        if (typeof root.showToast === 'function') root.showToast((err && err.message) || 'Failed to update rule', true);
        return;
      }
    }

    hit.enabled = nextEnabled;
    hit.updatedAt = new Date().toISOString();
    persistPersonalRulesCache(list.slice());
    renderAgentPersonalRulesDrawer();
  }

  async function removePersonalAgentRule(ruleId) {
    const id = String(ruleId || '').trim();
    if (!id) return;
    const res = await execDeleteAgentRule({ ruleId: id });
    if (res && res.ok) {
      if (typeof root.showToast === 'function') {
        root.showToast(isHebrewUi() ? 'הכלל הוסר' : 'Personal rule removed');
      }
    } else if (typeof root.showToast === 'function') {
      root.showToast((res && res.error) || 'Could not remove rule', true);
    }
  }

  function renderAgentPersonalRulesDrawer() {
    updateMyRulesHeaderBadge();
    if (typeof document === 'undefined') return;
    const bodyEl = document.getElementById('agent-personal-rules-drawer-body');
    const titleEl = document.getElementById('txt-agent-personal-rules-title');
    const subEl = document.getElementById('txt-agent-personal-rules-subtitle');
    if (!bodyEl) return;

    const isHe = isHebrewUi();
    const st = getAppState();
    const rules = getCachedPersonalRules();
    const students = (Array.isArray(st.students) ? st.students : []).filter(s => s && !s.archived);
    const stuNameMap = new Map(students.map(s => [String(s.id), String(s.name || '')]));

    if (titleEl) titleEl.textContent = isHe ? 'הכללים האישיים שלי' : 'My Personal Rules';
    if (subEl) {
      subEl.textContent = isHe
        ? 'הרגלים והעדפות שהסוכן שלי מיישם אוטומטית בכל שיחה.'
        : 'Teaching habits and preferences My Agent applies automatically across sessions.';
    }

    const scopeOptionsHtml = `
      <option value="global">${isHe ? 'כללי (לכל התלמידים)' : 'Global (All Students)'}</option>
      <option value="student">${isHe ? 'עבור תלמיד מסוים' : 'Specific Student'}</option>
    `;
    const studentOptionsHtml = students.map(s =>
      `<option value="${escapeHtmlSafe(s.id)}">${escapeHtmlSafe(s.name)}</option>`
    ).join('');

    const rulesListHtml = rules.length === 0
      ? `
        <div class="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-center space-y-1.5">
          <div class="text-sm font-semibold text-slate-300">${isHe ? 'עדיין לא נשמרו כללים אישיים' : 'No personal rules saved yet'}</div>
          <div class="text-xs text-slate-400 leading-relaxed">
            ${isHe
              ? 'הוסף כלל למעלה או כתוב בצ׳אט, למשל: "תמיד כתוב את שיעורי הבית של אבי בעברית" או "ברירת מחדל לטיימר תרגול 10 דקות".'
              : 'Add a rule above or tell My Agent in chat, for example: "Always write Avi\'s homework in Hebrew" or "Default practice timers to 10 minutes".'}
          </div>
        </div>
      `
      : rules.map(r => {
          const isEnabled = r.enabled !== false;
          const isStu = r.scope === 'student' && r.studentId;
          const sName = isStu ? (r.studentName || stuNameMap.get(String(r.studentId)) || r.studentId) : '';
          const scopeLabel = isStu
            ? (isHe ? `תלמיד: ${sName}` : `Student: ${sName}`)
            : (isHe ? 'כללי' : 'Global');
          return `
            <div class="rounded-2xl border ${isEnabled ? 'border-slate-700/80 bg-slate-900/80' : 'border-slate-800/70 bg-slate-950/60 opacity-65'} p-3.5 flex items-start justify-between gap-3 transition">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded-lg text-[11px] font-semibold ${isStu ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30' : 'bg-slate-800 text-slate-300 border border-slate-700'}">
                    ${escapeHtmlSafe(scopeLabel)}
                  </span>
                  <span class="text-[11px] ${isEnabled ? 'text-emerald-400' : 'text-slate-500'} font-medium">
                    ${isEnabled ? (isHe ? 'פעיל' : 'Active') : (isHe ? 'מושהה' : 'Paused')}
                  </span>
                </div>
                <p dir="auto" class="text-sm text-slate-100 leading-relaxed break-words">${escapeHtmlSafe(r.ruleText || '')}</p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onclick="togglePersonalAgentRuleEnabled('${escapeHtmlSafe(r.id)}')"
                  class="px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition ${isEnabled ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-brand-500/40 bg-brand-500/15 text-brand-400 hover:bg-brand-500/25'}"
                >
                  ${isEnabled ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'הפעל' : 'Enable')}
                </button>
                <button
                  type="button"
                  onclick="removePersonalAgentRule('${escapeHtmlSafe(r.id)}')"
                  title="${isHe ? 'מחק כלל' : 'Delete rule'}"
                  class="w-8 h-8 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 flex items-center justify-center transition"
                >
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          `;
        }).join('');

    bodyEl.innerHTML = `
      <form onsubmit="submitNewPersonalAgentRule(event)" class="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-3.5 space-y-3">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[11px] font-semibold text-slate-400 mb-1">${isHe ? 'היקף הכלל' : 'Rule Scope'}</label>
            <select
              id="select-agent-personal-rule-scope"
              onchange="onPersonalRuleScopeChange(this.value)"
              class="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
            >
              ${scopeOptionsHtml}
            </select>
          </div>
          <div id="agent-rule-student-select-wrap" class="hidden">
            <label class="block text-[11px] font-semibold text-slate-400 mb-1">${isHe ? 'תלמיד' : 'Student'}</label>
            <select
              id="select-agent-personal-rule-student"
              class="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-brand-500"
            >
              ${studentOptionsHtml}
            </select>
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-semibold text-slate-400 mb-1">${isHe ? 'הוראה קבועה לסוכן שלי' : 'Instruction for My Agent'}</label>
          <textarea
            id="input-agent-personal-rule-text"
            dir="auto"
            rows="2"
            maxlength="500"
            placeholder="${isHe ? 'למשל: הגדר תמיד טיימר של 10 דקות בשיעורי בית...' : 'e.g. Default homework practice timers to 10 minutes...'}"
            class="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 resize-none"
          ></textarea>
        </div>
        <div class="flex justify-end">
          <button
            type="submit"
            id="btn-save-agent-personal-rule"
            class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition flex items-center gap-1.5 keep-white"
          >
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>${isHe ? 'שמור כלל' : 'Save Rule'}</span>
          </button>
        </div>
      </form>
      <div class="space-y-2.5">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
          ${isHe ? `כללים שמורים (${rules.length})` : `Saved Rules (${rules.length})`}
        </div>
        <div id="agent-personal-rules-list" class="space-y-2.5">
          ${rulesListHtml}
        </div>
      </div>
    `;

    if (root.lucide && typeof root.lucide.createIcons === 'function') {
      root.lucide.createIcons();
    }
  }

  // Expose global window handlers for inline onclick/onsubmit attributes
  root.openAgentPersonalRulesDrawer = openAgentPersonalRulesDrawer;
  root.closeAgentPersonalRulesDrawer = closeAgentPersonalRulesDrawer;
  root.onPersonalRuleScopeChange = onPersonalRuleScopeChange;
  root.submitNewPersonalAgentRule = submitNewPersonalAgentRule;
  root.togglePersonalAgentRuleEnabled = togglePersonalAgentRuleEnabled;
  root.removePersonalAgentRule = removePersonalAgentRule;
  root.renderAgentPersonalRulesDrawer = renderAgentPersonalRulesDrawer;
  root.updateMyRulesHeaderBadge = updateMyRulesHeaderBadge;

  root.TP_AGENT_ENGINE = {
    MAX_TOOL_ROUNDS,
    CHAT_HISTORY_WINDOW,
    scrubPiiText,
    sanitizeAiSafePayload,
    parsePageNumbersSpec,
    resolveStudentStrict,
    resolveCourseFlexible,
    getActiveUiContextForAgent,
    getLeanAgentContextIndex,
    getCachedPersonalRules,
    persistPersonalRulesCache,
    loadPersonalAgentRulesFromCloud,
    buildOperatorToolsDeclaration,
    execQueryLessonsAndBilling,
    execGetStudentDetail,
    execGetCourseStructure,
    execGetCalendarRange,
    execGetTutorSettingsSummary,
    execRecordStudentPayment,
    execUpdateHomework,
    execDeleteHomework,
    execSaveAgentRule,
    execDeleteAgentRule,
    execUpdateLessonBlocks,
    execUpdateGoalBlocks,
    execUpdateHomeworkFormatting,
    execUpdateNoteFormatting,
    execDraftParentOutreach,
    executeAiToolCallAsync,
    executeOperatorToolSyncAdapter,
    runAgentConversationTurn,
    openAgentPersonalRulesDrawer,
    closeAgentPersonalRulesDrawer,
    renderAgentPersonalRulesDrawer
  };
  if (typeof window !== 'undefined') window.TP_AGENT_ENGINE = root.TP_AGENT_ENGINE;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
