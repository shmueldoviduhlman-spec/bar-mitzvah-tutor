/**
 * TutorPilot Operator Architecture — Section 3: Unified Split-View Workspace
 *
 * Powers the live side-by-side Operator Workspace inside `My Agent` (`#view-ai`):
 *   1. Zero-Clone Single-DOM Reparent Docking (`0` duplicate DOM IDs at all times;
 *      100% live click/edit interactivity inside the preview; zero iOS scroll locks).
 *   2. Desktop Resizable Left/Right Split (`28%..62%` chat width, RTL-aware,
 *      persisted in `localStorage`) + 1-click Collapse/Expand Live Preview toggle.
 *   3. Mobile Layout Mode (`1-Tap Chat / Live Preview Flip` vs `Top / Bottom Split`,
 *      configurable in Tutor Settings -> Preferences and My Agent header).
 *   4. Auto-Follow Live Focus + Calm Highlight Pulse on both Read and Write tools.
 *   5. Smart Context Shortcuts from Student Profile, Calendar, and Courses into `My Agent`.
 *   6. Toolbar & Per-Turn Undo UI wiring preserving typed chat draft text and scroll.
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

  const STORAGE_KEY_CHAT_PCT = 'tp_ai_chat_pane_pct';
  const STORAGE_KEY_COLLAPSED = 'tp_ai_preview_collapsed';
  const STORAGE_KEY_MOBILE_MODE = 'tp_ai_mobile_layout_mode';

  const MIN_CHAT_PCT = 28;
  const MAX_CHAT_PCT = 62;
  const DEFAULT_CHAT_PCT = 40;

  const DOCK_VIEW_TO_DOM_ID = {
    student: 'drawer-student-detail',
    students: 'view-students',
    calendar: 'view-calendar',
    course: 'view-study'
  };

  // Real DOM home comment anchors keyed by element ID
  const homeAnchors = new Map();
  // Fallback virtual parent tracking for lightweight VM test environments
  const virtualHomeRegistry = new Map();

  let activeDockedView = null; // 'student' | 'students' | 'calendar' | 'course' | null
  let activeDockedMeta = null;
  let lastFocusedDescriptor = null;
  let focusPulseTimer = null;
  let isResizingSplit = false;
  let listenersBound = false;
  let inAiClickCapture = false;

  function getAppState() {
    if (root.APP_STATE) return root.APP_STATE;
    if (typeof APP_STATE !== 'undefined') return APP_STATE;
    return { lang: 'en', students: [], customCourses: [], calendar: {} };
  }

  function isHebrewUi() {
    const st = getAppState();
    return st && st.lang === 'he';
  }

  function isRtlDocument() {
    if (typeof document !== 'undefined' && document.documentElement) {
      const dir = String(document.documentElement.getAttribute('dir') || document.documentElement.dir || '').toLowerCase();
      if (dir === 'rtl') return true;
    }
    return isHebrewUi();
  }

  function getDoc() {
    if (typeof document !== 'undefined') return document;
    if (root.document) return root.document;
    return null;
  }

  function byId(id) {
    const doc = getDoc();
    if (!doc || typeof doc.getElementById !== 'function') return null;
    return doc.getElementById(id);
  }

  function readStorage(key, fallback) {
    try {
      const ls = root.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!ls || typeof ls.getItem !== 'function') return fallback;
      const v = ls.getItem(key);
      return v !== null && v !== undefined ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      const ls = root.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!ls || typeof ls.setItem !== 'function') return;
      ls.setItem(key, String(value));
    } catch (_) {}
  }

  function clampChatPct(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return DEFAULT_CHAT_PCT;
    return Math.min(MAX_CHAT_PCT, Math.max(MIN_CHAT_PCT, Math.round(num * 10) / 10));
  }

  /**
   * Preserve typed chat draft text and chat scroll position across any layout change,
   * divider drag, mobile flip, or preview dock transition.
   */
  function captureChatInputAndScrollSnapshot() {
    const inp = byId('ai-chat-input');
    const msgBox = byId('ai-chat-messages');
    return {
      hasInput: Boolean(inp),
      value: inp && typeof inp.value === 'string' ? inp.value : null,
      selStart: inp && typeof inp.selectionStart === 'number' ? inp.selectionStart : null,
      selEnd: inp && typeof inp.selectionEnd === 'number' ? inp.selectionEnd : null,
      scrollTop: msgBox && typeof msgBox.scrollTop === 'number' ? msgBox.scrollTop : null,
      isHidden: msgBox ? (Number(msgBox.clientHeight || 0) === 0 && Number(msgBox.scrollHeight || 0) === 0) : true
    };
  }

  function restoreChatInputAndScrollSnapshot(snap) {
    if (!snap) return;
    const inp = byId('ai-chat-input');
    if (inp && snap.value !== null && inp.value !== snap.value) {
      inp.value = snap.value;
      if (snap.selStart !== null && snap.selEnd !== null && typeof inp.setSelectionRange === 'function') {
        try { inp.setSelectionRange(snap.selStart, snap.selEnd); } catch (_) {}
      }
    }
    const msgBox = byId('ai-chat-messages');
    if (msgBox && snap.scrollTop !== null && !snap.isHidden) {
      msgBox.scrollTop = snap.scrollTop;
    }
  }

  function scrollAiChatToBottom() {
    const msgBox = byId('ai-chat-messages');
    if (!msgBox) return;
    if (typeof msgBox.scrollHeight === 'number') {
      msgBox.scrollTop = msgBox.scrollHeight;
    }
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        const box2 = byId('ai-chat-messages');
        if (box2 && typeof box2.scrollHeight === 'number') {
          box2.scrollTop = box2.scrollHeight;
        }
      });
    }
  }

  // =========================================================================
  // PREFERENCES INITIALIZATION (CHAT WIDTH, COLLAPSE, MOBILE FLIP VS SPLIT)
  // =========================================================================
  function ensureOperatorPreferencesLoaded() {
    const st = getAppState();
    if (typeof st.aiChatPanePct !== 'number') {
      st.aiChatPanePct = clampChatPct(readStorage(STORAGE_KEY_CHAT_PCT, DEFAULT_CHAT_PCT));
    }
    if (typeof st.aiPreviewCollapsed !== 'boolean') {
      st.aiPreviewCollapsed = readStorage(STORAGE_KEY_COLLAPSED, '0') === '1';
    }
    if (st.aiMobileLayoutMode !== 'flip' && st.aiMobileLayoutMode !== 'split') {
      const savedMode = String(readStorage(STORAGE_KEY_MOBILE_MODE, 'flip')).toLowerCase();
      st.aiMobileLayoutMode = savedMode === 'split' ? 'split' : 'flip';
    }
    if (st.aiMobileActivePane !== 'chat' && st.aiMobileActivePane !== 'preview') {
      st.aiMobileActivePane = 'chat';
    }
    if (typeof st.aiMobilePreviewHasUnreadUpdate !== 'boolean') {
      st.aiMobilePreviewHasUnreadUpdate = false;
    }
    return st;
  }

  // =========================================================================
  // ZERO-CLONE SINGLE-DOM REPARENT DOCKING ENGINE
  // =========================================================================
  function ensureHomeAnchorForElement(el) {
    if (!el || !el.id) return;
    if (homeAnchors.has(el.id)) return;

    const doc = getDoc();
    if (el.parentNode && typeof el.parentNode.insertBefore === 'function' && doc && typeof doc.createComment === 'function') {
      const commentNode = doc.createComment('tp-operator-home:' + el.id);
      el.parentNode.insertBefore(commentNode, el);
      homeAnchors.set(el.id, commentNode);
      virtualHomeRegistry.delete(el.id);
    } else if (el.parentNode && typeof el.parentNode.insertBefore === 'function') {
      const markerObj = { nodeType: 8, data: 'tp-operator-home:' + el.id, parentNode: el.parentNode };
      el.parentNode.insertBefore(markerObj, el);
      homeAnchors.set(el.id, markerObj);
      virtualHomeRegistry.delete(el.id);
    } else if (!virtualHomeRegistry.has(el.id)) {
      virtualHomeRegistry.set(el.id, {
        originalHomeId: el._operatorParentId || 'app-main-canvas'
      });
    }
  }

  function moveElementToOperatorMount(el) {
    const mount = byId('ai-live-workspace-mount');
    if (!el || !mount) return false;
    ensureHomeAnchorForElement(el);

    if (typeof mount.appendChild === 'function' && (el.parentNode || mount.children || mount.childNodes)) {
      if (el.parentNode !== mount) {
        mount.appendChild(el);
      }
    }
    el._operatorDockedIn = 'ai-live-workspace-mount';
    mount._dockedChildId = el.id;
    mount._dockedChildRef = el;
    if (el.classList && typeof el.classList.add === 'function') {
      el.classList.add('tp-docked-in-operator');
      el.classList.remove('hidden');
    }
    return true;
  }

  function returnElementToHomeAnchor(el, shouldHideAfterUndock) {
    if (!el || !el.id) return;
    const mount = byId('ai-live-workspace-mount');
    const anchor = homeAnchors.get(el.id);

    if (anchor && anchor.parentNode && typeof anchor.parentNode.insertBefore === 'function') {
      if (el.parentNode !== anchor.parentNode || el.previousSibling !== anchor) {
        anchor.parentNode.insertBefore(el, anchor.nextSibling || null);
      }
    } else if (mount && mount._dockedChildRef === el && typeof mount.removeChild === 'function') {
      try { mount.removeChild(el); } catch (_) {}
    }

    if (mount && mount._dockedChildId === el.id) {
      mount._dockedChildId = '';
      mount._dockedChildRef = null;
    }
    el._operatorDockedIn = '';

    if (el.classList && typeof el.classList.remove === 'function') {
      el.classList.remove('tp-docked-in-operator');
      if (shouldHideAfterUndock) {
        el.classList.add('hidden');
      }
    }
  }

  function guaranteeZeroScrollLocksWhileDocked() {
    if (typeof root.unlockBackgroundScrollForStudentDrawer === 'function') {
      root.unlockBackgroundScrollForStudentDrawer();
    }
    const doc = getDoc();
    if (doc && doc.documentElement && doc.documentElement.classList) {
      doc.documentElement.classList.remove('student-drawer-open');
      doc.documentElement.classList.remove('overflow-hidden');
    }
    if (doc && doc.body && doc.body.classList) {
      doc.body.classList.remove('student-drawer-open');
      doc.body.classList.remove('overflow-hidden');
    }
  }

  /**
   * Undocks any active element from `#ai-live-workspace-mount` back to its exact
   * original home position so normal tab switching (`switchTab`) finds every
   * section in its canonical DOM parent with zero duplicate IDs.
   */
  function undockAllOperatorViews(options) {
    const opts = options || {};
    const st = getAppState();
    const targetNextTab = String(opts.nextTab || st.activeTab || '');

    st._studentDrawerDockedInAi = false;

    Object.keys(DOCK_VIEW_TO_DOM_ID).forEach(viewKey => {
      const domId = DOCK_VIEW_TO_DOM_ID[viewKey];
      const el = byId(domId);
      if (!el) return;
      const wasDocked = el._operatorDockedIn === 'ai-live-workspace-mount' ||
        (el.classList && el.classList.contains('tp-docked-in-operator'));
      if (!wasDocked && activeDockedView !== viewKey) return;

      let shouldHide = true;
      if (viewKey === 'students' && targetNextTab === 'students') shouldHide = false;
      if (viewKey === 'calendar' && targetNextTab === 'calendar') shouldHide = false;
      if (viewKey === 'course' && targetNextTab === 'study') shouldHide = false;
      if (viewKey === 'student') {
        shouldHide = true;
        if (!opts.preserveDrawerStudentId) {
          st.activeStudentDrawerId = null;
        }
      }
      returnElementToHomeAnchor(el, shouldHide);
    });

    activeDockedView = null;
    activeDockedMeta = null;
    guaranteeZeroScrollLocksWhileDocked();
    syncSplitShellClasses(targetNextTab);
  }

  function applyStudentSubTabNavigation(studentId, subTab) {
    if (!studentId) return;
    const st = getAppState();
    const student = (Array.isArray(st.students) ? st.students : []).find(s => s && String(s.id) === String(studentId));
    if (!student) return;

    const cleanSub = String(subTab || '').trim().toLowerCase();
    const isIndependent = Boolean(
      typeof root.isAdultLearnerType === 'function'
        ? root.isAdultLearnerType(student.learnerType)
        : (student.learnerType === 'adult_student' || student.learnerType === 'adult')
    );
    const portalUnlocked = isIndependent || (
      typeof root.isStudentPortalTabUnlocked === 'function'
        ? Boolean(root.isStudentPortalTabUnlocked(student))
        : true
    );

    if (cleanSub === 'homework' || cleanSub === 'goals' || cleanSub === 'shared_notes' || cleanSub === 'portal') {
      if (portalUnlocked) {
        if (typeof root.openStudentProfileView === 'function') root.openStudentProfileView(studentId, 'portal');
        const portalSec = (cleanSub === 'goals' || cleanSub === 'shared_notes') ? cleanSub : 'homework';
        if (typeof root.switchStudentDrawerPortalSubTab === 'function') {
          root.switchStudentDrawerPortalSubTab(studentId, portalSec);
        }
      } else {
        // Avoid triggering unrequested portal activation modal during automated AI focus
        if (typeof root.openStudentProfileView === 'function') root.openStudentProfileView(studentId, 'home');
      }
      return;
    }

    if (cleanSub === 'continuity' || cleanSub === 'courses' || cleanSub === 'notes' || cleanSub === 'progress' || cleanSub === 'tutor') {
      if (typeof root.openStudentProfileView === 'function') root.openStudentProfileView(studentId, 'tutor');
      const progSec = (cleanSub === 'courses' || cleanSub === 'notes') ? cleanSub : 'continuity';
      if (typeof root.switchStudentDrawerProgressSubTab === 'function') {
        root.switchStudentDrawerProgressSubTab(studentId, progSec);
      }
      return;
    }

    if (cleanSub === 'billing' || cleanSub === 'messages' || cleanSub === 'parent') {
      if (typeof root.openStudentProfileView === 'function') root.openStudentProfileView(studentId, 'parent');
      const parentSec = cleanSub === 'messages' ? 'messages' : 'billing';
      if (typeof root.switchStudentDrawerParentSubTab === 'function') {
        root.switchStudentDrawerParentSubTab(studentId, parentSec);
      }
      return;
    }

    if (cleanSub === 'settings' || cleanSub === 'profile' || cleanSub === 'contacts' || cleanSub === 'access') {
      if (typeof root.openStudentProfileView === 'function') root.openStudentProfileView(studentId, 'settings');
      const setSec = (cleanSub === 'contacts' || cleanSub === 'access') ? cleanSub : 'profile';
      if (typeof root.switchStudentDrawerSettingsSubTab === 'function') {
        root.switchStudentDrawerSettingsSubTab(studentId, setSec);
      }
      return;
    }

    if (typeof root.openStudentProfileView === 'function') {
      root.openStudentProfileView(studentId, 'home');
    } else if (typeof root.renderStudentDrawer === 'function') {
      root.renderStudentDrawer(studentId, true);
    }
  }

  function triggerFocusHighlightPulse(descriptor) {
    lastFocusedDescriptor = {
      ...(descriptor || {}),
      pulsedAt: Date.now()
    };
    const st = getAppState();
    st._lastOperatorPulseTarget = lastFocusedDescriptor;

    const mount = byId('ai-live-workspace-mount');
    if (!mount) return;

    const candidateIds = [];
    if (descriptor && descriptor.itemId) {
      candidateIds.push(
        String(descriptor.itemId),
        `studio-custom-block-${descriptor.itemId}`,
        `hw-card-${descriptor.itemId}`,
        `goal-card-${descriptor.itemId}`,
        `shared-note-card-${descriptor.itemId}`
      );
    }
    if (descriptor && descriptor.sectionId) {
      candidateIds.push(`studio-custom-block-${descriptor.sectionId}`);
    }
    if (descriptor && descriptor.subTab === 'homework') candidateIds.push('drawer-homework-builder-card');
    if (descriptor && descriptor.subTab === 'goals') candidateIds.push('drawer-custom-goals-card');
    if (descriptor && descriptor.subTab === 'billing') candidateIds.push('drawer-student-billing-card');
    if (descriptor && descriptor.subTab === 'messages') candidateIds.push('drawer-parent-messages-card', 'drawer-parent-actions-card');
    if (descriptor && descriptor.view === 'calendar' && descriptor.dateStr) candidateIds.push('calendar-day-detail-view');

    let targetEl = null;
    for (const cid of candidateIds) {
      const found = byId(cid);
      if (found) {
        targetEl = found;
        break;
      }
    }
    if (!targetEl) targetEl = mount;

    if (targetEl.classList && typeof targetEl.classList.add === 'function') {
      targetEl.classList.remove('tp-operator-focus-pulse');
      targetEl.classList.add('tp-operator-focus-pulse');
      if (focusPulseTimer && typeof clearTimeout === 'function') clearTimeout(focusPulseTimer);
      if (typeof setTimeout === 'function') {
        focusPulseTimer = setTimeout(() => {
          if (targetEl && targetEl.classList) targetEl.classList.remove('tp-operator-focus-pulse');
        }, 1800);
      }
    }

    if (targetEl !== mount && typeof targetEl.scrollIntoView === 'function') {
      try {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (_) {}
    }
  }

  /**
   * Main Zero-Clone Docking Entrypoint:
   * Moves the single live DOM container for `target.view` into `#ai-live-workspace-mount`
   * and navigates directly to the requested sub-entity.
   */
  function dockOperatorTarget(target, options) {
    const opts = options || {};
    const st = ensureOperatorPreferencesLoaded();
    const t = (target && typeof target === 'object') ? target : {};

    if (st.activeTab !== 'ai' && !opts.allowWhileInactive) {
      // Remember desired target so next time `My Agent` opens it docks automatically
      st._pendingOperatorDockTarget = { ...t };
      return false;
    }
    if (st.aiPreviewCollapsed && !opts.forceExpand) {
      st._pendingOperatorDockTarget = { ...t };
      return false;
    }
    if (opts.forceExpand && st.aiPreviewCollapsed) {
      st.aiPreviewCollapsed = false;
      writeStorage(STORAGE_KEY_COLLAPSED, '0');
    }

    const chatSnap = captureChatInputAndScrollSnapshot();
    const mount = byId('ai-live-workspace-mount');
    if (!mount) return false;

    let desiredView = String(t.view || '').toLowerCase();
    if (!DOCK_VIEW_TO_DOM_ID[desiredView]) {
      desiredView = st.activeStudentDrawerId ? 'student' : 'students';
    }

    // Resolve student fallback cleanly
    let resolvedStudentId = String(t.studentId || '').trim();
    if (desiredView === 'student') {
      const activeStudents = (Array.isArray(st.students) ? st.students : []).filter(s => s && !s.archived);
      if (!resolvedStudentId) {
        resolvedStudentId = String(
          st.activeStudentDrawerId ||
          (st.aiPinnedContext && st.aiPinnedContext.studentId) ||
          (activeStudents[0] && activeStudents[0].id) ||
          ''
        ).trim();
      }
      const exists = activeStudents.some(s => String(s.id) === resolvedStudentId) ||
        (Array.isArray(st.students) && st.students.some(s => s && String(s.id) === resolvedStudentId));
      if (!resolvedStudentId || !exists) {
        desiredView = 'students';
      }
    }

    // Return any OTHER currently docked view back to its home anchor first
    Object.keys(DOCK_VIEW_TO_DOM_ID).forEach(vk => {
      if (vk === desiredView) return;
      const otherEl = byId(DOCK_VIEW_TO_DOM_ID[vk]);
      if (!otherEl) return;
      const isOtherDocked = otherEl._operatorDockedIn === 'ai-live-workspace-mount' ||
        (otherEl.classList && otherEl.classList.contains('tp-docked-in-operator'));
      if (isOtherDocked) {
        if (vk === 'student') st._studentDrawerDockedInAi = false;
        returnElementToHomeAnchor(otherEl, true);
      }
    });

    const targetDomEl = byId(DOCK_VIEW_TO_DOM_ID[desiredView]);
    if (!targetDomEl) return false;

    moveElementToOperatorMount(targetDomEl);
    activeDockedView = desiredView;
    activeDockedMeta = { ...t, view: desiredView, studentId: resolvedStudentId };

    if (desiredView === 'student') {
      st._studentDrawerDockedInAi = true;
      st.activeStudentDrawerId = resolvedStudentId;
      st.activeStudentId = resolvedStudentId;
      guaranteeZeroScrollLocksWhileDocked();
      applyStudentSubTabNavigation(resolvedStudentId, t.subTab || '');
      guaranteeZeroScrollLocksWhileDocked();
      if (typeof root.refreshStudentDevicesAndCodes === 'function') {
        try { root.refreshStudentDevicesAndCodes(resolvedStudentId); } catch (_) {}
      }
    } else if (desiredView === 'students') {
      st._studentDrawerDockedInAi = false;
      guaranteeZeroScrollLocksWhileDocked();
      if (typeof root.renderStudents === 'function') root.renderStudents();
    } else if (desiredView === 'calendar') {
      st._studentDrawerDockedInAi = false;
      guaranteeZeroScrollLocksWhileDocked();
      if (!st.calendar || typeof st.calendar !== 'object') st.calendar = {};
      const dateStr = String(t.dateStr || '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const parts = dateStr.split('-');
        const yr = parseInt(parts[0], 10);
        const mo = parseInt(parts[1], 10) - 1;
        if (Number.isFinite(yr) && Number.isFinite(mo)) {
          st.calendar.currentYear = yr;
          st.calendar.currentMonth = mo;
        }
        if (t.openDayView !== false && typeof root.openCalendarDateView === 'function') {
          root.openCalendarDateView(dateStr, t.sessionId || null);
        } else {
          st.calendar.selectedDateStr = dateStr;
          st.calendar.isDayViewOpen = false;
          if (typeof root.renderCalendar === 'function') root.renderCalendar();
        }
      } else {
        if (typeof root.renderCalendar === 'function') root.renderCalendar();
      }
    } else if (desiredView === 'course') {
      st._studentDrawerDockedInAi = false;
      guaranteeZeroScrollLocksWhileDocked();
      if (typeof root.switchStudyCategory === 'function') root.switchStudyCategory('lessons');
      const cId = String(t.courseId || st.insideCourseId || st.activeCourseId || '').trim();
      const lId = String(t.lessonId || st.studioSelectedLessonId || '').trim();
      if (cId) {
        st.activeCourseId = cId;
        if (typeof root.openCourseClassesView === 'function') {
          root.openCourseClassesView(cId);
          if (lId && typeof root.selectStudioClass === 'function') {
            root.selectStudioClass(lId);
          }
        } else if (typeof root.renderLessonsCategoryView === 'function') {
          root.renderLessonsCategoryView();
        }
      } else {
        st.insideCourseId = null;
        if (typeof root.renderLessonsCategoryView === 'function') {
          root.renderLessonsCategoryView();
        }
      }
    }

    // Keep livePreviewContext synchronized whenever target docks
    if (desiredView === 'student') {
      st.aiLivePreviewContext = { kind: 'student', studentId: resolvedStudentId, subTab: String(t.subTab || '') };
    } else if (desiredView === 'calendar') {
      st.aiLivePreviewContext = { kind: 'calendar', dateStr: String(t.dateStr || ''), openDayView: Boolean(t.dateStr && t.openDayView !== false) };
    } else if (desiredView === 'course') {
      st.aiLivePreviewContext = { kind: 'course', courseId: String(t.courseId || ''), lessonId: String(t.lessonId || '') };
    } else {
      st.aiLivePreviewContext = { kind: 'students' };
    }

    // Mark unread update dot on Preview button if tutor is currently viewing Chat
    if (opts.fromAgent && st.aiMobileLayoutMode === 'flip' && st.aiMobileActivePane === 'chat') {
      st.aiMobilePreviewHasUnreadUpdate = true;
    }

    syncSplitShellClasses();
    renderOperatorWorkspaceChrome();
    triggerFocusHighlightPulse({ ...activeDockedMeta, itemId: t.itemId, sectionId: t.sectionId });
    restoreChatInputAndScrollSnapshot(chatSnap);

    if (root.lucide && typeof root.lucide.createIcons === 'function') {
      root.lucide.createIcons();
    }
    return true;
  }

  // =========================================================================
  // LAYOUT, RESIZER & CHROME RENDERING
  // =========================================================================
  function syncSplitShellClasses(explicitTabId) {
    const st = ensureOperatorPreferencesLoaded();
    const doc = getDoc();
    const htmlEl = doc && doc.documentElement;
    const effectiveTab = explicitTabId || st.activeTab;
    const isAiTab = effectiveTab === 'ai';
    const splitOpen = Boolean(isAiTab && !st.aiPreviewCollapsed);

    if (htmlEl && htmlEl.classList) {
      if (splitOpen) htmlEl.classList.add('ai-operator-split-open');
      else htmlEl.classList.remove('ai-operator-split-open');
    }
    if (htmlEl && htmlEl.style) {
      if (typeof htmlEl.style.setProperty === 'function') {
        htmlEl.style.setProperty('--tp-ai-chat-pane-pct', `${clampChatPct(st.aiChatPanePct)}%`);
      } else {
        htmlEl.style['--tp-ai-chat-pane-pct'] = `${clampChatPct(st.aiChatPanePct)}%`;
      }
    }

    const shell = byId('ai-split-shell');
    const chatCol = byId('ai-chat-pane-col');
    const resizer = byId('ai-split-resizer');
    const previewPane = byId('ai-live-workspace-pane');
    const flipBar = byId('ai-mobile-flip-bar');

    if (shell) {
      if ( shell.setAttribute ) {
        shell.setAttribute('data-mobile-mode', st.aiMobileLayoutMode);
        shell.setAttribute('data-mobile-pane', st.aiMobileActivePane);
        shell.setAttribute('data-preview-collapsed', st.aiPreviewCollapsed ? '1' : '0');
      }
    }
    if (chatCol && chatCol.style) {
      chatCol.style['--tp-chat-pct'] = `${clampChatPct(st.aiChatPanePct)}%`;
    }
    if (resizer && resizer.classList) {
      // Legacy drag divider stays permanently hidden in the clean 2-button My Agent | Preview layout
      resizer.classList.add('hidden');
    }
    const htmlForAiLock = doc && doc.documentElement;
    if (htmlForAiLock && htmlForAiLock.classList) {
      if (isAiTab) htmlForAiLock.classList.add('tp-ai-tab-active');
      else htmlForAiLock.classList.remove('tp-ai-tab-active');
    }
    if (previewPane && previewPane.classList) {
      if (st.aiPreviewCollapsed) previewPane.classList.add('tp-preview-collapsed');
      else previewPane.classList.remove('tp-preview-collapsed');
    }
    if (flipBar && flipBar.classList) {
      if (st.aiPreviewCollapsed || st.aiMobileLayoutMode === 'split') {
        flipBar.classList.add('tp-flip-bar-inactive');
      } else {
        flipBar.classList.remove('tp-flip-bar-inactive');
      }
    }
  }

  function ensureManualEditModeState() {
    const st = getAppState();
    if (!st.manualEditMode || typeof st.manualEditMode !== 'object') {
      st.manualEditMode = { study: false, students: false, calendar: false };
    }
    ['study', 'students', 'calendar'].forEach(k => {
      if (typeof st.manualEditMode[k] !== 'boolean') st.manualEditMode[k] = false;
    });
    return st.manualEditMode;
  }

  function syncManualEditModeClasses() {
    const modes = ensureManualEditModeState();
    const doc = getDoc();
    const htmlEl = doc && doc.documentElement;
    const isHe = isHebrewUi();

    const btnMap = {
      study: { btnId: 'btn-courses-manual-edit', lblId: 'lbl-courses-manual-edit', iconId: 'icon-courses-manual-edit' },
      students: { btnId: 'btn-students-manual-edit', lblId: 'lbl-students-manual-edit', iconId: 'icon-students-manual-edit' },
      calendar: { btnId: 'btn-calendar-manual-edit', lblId: 'lbl-calendar-manual-edit', iconId: 'icon-calendar-manual-edit' }
    };

    ['study', 'students', 'calendar'].forEach(tabKey => {
      const active = Boolean(modes[tabKey]);
      if (htmlEl && htmlEl.classList) {
        const cls = `tp-edit-mode-${tabKey}`;
        if (active) htmlEl.classList.add(cls);
        else htmlEl.classList.remove(cls);
      }
      const meta = btnMap[tabKey];
      const btn = byId(meta.btnId);
      const lbl = byId(meta.lblId);
      const iconEl = byId(meta.iconId);
      if (lbl) lbl.textContent = active ? (isHe ? 'סיום' : 'Done') : (isHe ? 'עריכה' : 'Edit');
      if (btn && btn.classList) {
        if (active) {
          btn.classList.add('tp-tab-edit-btn-active');
          btn.classList.remove('tp-tab-edit-btn-idle');
          if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-pressed', 'true');
        } else {
          btn.classList.remove('tp-tab-edit-btn-active');
          btn.classList.add('tp-tab-edit-btn-idle');
          if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-pressed', 'false');
        }
      }
      if (iconEl && typeof iconEl.setAttribute === 'function') {
        iconEl.setAttribute('data-lucide', active ? 'check' : 'pencil');
      }
    });

    if (root.lucide && typeof root.lucide.createIcons === 'function') {
      try { root.lucide.createIcons(); } catch (_) {}
    }
  }

  function toggleTabManualEditMode(tabKey, explicitState) {
    const k = String(tabKey || '').toLowerCase();
    const normKey = k === 'courses' ? 'study' : k;
    if (!['study', 'students', 'calendar'].includes(normKey)) return false;
    const modes = ensureManualEditModeState();
    const nextVal = typeof explicitState === 'boolean' ? explicitState : !modes[normKey];
    modes[normKey] = nextVal;
    syncManualEditModeClasses();
    return nextVal;
  }

  function computeCurrentUiContextLabel() {
    const st = getAppState();
    const isHe = isHebrewUi();
    if (activeDockedView === 'student' && activeDockedMeta && activeDockedMeta.studentId) {
      const stu = (Array.isArray(st.students) ? st.students : []).find(s => s && String(s.id) === String(activeDockedMeta.studentId));
      const stuName = stu ? ((isHe && stu.nameHe) ? stu.nameHe : stu.name) : (isHe ? 'תלמיד' : 'Student');
      const subMap = {
        homework: isHe ? 'שיעורי בית' : 'Homework',
        goals: isHe ? 'יעדים' : 'Goals',
        shared_notes: isHe ? 'הערות משותפות' : 'Shared Notes',
        notes: isHe ? 'הערות' : 'Notes',
        courses: isHe ? 'קורסים' : 'Courses',
        continuity: isHe ? 'רצף' : 'Continuity',
        billing: isHe ? 'תשלומים' : 'Billing',
        messages: isHe ? 'הודעות' : 'Messages',
        settings: isHe ? 'הגדרות' : 'Settings',
        profile: isHe ? 'פרופיל' : 'Profile',
        contacts: isHe ? 'אנשי קשר' : 'Contacts',
        access: isHe ? 'גישה' : 'Access'
      };
      const subRaw = String(activeDockedMeta.subTab || '').toLowerCase();
      const subLabel = subMap[subRaw] || '';
      return subLabel ? `${stuName} · ${subLabel}` : stuName;
    }
    if (activeDockedView === 'calendar') {
      const d = (activeDockedMeta && activeDockedMeta.dateStr) || (st.calendar && st.calendar.isDayViewOpen && st.calendar.selectedDateStr) || '';
      return d ? `${isHe ? 'יומן' : 'Calendar'} · ${d}` : (isHe ? 'יומן' : 'Calendar');
    }
    if (activeDockedView === 'course') {
      const cid = (activeDockedMeta && activeDockedMeta.courseId) || st.insideCourseId || st.activeCourseId || '';
      const c = cid ? (Array.isArray(st.customCourses) ? st.customCourses : []).find(x => x && String(x.id) === String(cid)) : null;
      const cName = c ? (isHe ? (c.title_he || c.title_en || c.title) : (c.title_en || c.title_he || c.title)) : '';
      const lid = (activeDockedMeta && activeDockedMeta.lessonId) || st.studioSelectedLessonId || '';
      const les = (c && lid && Array.isArray(c.lessons)) ? c.lessons.find(l => l && String(l.id) === String(lid)) : null;
      const lName = les ? (isHe ? (les.title_he || les.title_en || les.title) : (les.title_en || les.title_he || les.title)) : '';
      if (cName && lName) return `${cName} · ${lName}`;
      return cName || (isHe ? 'קורסים' : 'Courses');
    }
    return isHe ? 'תלמידים' : 'Students';
  }

  function syncLivePreviewContextFromUi() {
    const st = getAppState();
    if (st.activeTab !== 'ai') return null;

    if (activeDockedView === 'student' && st.activeStudentDrawerId) {
      const sid = String(st.activeStudentDrawerId);
      let subTab = '';
      const pvMap = (typeof root.studentProfileViewMap === 'object' && root.studentProfileViewMap) ? root.studentProfileViewMap : null;
      const pv = pvMap ? String(pvMap[sid] || 'home') : 'home';
      if (pv === 'portal' && typeof root.drawerPortalSubTabMap === 'object' && root.drawerPortalSubTabMap) {
        subTab = String(root.drawerPortalSubTabMap[sid] || 'homework');
      } else if (pv === 'tutor' && typeof root.drawerProgressSubTabMap === 'object' && root.drawerProgressSubTabMap) {
        subTab = String(root.drawerProgressSubTabMap[sid] || 'continuity');
      } else if (pv === 'parent' && typeof root.drawerParentSubTabMap === 'object' && root.drawerParentSubTabMap) {
        subTab = String(root.drawerParentSubTabMap[sid] || 'billing');
      } else if (pv === 'settings' && typeof root.drawerSettingsSubTabMap === 'object' && root.drawerSettingsSubTabMap) {
        subTab = String(root.drawerSettingsSubTabMap[sid] || 'profile');
      }
      activeDockedMeta = { view: 'student', studentId: sid, subTab };
      st.aiLivePreviewContext = { kind: 'student', studentId: sid, subTab };
    } else if (activeDockedView === 'calendar') {
      const isDayOpen = Boolean(st.calendar && st.calendar.isDayViewOpen);
      const dateStr = isDayOpen ? String((st.calendar && st.calendar.selectedDateStr) || '') : '';
      activeDockedMeta = { view: 'calendar', dateStr, openDayView: isDayOpen };
      st.aiLivePreviewContext = { kind: 'calendar', dateStr, openDayView: isDayOpen };
    } else if (activeDockedView === 'course') {
      const courseId = String(st.insideCourseId || '');
      const lessonId = courseId ? String(st.studioSelectedLessonId || '') : '';
      activeDockedMeta = { view: 'course', courseId, lessonId };
      st.aiLivePreviewContext = { kind: 'course', courseId, lessonId };
    } else {
      st.aiLivePreviewContext = { kind: 'students' };
    }

    const ctxLabel = computeCurrentUiContextLabel();
    const topLbl = byId('ai-operator-active-context-label');
    if (topLbl) topLbl.textContent = ctxLabel;
    const prevLbl = byId('ai-live-workspace-title');
    if (prevLbl) prevLbl.textContent = formatDockedBreadcrumbTitle();
    return st.aiLivePreviewContext;
  }

  function formatDockedBreadcrumbTitle() {
    const isHe = isHebrewUi();
    const lbl = computeCurrentUiContextLabel();
    return isHe ? `תצוגה: ${lbl}` : lbl;
  }

  function renderPinnedContextPill() {
    const st = getAppState();
    const bar = byId('ai-pinned-context-bar');
    if (!bar) return;
    const ctx = st.aiPinnedContext;
    if (!ctx || !ctx.kind) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }

    const isHe = isHebrewUi();
    let icon = 'sparkles';
    let label = '';
    if (ctx.kind === 'student') {
      icon = 'user';
      const stu = (Array.isArray(st.students) ? st.students : []).find(s => s && String(s.id) === String(ctx.studentId));
      const sName = stu ? ((isHe && stu.nameHe) ? stu.nameHe : stu.name) : (ctx.label || (isHe ? 'תלמיד' : 'Student'));
      label = isHe ? `מיקוד: ${sName}` : `Focused on: ${sName}`;
    } else if (ctx.kind === 'calendar') {
      icon = 'calendar';
      const d = ctx.dateStr || (isHe ? 'היום' : 'Selected Date');
      label = isHe ? `מיקוד יומן: ${d}` : `Calendar focus: ${d}`;
    } else if (ctx.kind === 'course') {
      icon = 'book-open';
      const c = (Array.isArray(st.customCourses) ? st.customCourses : []).find(x => x && String(x.id) === String(ctx.courseId));
      const cTitle = c ? (isHe ? (c.title_he || c.title_en || c.title) : (c.title_en || c.title_he || c.title)) : (ctx.label || (isHe ? 'קורס' : 'Course'));
      label = isHe ? `מיקוד קורס: ${cTitle}` : `Course focus: ${cTitle}`;
    }

    const esc = typeof root.escapeHtml === 'function'
      ? root.escapeHtml
      : (s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div id="ai-pinned-context-pill" class="inline-flex items-center gap-2 px-3 py-1 rounded-full tp-op-pill text-[11px] font-semibold max-w-full">
        <i data-lucide="${icon}" class="w-3.5 h-3.5 text-brand-400 shrink-0"></i>
        <span class="truncate">${esc(label)}</span>
        <button type="button" id="btn-clear-ai-pinned-context" onclick="clearAiPinnedContext()" class="p-0.5 rounded-full hover:bg-slate-700/50 text-slate-400 hover:text-white transition shrink-0" title="${isHe ? 'נקה מיקוד' : 'Clear focus'}">
          <i data-lucide="x" class="w-3 h-3"></i>
        </button>
      </div>
    `;
  }

  function updateUndoBadgeUi() {
    const st = getAppState();
    const isHe = isHebrewUi();
    const stack = (root.TP_SHARED_ACTIONS && typeof root.TP_SHARED_ACTIONS.getActionHistoryStack === 'function')
      ? root.TP_SHARED_ACTIONS.getActionHistoryStack()
      : (Array.isArray(st._operatorActionHistory) ? st._operatorActionHistory : []);
    const count = stack.length;

    const btn = byId('btn-ai-operator-undo');
    const countBadge = byId('ai-operator-undo-count');
    const lbl = byId('lbl-ai-btn-undo');

    if (lbl) lbl.textContent = isHe ? 'בטל' : 'Undo';
    if (countBadge) {
      countBadge.textContent = String(count);
      if (count > 0) countBadge.classList.remove('hidden');
      else countBadge.classList.add('hidden');
    }
    if (btn) {
      const readOnly = st.accessMode === 'read_only';
      const tip = count > 0
        ? (isHe ? `בטל את הפעולה האחרונה בסשן זה (${count} צעדים זמינים)` : `Undo most recent change in this session (${count} step${count === 1 ? '' : 's'} available)`)
        : (isHe ? 'אין פעולות לביטול בסשן הנוכחי (עד 30 צעדים נשמרים בסשן פעיל)' : 'Nothing to undo in this session yet (up to 30 steps tracked per active session)');
      btn.setAttribute('title', tip);
      if (count === 0 || readOnly) {
        btn.setAttribute('disabled', 'disabled');
        if (btn.classList) btn.classList.add('opacity-50', 'cursor-not-allowed');
      } else {
        btn.removeAttribute('disabled');
        if (btn.classList) btn.classList.remove('opacity-50', 'cursor-not-allowed');
      }
    }
  }

  function renderOperatorWorkspaceChrome() {
    const st = ensureOperatorPreferencesLoaded();
    const isHe = isHebrewUi();

    // 1. Live Workspace Header Breadcrumb, Top Context Label & Quick Switcher Pills
    const topCtxEl = byId('ai-operator-active-context-label');
    if (topCtxEl) topCtxEl.textContent = computeCurrentUiContextLabel();
    const titleEl = byId('ai-live-workspace-title');
    if (titleEl) titleEl.textContent = formatDockedBreadcrumbTitle();

    syncManualEditModeClasses();

    const activePillKey = (activeDockedView === 'student' || activeDockedView === 'students')
      ? 'students'
      : (activeDockedView === 'calendar' ? 'calendar' : (activeDockedView === 'course' ? 'course' : 'students'));

    ['students', 'calendar', 'course'].forEach(k => {
      const pill = byId(`btn-ai-dock-switch-${k}`);
      if (!pill || !pill.classList) return;
      if (k === activePillKey) {
        pill.classList.add('tp-op-dock-tab-active');
        pill.classList.remove('tp-op-dock-tab-idle');
      } else {
        pill.classList.remove('tp-op-dock-tab-active');
        pill.classList.add('tp-op-dock-tab-idle');
      }
    });

    // 2. Desktop Collapse / Expand Toggle Label
    const toggleLbl = byId('lbl-ai-toggle-live-preview');
    if (toggleLbl) {
      toggleLbl.textContent = st.aiPreviewCollapsed
        ? (isHe ? 'פתח תצוגה חיה' : 'Show Preview')
        : (isHe ? 'הסתר תצוגה' : 'Hide Preview');
    }

    // 3. Mobile Flip Pills & Unread Dot
    const mobChatBtn = byId('btn-ai-mobile-tab-chat');
    const mobPrevBtn = byId('btn-ai-mobile-tab-preview');
    const mobDot = byId('ai-mobile-preview-dot');
    if (mobChatBtn && mobChatBtn.classList) {
      if (st.aiMobileActivePane === 'chat') {
        mobChatBtn.classList.add('tp-op-dock-tab-active');
        mobChatBtn.classList.remove('tp-op-dock-tab-idle');
      } else {
        mobChatBtn.classList.remove('tp-op-dock-tab-active');
        mobChatBtn.classList.add('tp-op-dock-tab-idle');
      }
    }
    if (mobPrevBtn && mobPrevBtn.classList) {
      if (st.aiMobileActivePane === 'preview') {
        mobPrevBtn.classList.add('tp-op-dock-tab-active');
        mobPrevBtn.classList.remove('tp-op-dock-tab-idle');
      } else {
        mobPrevBtn.classList.remove('tp-op-dock-tab-active');
        mobPrevBtn.classList.add('tp-op-dock-tab-idle');
      }
    }
    if (mobDot && mobDot.classList) {
      if (st.aiMobilePreviewHasUnreadUpdate && st.aiMobileActivePane === 'chat') mobDot.classList.remove('hidden');
      else mobDot.classList.add('hidden');
    }

    // 4. Mobile Mode Badges (My Agent Header + Tutor Settings -> Preferences)
    const mobModeBadge = byId('lbl-ai-mobile-layout-mode');
    const settingsModeBadge = byId('lbl-settings-ai-mobile-layout');
    const modeText = st.aiMobileLayoutMode === 'split'
      ? (isHe ? 'פיצול עליון/תחתון' : 'Top / Bottom Split')
      : (isHe ? 'מעבר בלחיצה' : '1-Tap Flip');
    if (mobModeBadge) mobModeBadge.textContent = st.aiMobileLayoutMode === 'split' ? (isHe ? 'פיצול' : 'Split') : (isHe ? 'מעבר' : 'Flip');
    if (settingsModeBadge) settingsModeBadge.textContent = modeText;

    // 5. Pinned Context Pill & Undo Counter
    renderPinnedContextPill();
    updateUndoBadgeUi();
  }

  // =========================================================================
  // INTERACTIVE CONTROLS: RESIZE, COLLAPSE, MOBILE MODE, FULL-TAB JUMP
  // =========================================================================
  function setAiChatSplitPercentage(pct) {
    const st = ensureOperatorPreferencesLoaded();
    const snap = captureChatInputAndScrollSnapshot();
    const clamped = clampChatPct(pct);
    st.aiChatPanePct = clamped;
    writeStorage(STORAGE_KEY_CHAT_PCT, clamped);
    syncSplitShellClasses();
    restoreChatInputAndScrollSnapshot(snap);
    return clamped;
  }

  function toggleAiLivePreviewPane(forceState) {
    const st = ensureOperatorPreferencesLoaded();
    const snap = captureChatInputAndScrollSnapshot();
    const nextCollapsed = typeof forceState === 'boolean' ? forceState : !st.aiPreviewCollapsed;

    if (nextCollapsed) {
      undockAllOperatorViews({ nextTab: 'ai' });
      st.aiPreviewCollapsed = true;
      writeStorage(STORAGE_KEY_COLLAPSED, '1');
    } else {
      st.aiPreviewCollapsed = false;
      writeStorage(STORAGE_KEY_COLLAPSED, '0');
      const resumeTarget = st._pendingOperatorDockTarget || activeDockedMeta || resolveDefaultDockTarget();
      st._pendingOperatorDockTarget = null;
      dockOperatorTarget(resumeTarget, { forceExpand: true });
    }

    syncSplitShellClasses();
    renderOperatorWorkspaceChrome();
    restoreChatInputAndScrollSnapshot(snap);
    if (root.lucide && typeof root.lucide.createIcons === 'function') root.lucide.createIcons();
    return !st.aiPreviewCollapsed;
  }

  function toggleAiMobileLayoutMode(explicitMode) {
    const st = ensureOperatorPreferencesLoaded();
    const snap = captureChatInputAndScrollSnapshot();
    const nextMode = (explicitMode === 'split' || explicitMode === 'flip')
      ? explicitMode
      : (st.aiMobileLayoutMode === 'flip' ? 'split' : 'flip');
    st.aiMobileLayoutMode = nextMode;
    writeStorage(STORAGE_KEY_MOBILE_MODE, nextMode);
    if (nextMode === 'split') {
      st.aiMobilePreviewHasUnreadUpdate = false;
      if (st.activeTab === 'ai' && !activeDockedView && !st.aiPreviewCollapsed) {
        dockOperatorTarget(resolveDefaultDockTarget());
      }
    }
    syncSplitShellClasses();
    renderOperatorWorkspaceChrome();
    restoreChatInputAndScrollSnapshot(snap);
    return nextMode;
  }

  function switchAiMobileActivePane(paneName) {
    const st = ensureOperatorPreferencesLoaded();
    const snap = captureChatInputAndScrollSnapshot();
    st.aiMobileActivePane = paneName === 'preview' ? 'preview' : 'chat';
    if (st.aiMobileActivePane === 'preview') {
      st.aiMobilePreviewHasUnreadUpdate = false;
      if (st.activeTab === 'ai' && !activeDockedView && !st.aiPreviewCollapsed) {
        dockOperatorTarget(resolveDefaultDockTarget());
      }
    }
    syncSplitShellClasses();
    renderOperatorWorkspaceChrome();
    if (st.aiMobileActivePane === 'chat') {
      restoreChatInputAndScrollSnapshot({ ...snap, scrollTop: null });
      scrollAiChatToBottom();
    } else {
      restoreChatInputAndScrollSnapshot(snap);
    }
    return st.aiMobileActivePane;
  }

  function switchOperatorDockedTab(tabKind) {
    const st = getAppState();
    if (tabKind === 'calendar') {
      const d = (st.calendar && st.calendar.selectedDateStr) || '';
      return dockOperatorTarget({ view: 'calendar', dateStr: d, openDayView: Boolean(st.calendar && st.calendar.isDayViewOpen) });
    }
    if (tabKind === 'course') {
      return dockOperatorTarget({ view: 'course', courseId: st.insideCourseId || st.activeCourseId || '', lessonId: st.studioSelectedLessonId || '' });
    }
    if (st.activeStudentDrawerId) {
      return dockOperatorTarget({ view: 'student', studentId: st.activeStudentDrawerId });
    }
    return dockOperatorTarget({ view: 'students' });
  }

  function openDockedViewInFullTab() {
    const st = getAppState();
    const curView = activeDockedView;
    const curMeta = activeDockedMeta ? { ...activeDockedMeta } : null;

    if (curView === 'calendar') {
      if (typeof root.switchTab === 'function') root.switchTab('calendar');
      if (curMeta && curMeta.dateStr && typeof root.openCalendarDateView === 'function') {
        root.openCalendarDateView(curMeta.dateStr);
      }
      return;
    }
    if (curView === 'course') {
      if (curMeta && curMeta.courseId && curMeta.lessonId && typeof root.navigateToLesson === 'function') {
        root.navigateToLesson(curMeta.courseId, curMeta.lessonId);
      } else if (curMeta && curMeta.courseId && typeof root.navigateToCourse === 'function') {
        root.navigateToCourse(curMeta.courseId);
      } else if (typeof root.switchTab === 'function') {
        root.switchTab('study');
      }
      return;
    }
    if (curView === 'student' && curMeta && curMeta.studentId) {
      if (typeof root.switchTab === 'function') root.switchTab('students');
      if (typeof root.openStudentDrawer === 'function') root.openStudentDrawer(curMeta.studentId);
      return;
    }
    if (typeof root.switchTab === 'function') root.switchTab('students');
  }

  function resolveDefaultDockTarget() {
    const st = getAppState();
    if (st.aiPinnedContext && st.aiPinnedContext.kind === 'student' && st.aiPinnedContext.studentId) {
      return { view: 'student', studentId: st.aiPinnedContext.studentId, subTab: st.aiPinnedContext.subTab || '' };
    }
    if (st.aiPinnedContext && st.aiPinnedContext.kind === 'calendar') {
      return { view: 'calendar', dateStr: st.aiPinnedContext.dateStr || '', openDayView: Boolean(st.aiPinnedContext.dateStr) };
    }
    if (st.aiPinnedContext && st.aiPinnedContext.kind === 'course') {
      return { view: 'course', courseId: st.aiPinnedContext.courseId || '', lessonId: st.aiPinnedContext.lessonId || '' };
    }
    if (st.lastAgentFocusTarget && st.lastAgentFocusTarget.view) {
      return st.lastAgentFocusTarget;
    }
    if (st.activeStudentDrawerId) {
      return { view: 'student', studentId: st.activeStudentDrawerId };
    }
    return { view: 'students' };
  }

  // =========================================================================
  // LIFECYCLE HOOKS FOR `switchTab`, `renderAiView` & STUDENT DRAWER
  // =========================================================================
  function beforeSwitchTab(nextTabId) {
    const st = getAppState();
    if (nextTabId !== 'ai' && (activeDockedView || st._studentDrawerDockedInAi)) {
      undockAllOperatorViews({ nextTab: nextTabId });
    }
    syncSplitShellClasses(nextTabId);
  }

  function onEnterAiTab() {
    const st = ensureOperatorPreferencesLoaded();
    syncSplitShellClasses();
    if (!st.aiPreviewCollapsed) {
      const nextTarget = st._pendingOperatorDockTarget || activeDockedMeta || resolveDefaultDockTarget();
      st._pendingOperatorDockTarget = null;
      dockOperatorTarget(nextTarget);
    }
    renderOperatorWorkspaceChrome();
    bindOperatorDomListenersOnce();
    if (st.aiMobileActivePane !== 'preview' || st.aiMobileLayoutMode === 'split') {
      scrollAiChatToBottom();
    }
  }

  // =========================================================================
  // SMART CONTEXT SHORTCUTS ACROSS TABS (STUDENT, CALENDAR, COURSES)
  // =========================================================================
  function openInMyAgentWithContext(contextSpec) {
    if (typeof root.isStudentPortalActive === 'function' && root.isStudentPortalActive()) return false;
    const st = ensureOperatorPreferencesLoaded();
    const spec = (contextSpec && typeof contextSpec === 'object') ? contextSpec : {};
    const kind = String(spec.kind || 'students').toLowerCase();

    let dockTarget = { view: 'students' };
    if (kind === 'student' && spec.studentId) {
      st.aiPinnedContext = {
        kind: 'student',
        studentId: String(spec.studentId),
        subTab: String(spec.subTab || '')
      };
      dockTarget = {
        view: 'student',
        studentId: String(spec.studentId),
        subTab: String(spec.subTab || '')
      };
    } else if (kind === 'calendar') {
      const d = String(spec.dateStr || (st.calendar && st.calendar.selectedDateStr) || '').trim();
      st.aiPinnedContext = {
        kind: 'calendar',
        dateStr: d
      };
      dockTarget = {
        view: 'calendar',
        dateStr: d,
        openDayView: Boolean(d && (spec.openDayView !== false))
      };
    } else if (kind === 'course') {
      const cId = String(spec.courseId || st.insideCourseId || st.activeCourseId || '').trim();
      const lId = String(spec.lessonId || st.studioSelectedLessonId || '').trim();
      st.aiPinnedContext = {
        kind: 'course',
        courseId: cId,
        lessonId: lId
      };
      dockTarget = {
        view: 'course',
        courseId: cId,
        lessonId: lId
      };
    } else {
      st.aiPinnedContext = null;
    }

    st.aiPreviewCollapsed = false;
    writeStorage(STORAGE_KEY_COLLAPSED, '0');
    st._pendingOperatorDockTarget = dockTarget;

    if (typeof root.switchTab === 'function') {
      root.switchTab('ai');
    } else {
      st.activeTab = 'ai';
      onEnterAiTab();
    }

    // Always confirm exact target is docked after tab switch completes
    dockOperatorTarget(dockTarget, { forceExpand: true });
    renderOperatorWorkspaceChrome();

    const inp = byId('ai-chat-input');
    if (inp && typeof inp.focus === 'function') {
      try { inp.focus(); } catch (_) {}
    }
    return true;
  }

  function clearAiPinnedContext() {
    const st = getAppState();
    st.aiPinnedContext = null;
    renderPinnedContextPill();
    if (root.lucide && typeof root.lucide.createIcons === 'function') root.lucide.createIcons();
  }

  function openCurrentStudentInMyAgent(explicitStudentId, explicitSubTab) {
    const st = getAppState();
    const sid = String(explicitStudentId || st.activeStudentDrawerId || st.activeStudentId || '').trim();
    if (!sid) return openInMyAgentWithContext({ kind: 'students' });
    return openInMyAgentWithContext({
      kind: 'student',
      studentId: sid,
      subTab: String(explicitSubTab || '')
    });
  }

  function openCurrentCalendarInMyAgent(explicitDateStr) {
    const st = getAppState();
    const isDayOpen = Boolean(st.calendar && st.calendar.isDayViewOpen);
    const d = String(explicitDateStr || (isDayOpen && st.calendar && st.calendar.selectedDateStr) || '').trim();
    return openInMyAgentWithContext({
      kind: 'calendar',
      dateStr: d,
      openDayView: Boolean(d)
    });
  }

  function openCurrentCourseInMyAgent(explicitCourseId, explicitLessonId) {
    const st = getAppState();
    const cId = String(explicitCourseId || st.insideCourseId || st.activeCourseId || '').trim();
    const lId = String(explicitLessonId || st.studioSelectedLessonId || '').trim();
    return openInMyAgentWithContext({
      kind: 'course',
      courseId: cId,
      lessonId: lId
    });
  }

  // =========================================================================
  // UNDO BUTTON HANDLERS (TOP BAR + INLINE ASSISTANT TURN CHIPS)
  // =========================================================================
  async function handleOperatorUndoClick(turnIdOrActionId) {
    const st = getAppState();
    const isHe = isHebrewUi();
    if (st.accessMode === 'read_only' && typeof root.guardTutorWriteAllowed === 'function' && !root.guardTutorWriteAllowed()) {
      return { ok: false, error: 'READ_ONLY' };
    }
    if (!root.TP_SHARED_ACTIONS) {
      return { ok: false, error: 'SHARED_ACTIONS_UNAVAILABLE' };
    }

    const snap = captureChatInputAndScrollSnapshot();
    let res = null;
    const key = String(turnIdOrActionId || '').trim();
    if (key && key.startsWith('turn_') && typeof root.TP_SHARED_ACTIONS.undoOperatorTurnActions === 'function') {
      res = await root.TP_SHARED_ACTIONS.undoOperatorTurnActions(key);
    } else if (key && key.startsWith('act_') && typeof root.TP_SHARED_ACTIONS.undoOperatorActionById === 'function') {
      res = await root.TP_SHARED_ACTIONS.undoOperatorActionById(key);
    } else if (typeof root.TP_SHARED_ACTIONS.undoLastOperatorAction === 'function') {
      res = await root.TP_SHARED_ACTIONS.undoLastOperatorAction();
    }

    if (res && res.ok) {
      if (res.focusTarget && st.activeTab === 'ai' && !st.aiPreviewCollapsed) {
        dockOperatorTarget(res.focusTarget, { fromAgent: false });
      } else if (activeDockedView) {
        dockOperatorTarget(activeDockedMeta || resolveDefaultDockTarget(), { fromAgent: false });
      }
      updateUndoBadgeUi();
      if (typeof root.renderAiMessages === 'function') root.renderAiMessages();
      restoreChatInputAndScrollSnapshot(snap);
      if (typeof root.showToast === 'function') {
        root.showToast(res.summary || (isHe ? 'הפעולה בוטלה ושוחזרה בענן' : 'Undone and synced to cloud'));
      }
    } else {
      updateUndoBadgeUi();
      restoreChatInputAndScrollSnapshot(snap);
      if (res && res.error === 'UNDO_STACK_EMPTY' && typeof root.showToast === 'function') {
        root.showToast(isHe ? 'אין פעולות נוספות לביטול בסשן זה' : 'No more actions to undo in this session');
      }
    }
    return res;
  }

  // =========================================================================
  // POINTER-DRAG RESIZER & AUTO-FOLLOW EVENT SUBSCRIPTIONS
  // =========================================================================
  function bindOperatorDomListenersOnce() {
    if (listenersBound) return;
    listenersBound = true;

    // 1. Subscribe to Shared Action Layer write & undo events
    if (root.TP_SHARED_ACTIONS && typeof root.TP_SHARED_ACTIONS.onTutorPilotAction === 'function') {
      root.TP_SHARED_ACTIONS.onTutorPilotAction(entry => {
        updateUndoBadgeUi();
        if (!entry || !entry.ok || !entry.focusTarget) return;
        const st = getAppState();
        if (entry.source === 'agent' || entry.isUndo) {
          if (st.activeTab === 'ai' && !st.aiPreviewCollapsed) {
            dockOperatorTarget(entry.focusTarget, { fromAgent: entry.source === 'agent' });
          } else {
            st._pendingOperatorDockTarget = entry.focusTarget;
          }
        }
      });
    }

    // 2. Subscribe to Agent Read-Tool focus events (`tp:agent-focus`)
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('tp:agent-focus', evt => {
        const ft = evt && evt.detail && evt.detail.focusTarget;
        if (!ft) return;
        const st = getAppState();
        if (st.activeTab === 'ai' && !st.aiPreviewCollapsed) {
          dockOperatorTarget(ft, { fromAgent: true });
        } else {
          st._pendingOperatorDockTarget = ft;
        }
      });
    }

    // 2b. Capture clicks inside `#view-ai` so clicking any student card in Chat or Docked Roster docks cleanly without scroll-locking
    const viewAiEl = byId('view-ai');
    if (viewAiEl && typeof viewAiEl.addEventListener === 'function') {
      viewAiEl.addEventListener('click', () => {
        inAiClickCapture = true;
        Promise.resolve().then(() => { inAiClickCapture = false; });
      }, true);
    }

    // 3. Desktop Split Divider Pointer Drag
    const resizer = byId('ai-split-resizer');
    if (resizer && typeof resizer.addEventListener === 'function' && typeof window !== 'undefined') {
      const onPointerMove = (e) => {
        if (!isResizingSplit) return;
        const shell = byId('ai-split-shell');
        if (!shell || typeof shell.getBoundingClientRect !== 'function') return;
        const rect = shell.getBoundingClientRect();
        if (!rect || rect.width <= 100) return;
        const clientX = typeof e.clientX === 'number' ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : null);
        if (clientX === null) return;

        const rtl = isRtlDocument();
        const rawPct = rtl
          ? ((rect.right - clientX) / rect.width) * 100
          : ((clientX - rect.left) / rect.width) * 100;
        setAiChatSplitPercentage(rawPct);
      };

      const onPointerUp = () => {
        if (!isResizingSplit) return;
        isResizingSplit = false;
        const doc = getDoc();
        if (doc && doc.documentElement && doc.documentElement.classList) {
          doc.documentElement.classList.remove('tp-operator-resizing');
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
      };

      resizer.addEventListener('pointerdown', (e) => {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        isResizingSplit = true;
        const doc = getDoc();
        if (doc && doc.documentElement && doc.documentElement.classList) {
          doc.documentElement.classList.add('tp-operator-resizing');
        }
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
      });
    }
  }

  function notifyAgentFocusTarget(focusTarget) {
    if (!focusTarget || !focusTarget.view) return;
    const st = getAppState();
    st.lastAgentFocusTarget = focusTarget;
    if (st.activeTab === 'ai' && !st.aiPreviewCollapsed) {
      dockOperatorTarget(focusTarget, { fromAgent: true });
    } else {
      st._pendingOperatorDockTarget = focusTarget;
    }
  }

  function shouldInterceptDrawerOpenInSplit(options) {
    if (options && options.forceModal === true) return false;
    return isOperatorSplitActive();
  }

  function isOperatorSplitActive() {
    const st = ensureOperatorPreferencesLoaded();
    if (st.activeTab !== 'ai' || st.aiPreviewCollapsed) return false;
    if (!activeDockedView) return false;
    const viewAiEl = byId('view-ai');
    if (viewAiEl && viewAiEl.classList && typeof viewAiEl.classList.contains === 'function' && viewAiEl.classList.contains('hidden')) {
      return false;
    }
    return true;
  }

  function getOperatorStateSnapshot() {
    const st = ensureOperatorPreferencesLoaded();
    return {
      activeDockedView,
      activeDockedMeta: activeDockedMeta ? { ...activeDockedMeta } : null,
      lastFocusedDescriptor: lastFocusedDescriptor ? { ...lastFocusedDescriptor } : null,
      chatPanePct: st.aiChatPanePct,
      previewCollapsed: st.aiPreviewCollapsed,
      mobileLayoutMode: st.aiMobileLayoutMode,
      mobileActivePane: st.aiMobileActivePane,
      mobileUnreadDot: st.aiMobilePreviewHasUnreadUpdate,
      pinnedContext: st.aiPinnedContext || null
    };
  }

  // Expose public globals for inline HTML handlers and tests
  const api = {
    MIN_CHAT_PCT,
    MAX_CHAT_PCT,
    DEFAULT_CHAT_PCT,
    ensureOperatorPreferencesLoaded,
    dockOperatorTarget,
    undockAllOperatorViews,
    beforeSwitchTab,
    onEnterAiTab,
    setAiChatSplitPercentage,
    toggleAiLivePreviewPane,
    toggleAiMobileLayoutMode,
    switchAiMobileActivePane,
    switchOperatorDockedTab,
    openDockedViewInFullTab,
    openInMyAgentWithContext,
    clearAiPinnedContext,
    openCurrentStudentInMyAgent,
    openCurrentCalendarInMyAgent,
    openCurrentCourseInMyAgent,
    handleOperatorUndoClick,
    notifyAgentFocusTarget,
    updateUndoBadgeUi,
    renderOperatorWorkspaceChrome,
    toggleTabManualEditMode,
    syncManualEditModeClasses,
    syncLivePreviewContextFromUi,
    computeCurrentUiContextLabel,
    isOperatorSplitActive,
    syncSplitShellClasses,
    shouldInterceptDrawerOpenInSplit,
    getOperatorStateSnapshot
  };

  root.TP_OPERATOR_WORKSPACE = api;
  root.toggleTabManualEditMode = toggleTabManualEditMode;
  root.toggleAiLivePreviewPane = toggleAiLivePreviewPane;
  root.toggleAiMobileLayoutMode = toggleAiMobileLayoutMode;
  root.switchAiMobileActivePane = switchAiMobileActivePane;
  root.switchOperatorDockedTab = switchOperatorDockedTab;
  root.openDockedViewInFullTab = openDockedViewInFullTab;
  root.openInMyAgentWithContext = openInMyAgentWithContext;
  root.clearAiPinnedContext = clearAiPinnedContext;
  root.openCurrentStudentInMyAgent = openCurrentStudentInMyAgent;
  root.openCurrentCalendarInMyAgent = openCurrentCalendarInMyAgent;
  root.openCurrentCourseInMyAgent = openCurrentCourseInMyAgent;
  root.handleOperatorUndoClick = handleOperatorUndoClick;

  if (typeof window !== 'undefined') {
    window.TP_OPERATOR_WORKSPACE = api;
    window.toggleTabManualEditMode = toggleTabManualEditMode;
    window.toggleAiLivePreviewPane = toggleAiLivePreviewPane;
    window.toggleAiMobileLayoutMode = toggleAiMobileLayoutMode;
    window.switchAiMobileActivePane = switchAiMobileActivePane;
    window.switchOperatorDockedTab = switchOperatorDockedTab;
    window.openDockedViewInFullTab = openDockedViewInFullTab;
    window.openInMyAgentWithContext = openInMyAgentWithContext;
    window.clearAiPinnedContext = clearAiPinnedContext;
    window.openCurrentStudentInMyAgent = openCurrentStudentInMyAgent;
    window.openCurrentCalendarInMyAgent = openCurrentCalendarInMyAgent;
    window.openCurrentCourseInMyAgent = openCurrentCourseInMyAgent;
    window.handleOperatorUndoClick = handleOperatorUndoClick;
  }

  bindOperatorDomListenersOnce();
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
