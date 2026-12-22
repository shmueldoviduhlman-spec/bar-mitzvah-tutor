/**
 * TutorPilot Operator Architecture — Section 2: Expanded 3-Tier Additive Toolboxes
 *
 * Provides 100% additive schemas, sanitizers, compact manual editor toolbars,
 * interactive block controllers, and theme-safe (Dark + Warm Daylight `html.theme-daylight`)
 * & direction-safe (English LTR + Hebrew RTL) HTML renderers across all 4 portals:
 *   - Tutor Workspace (Studio, Student Detail Drawer)
 *   - Parent Portal
 *   - Child Student Portal
 *   - Independent Adult Student Portal
 *
 * Security Invariant:
 *   Any block or section marked `teacherOnly: true`, `teacher_only: true`, or `type === 'teacher_cue'`
 *   is strictly stripped at both snapshot and render time whenever `portal !== 'tutor'`.
 *   Zero UI emojis — strictly Lucide stroke icons only.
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

  // =========================================================================
  // CURATED THEME-SAFE VOCABULARIES (ZERO EMOJIS, LUCIDE STROKE ICONS ONLY)
  // =========================================================================
  const CURATED_LUCIDE_ICONS = [
    'book-open', 'lightbulb', 'check-square', 'file-text', 'compass',
    'layers', 'clock', 'award', 'columns', 'table-2', 'sparkles',
    'help-circle', 'link', 'video', 'image', 'volume-2', 'eye-off',
    'pin', 'list-checks', 'bookmark', 'graduation-cap', 'target', 'info'
  ];

  const VALID_SPACINGS = new Set(['compact', 'normal', 'airy']);
  const VALID_FONTS = new Set(['sans', 'serif', 'study']);
  const VALID_SIZES = new Set(['sm', 'md', 'lg']);
  const VALID_DIRS = new Set(['auto', 'ltr', 'rtl']);
  const VALID_ACCENTS = new Set(['slate', 'indigo', 'sky', 'teal', 'emerald', 'amber']);
  const VALID_SURFACES = new Set(['default', 'subtle', 'bordered', 'elevated']);
  const VALID_HEADINGS = new Set(['none', 'h1', 'h2', 'h3']);
  const VALID_CALLOUTS = new Set(['none', 'tip', 'note', 'key', 'caution']);

  const TIER1_CATALOG_EXTENSIONS = {
    multi_column: {
      label: 'Two-Column Layout Row',
      label_he: 'שורה בשתי עמודות',
      icon: 'columns',
      color: 'indigo',
      placeholder: 'Left study column paired with right media/PDF/notes column...',
      placeholder_he: 'עמודת תוכן לצד עמודת מדיה / PDF / הערה...',
      default_rule: 'Pair concise study points in Column A with visual/PDF/source support in Column B'
    },
    callout: {
      label: 'Callout / Tip Box',
      label_he: 'תיבת טיפ / הדגשה',
      icon: 'lightbulb',
      color: 'amber',
      placeholder: 'Key tip, reminder, or study rule...',
      placeholder_he: 'טיפ מרכזי, כלל חשוב או תזכורת...',
      default_rule: 'Crisp highlighted study tip or rule box'
    },
    divider: {
      label: 'Section Divider',
      label_he: 'מפריד מקטעים',
      icon: 'minus',
      color: 'slate',
      placeholder: 'Optional divider label...',
      placeholder_he: 'כותרת קצרה למפריד (אופציונלי)...',
      default_rule: 'Visual divider separating distinct lesson phases'
    },
    checklist: {
      label: 'Interactive Study Checklist',
      label_he: 'רשימת משימות אינטראקטיבית',
      icon: 'check-square',
      color: 'emerald',
      placeholder: 'Interactive checkable practice items...',
      placeholder_he: 'סעיפי תרגול לסימון וי...',
      default_rule: '3-6 actionable checklist steps students can check off'
    },
    fill_blank: {
      label: 'Fill-in-the-Blank Check',
      label_he: 'השלמת משפטים ומושגים',
      icon: 'help-circle',
      color: 'sky',
      placeholder: 'Sentence with [blank] answer tokens...',
      placeholder_he: 'משפט להשלמה עם מילת המפתח בסוגריים [מילה]...',
      default_rule: '2-4 sentences testing comprehension via fill-in-the-blank prompts'
    },
    vocab_cards: {
      label: 'Vocabulary & Key-Term Cards',
      label_he: 'כרטיסי אוצר מילים ומושגים',
      icon: 'bookmark',
      color: 'teal',
      placeholder: 'Term, pronunciation/note, and clear definition...',
      placeholder_he: 'מושג, הגייה/הערה והגדרה ברורה...',
      default_rule: 'Key terms with clear everyday definitions'
    },
    practice_timer: {
      label: 'Built-In Practice Timer',
      label_he: 'טיימר תרגול מובנה',
      icon: 'clock',
      color: 'amber',
      placeholder: 'Countdown timer minutes and focused drill prompt...',
      placeholder_he: 'מספר דקות והנחיה ממוקדת לתרגול...',
      default_rule: 'Interactive countdown timer paired with a focused practice task'
    },
    inline_pdf: {
      label: 'Inline PDF (Full or Specific Pages)',
      label_he: 'תצוגת PDF (מלא או עמודים נבחרים)',
      icon: 'file-text',
      color: 'teal',
      placeholder: 'PDF URL with Full PDF or Specific Pages selection...',
      placeholder_he: 'קובץ PDF מלא או בחירת עמודים ספציפיים...',
      default_rule: 'Embedded PDF document scoped to full file or exact page range'
    },
    image_gallery: {
      label: 'Image / Visual Gallery',
      label_he: 'גלריית תמונות ותרשימים',
      icon: 'image',
      color: 'sky',
      placeholder: '1 or more reference images with captions...',
      placeholder_he: 'תמונות עזר או תרשימים עם כיתוב...',
      default_rule: 'Clean responsive visual gallery with study captions'
    },
    video_embed: {
      label: 'Embedded Video Player',
      label_he: 'נגן וידאו מוטמע',
      icon: 'video',
      color: 'indigo',
      placeholder: 'YouTube or direct video URL with viewing prompt...',
      placeholder_he: 'קישור יוטיוב או וידאו עם הנחיית צפייה...',
      default_rule: 'Embedded privacy-safe video player with study note'
    },
    link_card: {
      label: 'Resource Link Card',
      label_he: 'כרטיס קישור לחומר עזר',
      icon: 'link',
      color: 'sky',
      placeholder: 'Title, description, and external resource URL...',
      placeholder_he: 'כותרת, תיאור קצר וקישור...',
      default_rule: 'Clean clickable external reference card'
    },
    cross_link: {
      label: 'Booklet Page / Lesson Cross-Link',
      label_he: 'קישור פנימי לעמוד חוברת או שיעור',
      icon: 'compass',
      color: 'indigo',
      placeholder: 'Jump directly to a connected booklet page or course lesson...',
      placeholder_he: 'מעבר מהיר לעמוד בחוברת או לשיעור אחר בקורס...',
      default_rule: 'Internal cross-reference chip jumping to a booklet page or lesson'
    }
  };

  // Interactive runtime UI state maps
  const sectionStylePopoverOpenMap = {};
  const goalBlocksEditorOpenMap = {};
  const toolboxAccordionOpenMap = {};
  const toolboxChecklistStateMap = {};
  const toolboxFillBlankRevealMap = {};
  const toolboxPracticeTimerMap = {};
  const sharedNoteComposerMetaMap = {};
  const privateNoteToolbarMetaMap = {};

  function getAppState() {
    if (root.APP_STATE) return root.APP_STATE;
    if (typeof APP_STATE !== 'undefined') return APP_STATE;
    return { lang: 'en', students: [], customCourses: [] };
  }

  function isHeUi(explicitIsHe) {
    if (typeof explicitIsHe === 'boolean') return explicitIsHe;
    return getAppState().lang === 'he';
  }

  function esc(val) {
    if (typeof root.escapeHtml === 'function') return root.escapeHtml(String(val ?? ''));
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeIconName(rawIcon, fallback) {
    const clean = String(rawIcon || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (CURATED_LUCIDE_ICONS.includes(clean)) return clean;
    if (clean && /^[a-z][a-z0-9-]{1,28}$/.test(clean)) return clean;
    return fallback || 'layers';
  }

  function stripUiEmojis(str) {
    return String(str || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  function parsePageSpec(rawPages) {
    if (root.TP_AGENT_ENGINE && typeof root.TP_AGENT_ENGINE.parsePageNumbersSpec === 'function') {
      return root.TP_AGENT_ENGINE.parsePageNumbersSpec(rawPages);
    }
    const out = new Set();
    const parts = Array.isArray(rawPages) ? rawPages : String(rawPages || '').split(',');
    parts.forEach(tok => {
      const s = String(tok ?? '').trim();
      if (!s) return;
      const m = s.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (m) {
        const a = parseInt(m[1], 10);
        const b = parseInt(m[2], 10);
        const lo = Math.max(1, Math.min(a, b));
        const hi = Math.min(lo + 200, Math.max(a, b));
        for (let p = lo; p <= hi; p++) out.add(p);
      } else {
        const n = parseInt(s.replace(/[^\d]/g, ''), 10);
        if (Number.isFinite(n) && n >= 1) out.add(n);
      }
    });
    return Array.from(out).sort((a, b) => a - b);
  }

  // =========================================================================
  // INLINE RICH TEXT & BLOCK STYLE NORMALIZATION
  // =========================================================================
  function normalizeBlockStyle(rawStyle) {
    const s = (rawStyle && typeof rawStyle === 'object') ? rawStyle : {};
    const layoutCols = Number(s.layoutCols) === 2 ? 2 : 1;
    const spacing = VALID_SPACINGS.has(String(s.spacing || '').toLowerCase()) ? String(s.spacing).toLowerCase() : 'normal';
    const fontPreset = VALID_FONTS.has(String(s.fontPreset || '').toLowerCase()) ? String(s.fontPreset).toLowerCase() : 'sans';
    const sizePreset = VALID_SIZES.has(String(s.sizePreset || '').toLowerCase()) ? String(s.sizePreset).toLowerCase() : 'md';
    const dir = VALID_DIRS.has(String(s.dir || '').toLowerCase()) ? String(s.dir).toLowerCase() : 'auto';
    const accentColor = VALID_ACCENTS.has(String(s.accentColor || '').toLowerCase()) ? String(s.accentColor).toLowerCase() : 'slate';
    const surfacePreset = VALID_SURFACES.has(String(s.surfacePreset || '').toLowerCase()) ? String(s.surfacePreset).toLowerCase() : 'default';
    const headingLevel = VALID_HEADINGS.has(String(s.headingLevel || '').toLowerCase()) ? String(s.headingLevel).toLowerCase() : 'none';
    const calloutVariant = VALID_CALLOUTS.has(String(s.calloutVariant || '').toLowerCase()) ? String(s.calloutVariant).toLowerCase() : 'none';
    const highlightColor = VALID_ACCENTS.has(String(s.highlightColor || '').toLowerCase()) ? String(s.highlightColor).toLowerCase() : 'none';

    let rightColumn = null;
    if (s.rightColumn && typeof s.rightColumn === 'object') {
      const rc = s.rightColumn;
      rightColumn = {
        kind: String(rc.kind || 'callout').toLowerCase(),
        title: stripUiEmojis(rc.title || ''),
        body: String(rc.body || rc.text || '').trim(),
        url: String(rc.url || rc.pdfUrl || rc.imageUrl || rc.audioUrl || rc.videoUrl || '').trim(),
        pdfUrl: String(rc.pdfUrl || (rc.kind === 'pdf' ? rc.url : '') || '').trim(),
        pdfMode: rc.pdfMode === 'pages' ? 'pages' : 'all',
        selectedPages: parsePageSpec(rc.selectedPages),
        imageUrl: String(rc.imageUrl || (rc.kind === 'image' ? rc.url : '') || '').trim(),
        audioUrl: String(rc.audioUrl || (rc.kind === 'audio' ? rc.url : '') || '').trim(),
        caption: String(rc.caption || '').trim(),
        calloutVariant: VALID_CALLOUTS.has(String(rc.calloutVariant || '').toLowerCase()) ? String(rc.calloutVariant).toLowerCase() : 'tip',
        dir: VALID_DIRS.has(String(rc.dir || '').toLowerCase()) ? String(rc.dir).toLowerCase() : 'auto',
        teacherOnly: Boolean(rc.teacherOnly || rc.teacher_only)
      };
    }

    const badges = Array.isArray(s.badges)
      ? s.badges.map(b => stripUiEmojis(b)).filter(Boolean).slice(0, 6)
      : [];

    let coverHeader = null;
    if (s.coverHeader && typeof s.coverHeader === 'object' && (s.coverHeader.title || s.coverHeader.subtitle)) {
      coverHeader = {
        title: stripUiEmojis(s.coverHeader.title || ''),
        subtitle: stripUiEmojis(s.coverHeader.subtitle || ''),
        icon: sanitizeIconName(s.coverHeader.icon, 'book-open'),
        accentColor: VALID_ACCENTS.has(String(s.coverHeader.accentColor || '').toLowerCase())
          ? String(s.coverHeader.accentColor).toLowerCase()
          : accentColor
      };
    }

    return {
      layoutCols,
      twoColRatio: s.twoColRatio === '60-40' ? '60-40' : '50-50',
      rightColumn,
      collapsible: Boolean(s.collapsible),
      defaultOpen: s.defaultOpen !== false,
      spacing,
      headingLevel,
      headingText: stripUiEmojis(s.headingText || ''),
      fontPreset,
      sizePreset,
      accentColor,
      highlightColor,
      calloutVariant,
      surfacePreset,
      dir,
      icon: s.icon ? sanitizeIconName(s.icon, '') : '',
      badges,
      coverHeader,
      teacherOnly: Boolean(s.teacherOnly || s.teacher_only)
    };
  }

  function isTeacherOnlyBlockOrSection(secOrBlock, parsedData) {
    if (!secOrBlock) return false;
    if (secOrBlock.teacherOnly === true || secOrBlock.teacher_only === true) return true;
    if (secOrBlock.type === 'teacher_cue') return true;
    if (secOrBlock.style && (secOrBlock.style.teacherOnly === true || secOrBlock.style.teacher_only === true)) return true;
    if (secOrBlock._style && (secOrBlock._style.teacherOnly === true || secOrBlock._style.teacher_only === true)) return true;
    if (parsedData && typeof parsedData === 'object') {
      if (parsedData.teacherOnly === true || parsedData.teacher_only === true) return true;
      if (parsedData._style && (parsedData._style.teacherOnly === true || parsedData._style.teacher_only === true)) return true;
    }
    return false;
  }

  function renderRichInlineText(rawText, options) {
    const opts = options || {};
    let safe = esc(String(rawText || ''));
    if (!safe) return '';
    // Highlight ==text==
    safe = safe.replace(/==([^=\n]+?)==/g, '<mark class="tp-tb-highlight px-1 py-0.5 rounded">$1</mark>');
    // Bold + Italic ***text***
    safe = safe.replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<strong class="font-bold"><em class="italic">$1</em></strong>');
    // Bold **text**
    safe = safe.replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="font-bold">$1</strong>');
    // Underline ++text++ or __text__
    safe = safe.replace(/\+\+([^+\n]+?)\+\+/g, '<u class="underline decoration-brand-400/70 underline-offset-2">$1</u>');
    safe = safe.replace(/(^|[^a-zA-Z0-9])__([^_\n]+?)__(?=[^a-zA-Z0-9]|$)/g, '$1<u class="underline decoration-brand-400/70 underline-offset-2">$2</u>');
    // Italic *text*
    safe = safe.replace(/\*([^\s*\n](?:[^*\n]*[^\s*\n])?)\*/g, '<em class="italic">$1</em>');
    // Inline code `text`
    safe = safe.replace(/`([^`\n]+?)`/g, '<code class="tp-tb-code px-1.5 py-0.5 rounded font-mono text-[11px]">$1</code>');

    if (opts.multiline) {
      const lines = safe.split(/\r?\n/);
      const htmlLines = [];
      lines.forEach(line => {
        const trimmed = line.trim();
        if (trimmed === '---' || trimmed === '***') {
          htmlLines.push('<hr class="tp-tb-divider my-2 border-t" />');
        } else {
          htmlLines.push(line);
        }
      });
      return htmlLines.join('\n');
    }
    return safe;
  }

  function resolveStyleClasses(styleObj) {
    const st = normalizeBlockStyle(styleObj);
    const padCls = st.spacing === 'compact'
      ? 'p-2.5 sm:p-3 space-y-1.5'
      : (st.spacing === 'airy' ? 'p-5 sm:p-6 space-y-4' : 'p-3.5 sm:p-4 space-y-2.5');
    const listGapCls = st.spacing === 'compact'
      ? 'space-y-1.5'
      : (st.spacing === 'airy' ? 'space-y-3.5' : 'space-y-2.5');
    const fontCls = st.fontPreset === 'serif'
      ? 'tp-tb-font-serif font-serif'
      : (st.fontPreset === 'study' ? 'tp-tb-font-study' : 'font-sans');
    const sizeCls = st.sizePreset === 'sm'
      ? 'text-xs leading-relaxed'
      : (st.sizePreset === 'lg' ? 'text-base sm:text-lg leading-relaxed' : 'text-sm leading-relaxed');
    const surfaceCls = `tp-tb-surface-${st.surfacePreset} tp-tb-accent-${st.accentColor}`;
    const textAlignCls = st.dir === 'rtl' ? 'text-right' : (st.dir === 'ltr' ? 'text-left' : '');
    return { st, padCls, listGapCls, fontCls, sizeCls, surfaceCls, textAlignCls };
  }

  // =========================================================================
  // TIER 1 STRUCTURED PARSER FOR NEW HEAVY BLOCK TYPES
  // =========================================================================
  function parseTier1BlockData(rawVal, type) {
    if (rawVal && typeof rawVal === 'object') {
      return { _structured: true, ...rawVal };
    }
    const str = String(rawVal || '').trim();
    if (str.startsWith('{') && str.endsWith('}')) {
      try {
        const parsed = JSON.parse(str);
        if (parsed && typeof parsed === 'object') return { _structured: true, ...parsed };
      } catch (_) {}
    }

    if (type === 'callout') {
      return { _structured: true, variant: 'tip', icon: 'lightbulb', title: '', body: str };
    }
    if (type === 'divider') {
      return { _structured: true, label: str };
    }
    if (type === 'checklist') {
      const items = str
        ? str.split('\n').map((line, i) => ({
            id: `chk_${i + 1}`,
            text: line.replace(/^\[[ xX]?\]\s*/, '').trim(),
            checked: /^\[[xX]\]/.test(line.trim())
          })).filter(it => it.text)
        : [];
      return { _structured: true, items };
    }
    if (type === 'fill_blank') {
      const items = str
        ? str.split('\n').map((line, i) => {
            const blanks = [];
            const promptWithBlanks = line.replace(/\[([^\]]+)\]/g, (_, ans) => {
              blanks.push(ans.trim());
              return '______';
            });
            return { id: `fb_${i + 1}`, prompt: promptWithBlanks.trim(), answers: blanks, hint: '' };
          }).filter(it => it.prompt)
        : [];
      return { _structured: true, items };
    }
    if (type === 'vocab_cards') {
      const items = str
        ? str.split('\n').map((line, i) => {
            const parts = line.split(/[:|–-]/);
            return {
              id: `vc_${i + 1}`,
              term: (parts[0] || '').trim(),
              definition: parts.slice(1).join(':').trim(),
              pronunciation: ''
            };
          }).filter(it => it.term || it.definition)
        : [];
      return { _structured: true, items };
    }
    if (type === 'practice_timer') {
      return { _structured: true, minutes: 5, prompt: str || 'Focused practice session' };
    }
    if (type === 'inline_pdf') {
      return {
        _structured: true,
        pdfUrl: /^https?:\/\/|^\/api\/media\//i.test(str) ? str : '',
        title: '',
        pdfMode: 'all',
        selectedPages: []
      };
    }
    if (type === 'image_gallery') {
      const items = str
        ? str.split('\n').map((u, i) => ({ id: `img_${i + 1}`, url: u.trim(), caption: '' })).filter(x => x.url)
        : [];
      return { _structured: true, items };
    }
    if (type === 'video_embed') {
      return { _structured: true, url: str, title: '', note: '' };
    }
    if (type === 'link_card') {
      return { _structured: true, url: /^https?:\/\//i.test(str) ? str : '', title: str, description: '' };
    }
    if (type === 'cross_link') {
      return { _structured: true, targetKind: 'booklet_page', courseId: '', lessonId: '', pageNum: 1, label: str };
    }
    if (type === 'multi_column') {
      return {
        _structured: true,
        leftTitle: '',
        leftBody: str,
        leftItems: [],
        rightColumn: { kind: 'callout', title: '', body: '', pdfUrl: '', pdfMode: 'all', selectedPages: [] }
      };
    }
    return null;
  }

  function toYoutubeEmbedUrl(rawUrl) {
    const u = String(rawUrl || '').trim();
    if (!u) return '';
    const m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{6,15})/i);
    if (m && m[1]) {
      return `https://www.youtube-nocookie.com/embed/${m[1]}`;
    }
    return '';
  }

  function resolveMediaSrc(rawUrl) {
    const u = String(rawUrl || '').trim();
    if (!u) return '';
    if (typeof root.resolveAuthenticatedMediaUrl === 'function') {
      return root.resolveAuthenticatedMediaUrl(u);
    }
    return u;
  }

  // =========================================================================
  // COLUMN B / INLINE MEDIA & CALLOUT RENDERER (USED IN 2-COL & STANDALONE)
  // =========================================================================
  function renderColumnMediaOrCalloutHtml(colSpec, ctx) {
    if (!colSpec || typeof colSpec !== 'object') return '';
    const portal = (ctx && ctx.portal) || 'tutor';
    const isHe = isHeUi(ctx && ctx.isHe);
    if (portal !== 'tutor' && (colSpec.teacherOnly || colSpec.teacher_only)) return '';

    const kind = String(colSpec.kind || 'callout').toLowerCase();
    const dirAttr = VALID_DIRS.has(colSpec.dir) ? colSpec.dir : 'auto';

    if (kind === 'pdf' || colSpec.pdfUrl) {
      const pdfUrl = String(colSpec.pdfUrl || colSpec.url || '').trim();
      const pages = parsePageSpec(colSpec.selectedPages);
      const isPages = colSpec.pdfMode === 'pages' && pages.length > 0;
      const pagesLabel = isPages
        ? (isHe ? `עמודים ${pages.join(', ')}` : `Pages ${pages.join(', ')}`)
        : (isHe ? 'קובץ PDF מלא' : 'Full PDF');
      const firstPage = isPages ? pages[0] : (Number(colSpec.pageNum) || 1);
      const titleTxt = colSpec.title || (isHe ? 'חומר לימוד (PDF)' : 'Study PDF');
      return `
        <div class="tp-tb-card rounded-2xl p-3.5 border border-teal-500/30 bg-slate-950/70 space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2 min-w-0">
              <i data-lucide="file-text" class="w-4 h-4 text-teal-400 shrink-0"></i>
              <span dir="auto" class="text-xs sm:text-sm font-bold tp-tb-heading truncate">${esc(titleTxt)}</span>
            </div>
            <span class="px-2 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300 font-mono text-[10px] font-bold shrink-0">${esc(pagesLabel)}</span>
          </div>
          ${isPages ? `
            <div class="flex items-center gap-1.5 flex-wrap">
              ${pages.map(pg => `
                <button type="button" onclick="if(typeof openBookletPageViewerModal==='function'){ openBookletPageViewerModal('${esc(pdfUrl)}', ${Number(pg)}, '${esc(titleTxt)}', 'Page ${Number(pg)}', '', 0); }" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-teal-300 font-mono text-[11px] font-bold transition">
                  ${isHe ? `עמ׳ ${Number(pg)}` : `Pg ${Number(pg)}`}
                </button>
              `).join('')}
            </div>
          ` : ''}
          ${pdfUrl ? `
            <div class="flex items-center justify-between gap-2 pt-1">
              <button type="button" onclick="if(typeof openBookletPageViewerModal==='function'){ openBookletPageViewerModal('${esc(pdfUrl)}', ${Number(firstPage)}, '${esc(titleTxt)}', '${esc(pagesLabel)}', '', 0); }" class="px-3 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 border border-teal-500/35 text-xs font-bold inline-flex items-center gap-1.5 transition">
                <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
                <span>${isHe ? 'פתח תצוגת PDF' : 'Open PDF Viewer'}</span>
              </button>
            </div>
          ` : ''}
          ${colSpec.caption ? `<p dir="${dirAttr}" class="text-xs tp-tb-muted">${renderRichInlineText(colSpec.caption)}</p>` : ''}
        </div>
      `;
    }

    if (kind === 'image' || colSpec.imageUrl) {
      const imgSrc = resolveMediaSrc(colSpec.imageUrl || colSpec.url);
      return `
        <div class="tp-tb-card rounded-2xl p-3 border border-slate-800 bg-slate-950/70 space-y-2">
          ${imgSrc ? `<img src="${esc(imgSrc)}" alt="${esc(colSpec.title || colSpec.caption || 'Study visual')}" class="max-h-72 w-full object-contain rounded-xl" />` : ''}
          ${(colSpec.caption || colSpec.title) ? `<div dir="${dirAttr}" class="text-xs tp-tb-muted text-center">${renderRichInlineText(colSpec.caption || colSpec.title)}</div>` : ''}
        </div>
      `;
    }

    if (kind === 'audio' || colSpec.audioUrl) {
      const audioSrc = colSpec.audioUrl || colSpec.url || '';
      const label = colSpec.title || (isHe ? 'הקלטת תרגול' : 'Practice Audio');
      if (typeof root.renderSmartPracticeAudioPlayerHtml === 'function' && audioSrc) {
        const pid = 'tb-aud-' + String(ctx && ctx.blockId || 'col').replace(/[^a-zA-Z0-9_-]/g, '');
        return root.renderSmartPracticeAudioPlayerHtml(pid, audioSrc, label, isHe);
      }
      return `
        <div class="tp-tb-card rounded-2xl p-3 border border-slate-800 bg-slate-950/70 space-y-2">
          <div class="text-xs font-bold tp-tb-heading flex items-center gap-1.5"><i data-lucide="volume-2" class="w-3.5 h-3.5 text-brand-400"></i><span>${esc(label)}</span></div>
          ${audioSrc ? `<audio controls playsinline preload="metadata" src="${esc(resolveMediaSrc(audioSrc))}" class="w-full h-9"></audio>` : ''}
        </div>
      `;
    }

    if (kind === 'video') {
      const rawUrl = colSpec.url || '';
      const ytUrl = toYoutubeEmbedUrl(rawUrl);
      return `
        <div class="tp-tb-card rounded-2xl p-3 border border-indigo-500/30 bg-slate-950/70 space-y-2">
          ${colSpec.title ? `<div dir="${dirAttr}" class="text-xs font-bold tp-tb-heading flex items-center gap-1.5"><i data-lucide="video" class="w-3.5 h-3.5 text-indigo-400"></i><span>${esc(colSpec.title)}</span></div>` : ''}
          ${ytUrl ? `<iframe src="${esc(ytUrl)}" class="w-full aspect-video rounded-xl border border-slate-800" loading="lazy" allowfullscreen title="${esc(colSpec.title || 'Study Video')}"></iframe>` : (rawUrl ? `<a href="${esc(rawUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-indigo-300 inline-flex items-center gap-1.5"><i data-lucide="external-link" class="w-3.5 h-3.5"></i><span>${esc(colSpec.title || rawUrl)}</span></a>` : '')}
          ${colSpec.body ? `<p dir="${dirAttr}" class="text-xs tp-tb-muted">${renderRichInlineText(colSpec.body)}</p>` : ''}
        </div>
      `;
    }

    if (kind === 'link_card' && colSpec.url) {
      return `
        <a href="${esc(colSpec.url)}" target="_blank" rel="noopener noreferrer" class="tp-tb-card block rounded-2xl p-3.5 border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/15 transition space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span dir="${dirAttr}" class="text-xs sm:text-sm font-bold text-sky-300">${esc(colSpec.title || colSpec.url)}</span>
            <i data-lucide="external-link" class="w-3.5 h-3.5 text-sky-400 shrink-0"></i>
          </div>
          ${colSpec.body ? `<p dir="${dirAttr}" class="text-xs tp-tb-muted">${renderRichInlineText(colSpec.body)}</p>` : ''}
        </a>
      `;
    }

    // Default: Callout or study box
    const variant = VALID_CALLOUTS.has(colSpec.calloutVariant) && colSpec.calloutVariant !== 'none' ? colSpec.calloutVariant : 'tip';
    const iconName = variant === 'caution' ? 'info' : (variant === 'key' ? 'award' : 'lightbulb');
    return `
      <div dir="${dirAttr}" class="tp-tb-callout tp-tb-callout-${variant} rounded-2xl p-3.5 border space-y-1.5">
        ${colSpec.title ? `<div class="text-xs font-bold flex items-center gap-1.5"><i data-lucide="${iconName}" class="w-3.5 h-3.5 shrink-0"></i><span>${esc(colSpec.title)}</span></div>` : ''}
        ${colSpec.body ? `<div class="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">${renderRichInlineText(colSpec.body, { multiline: true })}</div>` : ''}
      </div>
    `;
  }

  // =========================================================================
  // 4-PORTAL TIER 1 HEAVY BLOCK RENDERER (LESSONS & CUSTOM GOALS)
  // =========================================================================
  function renderTier1BlockHtml(block, context) {
    const ctx = context || {};
    const portal = ctx.portal || 'tutor';
    const isHe = isHeUi(ctx.isHe);
    if (!block || typeof block !== 'object') return '';

    const bType = String(block.type || 'text').toLowerCase();
    const rawData = block.data !== undefined ? block.data : block;
    const parsed = parseTier1BlockData(rawData, bType) || (typeof rawData === 'object' ? rawData : { body: String(rawData || '') });
    const mergedStyleInput = {
      ...(parsed && parsed._style ? parsed._style : {}),
      ...(block._style || {}),
      ...(block.style || {}),
      teacherOnly: isTeacherOnlyBlockOrSection(block, parsed)
    };

    // HARD PORTAL ISOLATION GATE: Strip Teacher-Only blocks from Student, Parent, and Independent portals
    if (portal !== 'tutor' && mergedStyleInput.teacherOnly) {
      return '';
    }

    const { st, padCls, listGapCls, fontCls, sizeCls, surfaceCls, textAlignCls } = resolveStyleClasses(mergedStyleInput);
    const blockId = String(block.id || ctx.sectionId || ('blk_' + Math.random().toString(36).slice(2, 8)));
    const safeDomKey = `${ctx.entityKind || 'blk'}_${ctx.studentId || ctx.lessonId || 'x'}_${blockId}`.replace(/[^a-zA-Z0-9_-]/g, '');
    const dirAttr = st.dir || 'auto';

    if (bType === 'divider') {
      const lbl = stripUiEmojis(parsed.label || block.title || '');
      return `
        <div id="tp-block-${esc(safeDomKey)}" class="py-2 flex items-center gap-3" data-tp-block-type="divider">
          <div class="flex-1 border-t tp-tb-divider"></div>
          ${lbl ? `<span dir="${dirAttr}" class="text-[11px] font-bold uppercase tracking-wider tp-tb-muted">${esc(lbl)}</span><div class="flex-1 border-t tp-tb-divider"></div>` : ''}
        </div>
      `;
    }

    let innerBodyHtml = '';

    if (bType === 'callout') {
      const variant = VALID_CALLOUTS.has(String(parsed.variant || st.calloutVariant)) && String(parsed.variant || st.calloutVariant) !== 'none'
        ? String(parsed.variant || st.calloutVariant)
        : 'tip';
      const cIcon = sanitizeIconName(parsed.icon || st.icon, variant === 'key' ? 'award' : 'lightbulb');
      const title = stripUiEmojis(parsed.title || block.name || block.title || '');
      const body = String(parsed.body || parsed.text || '').trim();
      if (!title && !body) return '';
      innerBodyHtml = `
        <div dir="${dirAttr}" class="tp-tb-callout tp-tb-callout-${variant} rounded-2xl p-3.5 border space-y-1.5 ${fontCls}">
          ${title ? `<div class="text-xs sm:text-sm font-bold flex items-center gap-2"><i data-lucide="${cIcon}" class="w-4 h-4 shrink-0"></i><span>${esc(title)}</span></div>` : ''}
          ${body ? `<div class="${sizeCls} whitespace-pre-wrap">${renderRichInlineText(body, { multiline: true })}</div>` : ''}
        </div>
      `;
    } else if (bType === 'checklist') {
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      if (items.length === 0) return '';
      innerBodyHtml = `
        <div class="${listGapCls}">
          ${items.map((it, idx) => {
            const itemObj = typeof it === 'string' ? { id: `chk_${idx}`, text: it, checked: false } : it;
            const stateKey = `${safeDomKey}::${itemObj.id || idx}`;
            const isChecked = toolboxChecklistStateMap[stateKey] !== undefined
              ? toolboxChecklistStateMap[stateKey]
              : Boolean(itemObj.checked || itemObj.done);
            return `
              <label dir="${dirAttr}" class="tp-tb-subcard flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer select-none transition">
                <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleToolboxChecklistItem('${esc(stateKey)}', '${esc(ctx.studentId || '')}', '${esc(ctx.goalId || '')}', '${esc(blockId)}', ${idx}, this.checked)" class="mt-0.5 rounded border-slate-700 text-brand-600 focus:ring-brand-500 w-4 h-4 shrink-0 cursor-pointer" />
                <span class="${sizeCls} ${fontCls} flex-1 ${isChecked ? 'line-through opacity-60' : ''}">${renderRichInlineText(itemObj.text || '')}</span>
              </label>
            `;
          }).join('')}
        </div>
      `;
    } else if (bType === 'fill_blank') {
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      if (items.length === 0) return '';
      innerBodyHtml = `
        <div class="${listGapCls}">
          ${items.map((it, idx) => {
            const ansArr = Array.isArray(it.answers) ? it.answers : (it.answer ? [it.answer] : []);
            const ansStr = ansArr.join(', ');
            const revKey = `${safeDomKey}_fb_${idx}`;
            const isRev = Boolean(toolboxFillBlankRevealMap[revKey]);
            return `
              <div dir="${dirAttr}" class="tp-tb-subcard p-3 rounded-xl border space-y-2">
                <div class="${sizeCls} ${fontCls} font-medium">${idx + 1}. ${renderRichInlineText(it.prompt || it.promptWithBlanks || '')}</div>
                <div class="flex items-center gap-2 flex-wrap">
                  <input id="inp-${esc(revKey)}" type="text" dir="auto" placeholder="${isHe ? 'הקלד תשובה לבדיקה...' : 'Type answer to check...'}" onkeydown="if(event.key==='Enter'){ event.preventDefault(); checkToolboxFillBlankInput('${esc(revKey)}', '${esc(ansStr)}'); }" class="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-700 text-xs tp-tb-heading focus:outline-none focus:border-brand-400" />
                  <button type="button" onclick="checkToolboxFillBlankInput('${esc(revKey)}', '${esc(ansStr)}')" class="px-2.5 py-1 rounded-lg bg-brand-600/20 hover:bg-brand-600/30 text-brand-300 border border-brand-500/35 text-[11px] font-bold transition">${isHe ? 'בדוק' : 'Check'}</button>
                  <button type="button" onclick="revealToolboxFillBlank('${esc(revKey)}')" class="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-semibold transition">${isHe ? 'הצג תשובה' : 'Show Answer'}</button>
                  <span id="fb-status-${esc(revKey)}" class="text-xs font-bold ${isRev ? '' : 'hidden'} text-emerald-400">${isRev ? esc(ansStr) : ''}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (bType === 'vocab_cards') {
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      if (items.length === 0) return '';
      innerBodyHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${items.map((it) => `
            <div dir="${it.dir || dirAttr}" class="tp-tb-subcard p-3 rounded-xl border space-y-1">
              <div class="flex items-baseline justify-between gap-2 flex-wrap">
                <span class="text-sm sm:text-base font-extrabold tp-tb-heading ${fontCls}">${esc(it.term || '')}</span>
                ${it.pronunciation ? `<span class="text-[11px] font-mono tp-tb-muted">${esc(it.pronunciation)}</span>` : ''}
              </div>
              <div class="text-xs sm:text-sm tp-tb-body leading-relaxed">${renderRichInlineText(it.definition || '')}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (bType === 'practice_timer') {
      const mins = Math.max(1, Number(parsed.minutes || (parsed.seconds ? Math.round(parsed.seconds / 60) : 5)) || 5);
      const tState = toolboxPracticeTimerMap[safeDomKey] || { remainingSec: mins * 60, totalSec: mins * 60, running: false };
      const mm = String(Math.floor(tState.remainingSec / 60)).padStart(2, '0');
      const ss = String(tState.remainingSec % 60).padStart(2, '0');
      innerBodyHtml = `
        <div dir="${dirAttr}" class="tp-tb-subcard p-3.5 rounded-2xl border flex items-center justify-between gap-3 flex-wrap">
          <div class="space-y-0.5 min-w-0 flex-1">
            <div class="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <i data-lucide="clock" class="w-3.5 h-3.5 shrink-0"></i>
              <span>${isHe ? `טיימר תרגול (${mins} דק׳)` : `Practice Timer (${mins}m)`}</span>
            </div>
            ${parsed.prompt ? `<div class="${sizeCls} ${fontCls} tp-tb-body">${renderRichInlineText(parsed.prompt)}</div>` : ''}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span id="tb-timer-disp-${esc(safeDomKey)}" class="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 font-mono text-sm font-extrabold text-amber-300">${mm}:${ss}</span>
            <button type="button" onclick="toggleToolboxPracticeTimer('${esc(safeDomKey)}', ${mins * 60})" class="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white keep-white text-xs font-bold transition">${tState.running ? (isHe ? 'השהה' : 'Pause') : (isHe ? 'התחל' : 'Start')}</button>
            <button type="button" onclick="resetToolboxPracticeTimer('${esc(safeDomKey)}', ${mins * 60})" class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition">${isHe ? 'אפס' : 'Reset'}</button>
          </div>
        </div>
      `;
    } else if (bType === 'inline_pdf') {
      innerBodyHtml = renderColumnMediaOrCalloutHtml({
        kind: 'pdf',
        title: parsed.title || block.name || (isHe ? 'מסמך PDF' : 'PDF Document'),
        pdfUrl: parsed.pdfUrl || parsed.url || '',
        pdfMode: parsed.pdfMode === 'pages' ? 'pages' : 'all',
        selectedPages: parsed.selectedPages || [],
        caption: parsed.caption || parsed.note || '',
        dir: dirAttr
      }, { ...ctx, blockId: safeDomKey });
    } else if (bType === 'audio_clip') {
      innerBodyHtml = renderColumnMediaOrCalloutHtml({
        kind: 'audio',
        title: parsed.title || block.name || (isHe ? 'הקלטת שמע' : 'Audio Clip'),
        audioUrl: parsed.audioUrl || parsed.url || '',
        dir: dirAttr
      }, { ...ctx, blockId: safeDomKey });
    } else if (bType === 'image_gallery') {
      const items = Array.isArray(parsed.items) ? parsed.items.filter(x => x && (x.url || x.imageUrl)) : [];
      if (items.length === 0 && parsed.url) items.push({ url: parsed.url, caption: parsed.caption || '' });
      if (items.length === 0) return '';
      innerBodyHtml = `
        <div class="grid grid-cols-1 ${items.length > 1 ? 'sm:grid-cols-2' : ''} gap-3">
          ${items.map(img => renderColumnMediaOrCalloutHtml({
            kind: 'image',
            imageUrl: img.url || img.imageUrl,
            caption: img.caption || img.title || '',
            dir: dirAttr
          }, ctx)).join('')}
        </div>
      `;
    } else if (bType === 'video_embed') {
      innerBodyHtml = renderColumnMediaOrCalloutHtml({
        kind: 'video',
        title: parsed.title || block.name || '',
        url: parsed.url || '',
        body: parsed.note || parsed.caption || '',
        dir: dirAttr
      }, ctx);
    } else if (bType === 'link_card') {
      innerBodyHtml = renderColumnMediaOrCalloutHtml({
        kind: 'link_card',
        title: parsed.title || block.name || parsed.url || '',
        url: parsed.url || '',
        body: parsed.description || parsed.note || '',
        dir: dirAttr
      }, ctx);
    } else if (bType === 'cross_link') {
      const label = stripUiEmojis(parsed.label || block.name || (isHe ? 'פתח חומר מקושר' : 'Open Linked Material'));
      const targetKind = String(parsed.targetKind || 'booklet_page');
      const pageNum = Number(parsed.pageNum) || 1;
      innerBodyHtml = `
        <button type="button" onclick="openToolboxCrossLink('${esc(targetKind)}', '${esc(parsed.courseId || ctx.courseId || '')}', '${esc(parsed.lessonId || ctx.lessonId || '')}', ${pageNum}, '${esc(parsed.pdfUrl || '')}')" class="tp-tb-subcard w-full text-left rtl:text-right p-3 rounded-xl border hover:border-brand-400 transition flex items-center justify-between gap-2">
          <span class="flex items-center gap-2 min-w-0">
            <i data-lucide="compass" class="w-4 h-4 text-brand-400 shrink-0"></i>
            <span dir="${dirAttr}" class="text-xs sm:text-sm font-bold tp-tb-heading truncate">${esc(label)}</span>
          </span>
          <span class="px-2 py-0.5 rounded-lg bg-brand-500/15 text-brand-300 border border-brand-500/30 text-[11px] font-mono font-bold shrink-0">
            ${targetKind === 'lesson' ? (isHe ? 'שיעור' : 'Lesson') : (isHe ? `עמ׳ ${pageNum}` : `Pg ${pageNum}`)}
          </span>
        </button>
      `;
    } else if (bType === 'multi_column') {
      const leftItems = Array.isArray(parsed.leftItems) ? parsed.leftItems : [];
      const leftBody = String(parsed.leftBody || parsed.body || '').trim();
      const leftHtml = `
        <div dir="${dirAttr}" class="space-y-2 ${fontCls} ${sizeCls}">
          ${parsed.leftTitle ? `<div class="text-xs sm:text-sm font-extrabold tp-tb-heading">${esc(stripUiEmojis(parsed.leftTitle))}</div>` : ''}
          ${leftBody ? `<div class="whitespace-pre-wrap tp-tb-body">${renderRichInlineText(leftBody, { multiline: true })}</div>` : ''}
          ${leftItems.length > 0 ? `<ul class="${listGapCls}">${leftItems.map(li => `<li class="flex items-start gap-2"><span class="text-brand-400 font-bold shrink-0">•</span><span class="flex-1 tp-tb-body">${renderRichInlineText(li)}</span></li>`).join('')}</ul>` : ''}
        </div>
      `;
      const rightColSpec = parsed.rightColumn || st.rightColumn || null;
      const rightHtml = renderColumnMediaOrCalloutHtml(rightColSpec, { ...ctx, blockId: safeDomKey });
      const gridColsCls = rightHtml
        ? (st.twoColRatio === '60-40' ? 'grid grid-cols-1 md:grid-cols-12 gap-4 items-start' : 'grid grid-cols-1 md:grid-cols-2 gap-4 items-start')
        : 'space-y-2';
      innerBodyHtml = rightHtml
        ? (st.twoColRatio === '60-40'
          ? `<div class="${gridColsCls}"><div class="md:col-span-7">${leftHtml}</div><div class="md:col-span-5">${rightHtml}</div></div>`
          : `<div class="${gridColsCls}"><div>${leftHtml}</div><div>${rightHtml}</div></div>`)
        : leftHtml;
    } else if (bType === 'flashcards' && Array.isArray(parsed.items)) {
      innerBodyHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${parsed.items.map((fc, idx) => {
            const fId = `tbfc-${safeDomKey}-${idx}`;
            return `
              <div onclick="if(typeof flipReaderCard==='function'){ flipReaderCard('${esc(fId)}'); }" class="tp-tb-subcard p-3.5 rounded-xl border hover:border-brand-400 cursor-pointer transition space-y-1">
                <div id="${esc(fId)}-front" dir="${dirAttr}" class="text-xs sm:text-sm font-bold tp-tb-heading">${esc(fc.front || '')}<span class="block text-[10px] font-mono tp-tb-muted mt-1.5">${isHe ? 'לחץ להיפוך' : 'Tap to flip'}</span></div>
                <div id="${esc(fId)}-back" dir="${dirAttr}" class="hidden text-xs sm:text-sm text-emerald-400 font-medium">${renderRichInlineText(fc.back || '')}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (bType === 'table' && (Array.isArray(parsed.headers) || Array.isArray(parsed.rows))) {
      const headers = Array.isArray(parsed.headers) ? parsed.headers : [];
      const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
      innerBodyHtml = `
        <div class="overflow-x-auto">
          <table class="w-full text-xs sm:text-sm border-collapse">
            ${headers.length ? `<thead><tr class="border-b tp-tb-divider">${headers.map(h => `<th dir="${dirAttr}" class="p-2 text-left rtl:text-right font-bold tp-tb-heading">${esc(h)}</th>`).join('')}</tr></thead>` : ''}
            <tbody>
              ${rows.map(r => `<tr class="border-b tp-tb-divider">${(Array.isArray(r) ? r : []).map(cell => `<td dir="${dirAttr}" class="p-2 tp-tb-body">${renderRichInlineText(cell)}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (bType === 'list' && Array.isArray(parsed.items)) {
      innerBodyHtml = `
        <ul class="${listGapCls} ${fontCls} ${sizeCls}">
          ${parsed.items.map(it => `<li dir="${dirAttr}" class="flex items-start gap-2 tp-tb-body"><span class="text-brand-400 font-bold shrink-0">•</span><span class="flex-1">${renderRichInlineText(it)}</span></li>`).join('')}
        </ul>
      `;
    } else if (bType === 'steps' && Array.isArray(parsed.steps)) {
      innerBodyHtml = `
        <ol class="${listGapCls} ${fontCls} ${sizeCls}">
          ${parsed.steps.map((step, i) => `<li dir="${dirAttr}" class="tp-tb-subcard p-2.5 rounded-xl border flex items-start gap-2.5"><span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 font-mono text-xs font-bold shrink-0">${i + 1}</span><span class="flex-1 tp-tb-body">${renderRichInlineText(step.text || step)}</span>${step.mins ? `<span class="text-[11px] font-mono tp-tb-muted shrink-0">${esc(step.mins)}</span>` : ''}</li>`).join('')}
        </ol>
      `;
    } else if (bType === 'quote') {
      innerBodyHtml = `
        <div class="space-y-2 ${fontCls}">
          ${parsed.citation ? `<div dir="${dirAttr}" class="text-xs font-bold text-sky-400">${esc(parsed.citation)}</div>` : ''}
          ${parsed.quote ? `<blockquote dir="${parsed.rtl ? 'rtl' : dirAttr}" class="p-3.5 rounded-xl bg-slate-950/60 border-l-4 rtl:border-l-0 rtl:border-r-4 border-sky-400 ${sizeCls} tp-tb-heading whitespace-pre-wrap">${renderRichInlineText(parsed.quote, { multiline: true })}</blockquote>` : ''}
          ${parsed.meaning ? `<div dir="${dirAttr}" class="text-xs sm:text-sm tp-tb-body whitespace-pre-wrap">${renderRichInlineText(parsed.meaning, { multiline: true })}</div>` : ''}
        </div>
      `;
    } else {
      const txt = String(parsed.body || parsed.summary || parsed.cue || parsed.text || '').trim();
      if (!txt && !(st.layoutCols === 2 && st.rightColumn)) return '';
      innerBodyHtml = txt
        ? `<div dir="${dirAttr}" class="${fontCls} ${sizeCls} ${textAlignCls} tp-tb-body whitespace-pre-wrap">${renderRichInlineText(txt, { multiline: true })}</div>`
        : '';
    }

    // Apply 2-column wrapper on any standard block when `style.layoutCols === 2` and `style.rightColumn` is set
    if (bType !== 'multi_column' && st.layoutCols === 2 && st.rightColumn) {
      const rightColHtml = renderColumnMediaOrCalloutHtml(st.rightColumn, { ...ctx, blockId: safeDomKey });
      if (rightColHtml) {
        innerBodyHtml = st.twoColRatio === '60-40'
          ? `<div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start"><div class="md:col-span-7">${innerBodyHtml}</div><div class="md:col-span-5">${rightColHtml}</div></div>`
          : `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start"><div>${innerBodyHtml}</div><div>${rightColHtml}</div></div>`;
      }
    }

    // Cover header, heading, badges, and Teacher-Only Tutor pill
    const coverHtml = st.coverHeader ? `
      <div class="tp-tb-cover rounded-xl px-3.5 py-2.5 border border-brand-500/25 bg-brand-500/10 flex items-center gap-2.5">
        <i data-lucide="${esc(st.coverHeader.icon || 'book-open')}" class="w-4 h-4 text-brand-400 shrink-0"></i>
        <div class="min-w-0">
          ${st.coverHeader.title ? `<div dir="${dirAttr}" class="text-xs sm:text-sm font-extrabold tp-tb-heading">${esc(st.coverHeader.title)}</div>` : ''}
          ${st.coverHeader.subtitle ? `<div dir="${dirAttr}" class="text-[11px] tp-tb-muted">${esc(st.coverHeader.subtitle)}</div>` : ''}
        </div>
      </div>
    ` : '';

    const blockTitle = stripUiEmojis(st.headingText || block.title || block.name || '');
    const headingTag = st.headingLevel === 'h1' ? 'h2' : (st.headingLevel === 'h2' ? 'h3' : 'h4');
    const headingSize = st.headingLevel === 'h1'
      ? 'text-lg sm:text-xl font-extrabold'
      : (st.headingLevel === 'h2' ? 'text-base sm:text-lg font-extrabold' : 'text-xs sm:text-sm font-bold');

    const badgesHtml = (st.badges.length > 0 || (portal === 'tutor' && st.teacherOnly)) ? `
      <div class="flex items-center gap-1.5 flex-wrap">
        ${(portal === 'tutor' && st.teacherOnly) ? `<span class="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px] font-bold inline-flex items-center gap-1"><i data-lucide="eye-off" class="w-3 h-3"></i><span>${isHe ? 'למורה בלבד' : 'Teacher Only'}</span></span>` : ''}
        ${st.badges.map(b => `<span class="px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-300 border border-brand-500/30 text-[10px] font-bold">${esc(b)}</span>`).join('')}
      </div>
    ` : '';

    const headerRowHtml = (blockTitle || badgesHtml || st.collapsible) ? `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 min-w-0 flex-1">
          ${st.icon ? `<i data-lucide="${esc(st.icon)}" class="w-4 h-4 text-brand-400 shrink-0"></i>` : ''}
          ${blockTitle ? `<${headingTag} dir="${dirAttr}" class="${headingSize} tp-tb-heading truncate">${esc(blockTitle)}</${headingTag}>` : ''}
        </div>
        ${badgesHtml}
      </div>
    ` : '';

    if (st.collapsible) {
      const accKey = `acc_${safeDomKey}`;
      const isOpen = toolboxAccordionOpenMap[accKey] !== undefined ? toolboxAccordionOpenMap[accKey] : st.defaultOpen;
      return `
        <div id="tp-block-${esc(safeDomKey)}" dir="${dirAttr}" class="tp-tb-card ${surfaceCls} rounded-2xl border overflow-hidden" data-tp-block-type="${esc(bType)}" data-tp-spacing="${esc(st.spacing)}">
          <button type="button" onclick="toggleToolboxAccordion('${esc(accKey)}')" aria-expanded="${isOpen ? 'true' : 'false'}" class="w-full px-4 py-3 flex items-center justify-between gap-2 text-left rtl:text-right hover:bg-white/[0.03] transition">
            <span class="flex items-center gap-2 min-w-0">
              <i data-lucide="${esc(st.icon || 'layers')}" class="w-4 h-4 text-brand-400 shrink-0"></i>
              <span class="text-xs sm:text-sm font-bold tp-tb-heading truncate">${esc(blockTitle || (isHe ? 'פרטים נוספים' : 'Study Details'))}</span>
            </span>
            <span class="flex items-center gap-1.5 shrink-0">
              ${(portal === 'tutor' && st.teacherOnly) ? `<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px]">${isHe ? 'למורה בלבד' : 'Teacher Only'}</span>` : ''}
              <i id="chev-${esc(accKey)}" data-lucide="chevron-down" class="w-4 h-4 tp-tb-muted transition-transform" style="${isOpen ? 'transform:rotate(180deg);' : ''}"></i>
            </span>
          </button>
          <div id="body-${esc(accKey)}" class="${isOpen ? '' : 'hidden'} ${padCls} border-t tp-tb-divider">
            ${coverHtml}
            ${innerBodyHtml}
          </div>
        </div>
      `;
    }

    return `
      <div id="tp-block-${esc(safeDomKey)}" dir="${dirAttr}" class="tp-tb-card ${surfaceCls} ${padCls} rounded-2xl border ${st.teacherOnly ? 'border-dashed' : ''}" data-tp-block-type="${esc(bType)}" data-tp-spacing="${esc(st.spacing)}">
        ${coverHtml}
        ${headerRowHtml}
        ${innerBodyHtml}
      </div>
    `;
  }

  // =========================================================================
  // WRAP EXISTING LESSON SECTIONS WITH TIER 1 LAYOUT, SPACING & TYPOGRAPHY
  // =========================================================================
  function wrapExistingLessonSectionHtml(innerCardHtml, sec, parsedData, context) {
    const ctx = context || {};
    const portal = ctx.portal || 'tutor';
    if (!innerCardHtml) return '';
    if (portal !== 'tutor' && isTeacherOnlyBlockOrSection(sec, parsedData)) {
      return '';
    }
    const rawStyle = {
      ...(sec && sec._style ? sec._style : {}),
      ...(parsedData && parsedData._style ? parsedData._style : {}),
      ...(sec && sec.teacher_only ? { teacherOnly: true } : {})
    };
    const hasCustomStyle =
      Number(rawStyle.layoutCols) === 2 ||
      Boolean(rawStyle.spacing && rawStyle.spacing !== 'normal') ||
      Boolean(rawStyle.fontPreset && rawStyle.fontPreset !== 'sans') ||
      Boolean(rawStyle.sizePreset && rawStyle.sizePreset !== 'md') ||
      Boolean(rawStyle.dir && rawStyle.dir !== 'auto') ||
      Boolean(rawStyle.coverHeader) ||
      (Array.isArray(rawStyle.badges) && rawStyle.badges.length > 0);

    if (!hasCustomStyle) return innerCardHtml;

    const { st, fontCls, sizeCls } = resolveStyleClasses(rawStyle);
    const spacingAttr = `data-tp-spacing="${esc(st.spacing)}" data-tp-font="${esc(st.fontPreset)}" data-tp-size="${esc(st.sizePreset)}"`;
    const dirAttr = st.dir !== 'auto' ? `dir="${esc(st.dir)}"` : '';
    const rightColHtml = (st.layoutCols === 2 && st.rightColumn)
      ? renderColumnMediaOrCalloutHtml(st.rightColumn, { ...ctx, blockId: sec && sec.id })
      : '';

    if (rightColHtml) {
      return `
        <div ${dirAttr} ${spacingAttr} class="tp-tb-styled-section ${fontCls} ${sizeCls} grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div class="md:col-span-7">${innerCardHtml}</div>
          <div class="md:col-span-5">${rightColHtml}</div>
        </div>
      `;
    }
    return `<div ${dirAttr} ${spacingAttr} class="tp-tb-styled-section tp-tb-spacing-${esc(st.spacing)} ${fontCls} ${sizeCls}">${innerCardHtml}</div>`;
  }

  // =========================================================================
  // TUTOR STUDIO LESSON SECTION COMPACT STYLE & LAYOUT TOOLBAR
  // =========================================================================
  function renderLessonSectionStyleToolbarHtml(courseId, lessonId, sec, rawVal, explicitIsHe) {
    if (!sec || !sec.id) return '';
    const isHe = isHeUi(explicitIsHe);
    const parsed = (typeof root.parseStructuredSectionData === 'function')
      ? root.parseStructuredSectionData(rawVal, sec.type)
      : {};
    const curStyle = normalizeBlockStyle({
      ...(sec._style || {}),
      ...(parsed && typeof parsed === 'object' && parsed._style ? parsed._style : {}),
      teacherOnly: isTeacherOnlyBlockOrSection(sec, parsed)
    });
    const key = `${lessonId}::${sec.id}`;
    const isOpen = Boolean(sectionStylePopoverOpenMap[key]);
    const rightPdf = (curStyle.rightColumn && curStyle.rightColumn.pdfUrl) || '';
    const rightPages = (curStyle.rightColumn && Array.isArray(curStyle.rightColumn.selectedPages))
      ? curStyle.rightColumn.selectedPages.join(', ')
      : '';

    return `
      <div class="pt-1">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <button type="button" onclick="toggleToolboxSectionStylePanel('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}')" class="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1.5 transition">
            <i data-lucide="sliders-horizontal" class="w-3 h-3 text-brand-400"></i>
            <span>${isHe ? 'עיצוב ופריסה' : 'Layout & Style'}</span>
          </button>
          <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-mono text-slate-400">
            ${curStyle.layoutCols === 2 ? `<span class="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">2-Col</span>` : ''}
            ${curStyle.spacing !== 'normal' ? `<span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">${esc(curStyle.spacing)}</span>` : ''}
            ${curStyle.dir !== 'auto' ? `<span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">${esc(curStyle.dir)}</span>` : ''}
            ${curStyle.teacherOnly ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">${isHe ? 'למורה בלבד' : 'Teacher Only'}</span>` : ''}
          </div>
        </div>
        ${isOpen ? `
          <div class="mt-2 p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5 text-xs">
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <label class="space-y-1">
                <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'ריווח' : 'Spacing'}</span>
                <select onchange="applyStudioSectionStylePatch('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', { spacing: this.value })" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                  <option value="compact" ${curStyle.spacing === 'compact' ? 'selected' : ''}>${isHe ? 'צפוף' : 'Compact'}</option>
                  <option value="normal" ${curStyle.spacing === 'normal' ? 'selected' : ''}>${isHe ? 'רגיל' : 'Normal'}</option>
                  <option value="airy" ${curStyle.spacing === 'airy' ? 'selected' : ''}>${isHe ? 'מרווח' : 'Airy'}</option>
                </select>
              </label>
              <label class="space-y-1">
                <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'עמודות' : 'Columns'}</span>
                <select onchange="applyStudioSectionStylePatch('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', { layoutCols: Number(this.value) })" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                  <option value="1" ${curStyle.layoutCols === 1 ? 'selected' : ''}>${isHe ? 'עמודה 1' : '1 Column'}</option>
                  <option value="2" ${curStyle.layoutCols === 2 ? 'selected' : ''}>${isHe ? '2 עמודות' : '2 Columns'}</option>
                </select>
              </label>
              <label class="space-y-1">
                <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'גופן' : 'Font'}</span>
                <select onchange="applyStudioSectionStylePatch('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', { fontPreset: this.value })" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                  <option value="sans" ${curStyle.fontPreset === 'sans' ? 'selected' : ''}>Clean Sans</option>
                  <option value="serif" ${curStyle.fontPreset === 'serif' ? 'selected' : ''}>Classic Serif</option>
                  <option value="study" ${curStyle.fontPreset === 'study' ? 'selected' : ''}>Study</option>
                </select>
              </label>
              <label class="space-y-1">
                <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'גודל טקסט' : 'Size'}</span>
                <select onchange="applyStudioSectionStylePatch('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', { sizePreset: this.value })" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                  <option value="sm" ${curStyle.sizePreset === 'sm' ? 'selected' : ''}>Small</option>
                  <option value="md" ${curStyle.sizePreset === 'md' ? 'selected' : ''}>Medium</option>
                  <option value="lg" ${curStyle.sizePreset === 'lg' ? 'selected' : ''}>Large</option>
                </select>
              </label>
              <label class="space-y-1">
                <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'כיוון' : 'Direction'}</span>
                <select onchange="applyStudioSectionStylePatch('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', { dir: this.value })" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                  <option value="auto" ${curStyle.dir === 'auto' ? 'selected' : ''}>Auto</option>
                  <option value="ltr" ${curStyle.dir === 'ltr' ? 'selected' : ''}>LTR (EN)</option>
                  <option value="rtl" ${curStyle.dir === 'rtl' ? 'selected' : ''}>RTL (HE)</option>
                </select>
              </label>
            </div>
            <div class="flex items-center justify-between gap-2 flex-wrap pt-1">
              <label class="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" ${curStyle.teacherOnly ? 'checked' : ''} onchange="applyStudioSectionStylePatch('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', { teacherOnly: this.checked })" class="rounded border-slate-700 text-brand-600 bg-slate-900 w-3.5 h-3.5" />
                <span>${isHe ? 'בלוק למורה בלבד (מוסתר מתלמיד והורה)' : 'Teacher-Only Block (Hidden in Student & Parent Portals)'}</span>
              </label>
            </div>
            ${curStyle.layoutCols === 2 ? `
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                <input type="text" dir="ltr" value="${esc(rightPdf)}" placeholder="${isHe ? 'קישור PDF לעמודה הימנית...' : 'Right-column PDF URL...'}" onchange="applyStudioSectionRightColPdf('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', this.value, null)" class="sm:col-span-2 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                <input type="text" dir="ltr" value="${esc(rightPages)}" placeholder="${isHe ? 'עמודים (למשל 3-5, ריק=הכל)' : 'Pages (e.g. 3-5, blank=Full)'}" onchange="applyStudioSectionRightColPdf('${esc(courseId)}', '${esc(lessonId)}', '${esc(sec.id)}', null, this.value)" class="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono" />
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  // =========================================================================
  // CUSTOM GOALS HEAVY TOOLBOX RENDERER & INLINE EDITOR
  // =========================================================================
  function renderGoalBlocksReadOnlyHtml(studentId, goalObj, options) {
    const opts = options || {};
    const portal = opts.portal || 'tutor';
    const isHe = isHeUi(opts.isHe);
    const blocks = (goalObj && Array.isArray(goalObj.blocks)) ? goalObj.blocks : [];
    if (blocks.length === 0) return '';

    const rendered = blocks.map(blk => renderTier1BlockHtml(blk, {
      portal,
      mode: 'read',
      entityKind: 'goal',
      studentId,
      goalId: goalObj.id || '',
      isHe
    })).filter(Boolean);

    if (rendered.length === 0) return '';
    return `<div class="space-y-2.5 pt-1" data-tp-goal-blocks="${esc(goalObj.id || '')}">${rendered.join('')}</div>`;
  }

  function renderGoalBlocksEditorHtml(studentId, goalObj, explicitIsHe) {
    if (!goalObj || !goalObj.id) return '';
    const isHe = isHeUi(explicitIsHe);
    const gid = String(goalObj.id);
    const blocks = Array.isArray(goalObj.blocks) ? goalObj.blocks : [];
    const openKey = `${studentId}::${gid}`;
    const isOpen = Boolean(goalBlocksEditorOpenMap[openKey]);

    return `
      <div class="pt-2 border-t border-slate-800/70 space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <button type="button" onclick="toggleGoalRichBlocksEditor('${esc(studentId)}', '${esc(gid)}')" class="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1.5 transition">
            <i data-lucide="layers" class="w-3 h-3 text-brand-400"></i>
            <span>${isHe ? `בלוקים ועיצוב מתקדם (${blocks.length})` : `Study Blocks & Layout (${blocks.length})`}</span>
          </button>
        </div>
        ${isOpen ? `
          <div class="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5 text-xs">
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" onclick="quickAddGoalToolboxBlock('${esc(studentId)}', '${esc(gid)}', 'checklist')" class="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1"><i data-lucide="check-square" class="w-3 h-3 text-emerald-400"></i><span>${isHe ? '+ צ׳קליסט' : '+ Checklist'}</span></button>
              <button type="button" onclick="quickAddGoalToolboxBlock('${esc(studentId)}', '${esc(gid)}', 'callout')" class="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1"><i data-lucide="lightbulb" class="w-3 h-3 text-amber-400"></i><span>${isHe ? '+ תיבת טיפ' : '+ Tip Box'}</span></button>
              <button type="button" onclick="quickAddGoalToolboxBlock('${esc(studentId)}', '${esc(gid)}', 'vocab_cards')" class="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1"><i data-lucide="bookmark" class="w-3 h-3 text-teal-400"></i><span>${isHe ? '+ אוצר מילים' : '+ Vocab'}</span></button>
              <button type="button" onclick="quickAddGoalToolboxBlock('${esc(studentId)}', '${esc(gid)}', 'practice_timer')" class="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1"><i data-lucide="clock" class="w-3 h-3 text-amber-400"></i><span>${isHe ? '+ טיימר' : '+ Timer'}</span></button>
              <button type="button" onclick="quickAddGoalToolboxBlock('${esc(studentId)}', '${esc(gid)}', 'teacher_note')" class="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1"><i data-lucide="eye-off" class="w-3 h-3 text-slate-400"></i><span>${isHe ? '+ הערה למורה' : '+ Teacher Note'}</span></button>
            </div>
            ${blocks.length > 0 ? `
              <div class="space-y-2">
                ${blocks.map((blk, bIdx) => {
                  const bTitle = stripUiEmojis(blk.title || (blk.style && blk.style.headingText) || blk.type || `Block ${bIdx + 1}`);
                  const bBody = blk.type === 'checklist'
                    ? ((blk.data && Array.isArray(blk.data.items)) ? blk.data.items.map(x => x.text || x).join('\n') : '')
                    : (blk.type === 'vocab_cards'
                      ? ((blk.data && Array.isArray(blk.data.items)) ? blk.data.items.map(x => `${x.term || ''}: ${x.definition || ''}`).join('\n') : '')
                      : String((blk.data && (blk.data.body || blk.data.prompt)) || blk.body || ''));
                  const isTO = isTeacherOnlyBlockOrSection(blk, blk.data);
                  return `
                    <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                      <div class="flex items-center justify-between gap-2">
                        <input type="text" dir="auto" value="${esc(bTitle)}" onchange="updateGoalToolboxBlockText('${esc(studentId)}', '${esc(gid)}', '${esc(blk.id)}', 'title', this.value)" class="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-white" />
                        ${isTO ? `<span class="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">${isHe ? 'למורה' : 'Teacher'}</span>` : ''}
                        <button type="button" onclick="removeGoalToolboxBlock('${esc(studentId)}', '${esc(gid)}', '${esc(blk.id)}')" class="p-1 rounded-lg text-slate-400 hover:text-rose-400 transition" title="${isHe ? 'הסר בלוק' : 'Remove block'}"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                      </div>
                      <textarea rows="2" dir="auto" onchange="updateGoalToolboxBlockText('${esc(studentId)}', '${esc(gid)}', '${esc(blk.id)}', 'body', this.value)" placeholder="${isHe ? 'שורה אחת לכל פריט / תוכן הבלוק...' : 'One item per line / block content...'}" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 resize-y">${esc(bBody)}</textarea>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<p class="text-[11px] text-slate-400">${isHe ? 'הוסף צ׳קליסט, תיבת טיפ, אוצר מילים, טיימר או הערה פרטית למורה.' : 'Add checklists, tip boxes, vocabulary cards, timers, or private teacher cues to this goal.'}</p>`}
          </div>
        ` : ''}
      </div>
    `;
  }

  // =========================================================================
  // TIER 2: MEDIUM TOOLBOX (HOMEWORK & RECAPS)
  // =========================================================================
  function normalizeHomeworkToolboxMeta(hwItem) {
    const it = (hwItem && typeof hwItem === 'object') ? hwItem : {};
    const fmt = (it.formatting && typeof it.formatting === 'object') ? it.formatting : {};
    const listStyle = ['plain', 'bullets', 'numbered'].includes(fmt.listStyle) ? fmt.listStyle : 'plain';
    const dir = VALID_DIRS.has(String(fmt.dir || '').toLowerCase()) ? String(fmt.dir).toLowerCase() : 'auto';
    const spacing = VALID_SPACINGS.has(String(fmt.spacing || '').toLowerCase()) ? String(fmt.spacing).toLowerCase() : 'normal';
    const checklist = Array.isArray(it.checklist)
      ? it.checklist.map((c, idx) => (typeof c === 'string'
        ? { id: `hwc_${idx + 1}`, text: stripUiEmojis(c), done: false }
        : { id: String(c.id || `hwc_${idx + 1}`), text: stripUiEmojis(c.text || ''), done: Boolean(c.done || c.checked) }
      )).filter(c => c.text)
      : [];
    const linkCards = Array.isArray(it.linkCards)
      ? it.linkCards.filter(l => l && l.url).map(l => ({ title: stripUiEmojis(l.title || l.url), url: String(l.url).trim() }))
      : [];
    return {
      formatting: {
        heading: stripUiEmojis(fmt.heading || ''),
        listStyle,
        calloutTip: stripUiEmojis(fmt.calloutTip || ''),
        icon: fmt.icon ? sanitizeIconName(fmt.icon, 'clipboard-list') : '',
        dir,
        spacing
      },
      checklist,
      confidenceCheckIn: Boolean(it.confidenceCheckIn),
      studentConfidence: String(it.studentConfidence || ''),
      requestAudioSubmission: Boolean(it.requestAudioSubmission),
      linkCards
    };
  }

  function getCalmConfidenceChoices(isHe) {
    return [
      { key: 'tricky', icon: 'help-circle', label: isHe ? 'צריך עוד חיזוק' : 'Need more help', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
      { key: 'better', icon: 'trending-up', label: isHe ? 'מתקדם יפה' : 'Getting there', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35' },
      { key: 'nailed', icon: 'check-circle-2', label: isHe ? 'מרגיש בטוח' : 'Feel confident', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' }
    ];
  }

  function renderHomeworkFormattedBodyHtml(item, options) {
    const opts = options || {};
    const portal = opts.portal || 'tutor';
    const isHe = isHeUi(opts.isHe);
    const studentId = String(opts.studentId || '');
    if (!item) return '';

    const meta = normalizeHomeworkToolboxMeta(item);
    const fmt = meta.formatting;
    const dirAttr = fmt.dir || 'auto';
    const gapCls = fmt.spacing === 'compact' ? 'space-y-1.5' : (fmt.spacing === 'airy' ? 'space-y-4' : 'space-y-2.5');
    const rawTask = typeof root.formatReadableMultilineText === 'function'
      ? root.formatReadableMultilineText(item.task || '')
      : String(item.task || '').trim();
    const lines = rawTask ? rawTask.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : [];

    let taskBodyHtml = '';
    if (fmt.listStyle === 'bullets' && lines.length > 0) {
      taskBodyHtml = `<ul dir="${dirAttr}" class="space-y-1.5 text-sm sm:text-base tp-tb-body">${lines.map(l => `<li class="flex items-start gap-2"><span class="text-brand-400 font-bold shrink-0">•</span><span class="flex-1">${renderRichInlineText(l.replace(/^[•\-*]\s*/, ''))}</span></li>`).join('')}</ul>`;
    } else if (fmt.listStyle === 'numbered' && lines.length > 0) {
      taskBodyHtml = `<ol dir="${dirAttr}" class="space-y-1.5 text-sm sm:text-base tp-tb-body">${lines.map((l, idx) => `<li class="flex items-start gap-2"><span class="font-mono text-brand-400 font-bold shrink-0">${idx + 1}.</span><span class="flex-1">${renderRichInlineText(l.replace(/^\d+[.)]\s*/, ''))}</span></li>`).join('')}</ol>`;
    } else if (rawTask) {
      const sizeCls = portal === 'tutor' ? 'text-sm font-bold' : 'text-base sm:text-lg font-semibold';
      taskBodyHtml = `<div dir="${dirAttr}" class="${sizeCls} tp-tb-heading leading-relaxed whitespace-pre-wrap break-words">${renderRichInlineText(rawTask, { multiline: true })}</div>`;
    }

    const headingHtml = fmt.heading ? `
      <div dir="${dirAttr}" class="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-brand-400 flex items-center gap-1.5">
        <i data-lucide="${esc(fmt.icon || 'clipboard-list')}" class="w-3.5 h-3.5 shrink-0"></i>
        <span>${esc(fmt.heading)}</span>
      </div>
    ` : '';

    const calloutHtml = fmt.calloutTip ? `
      <div dir="${dirAttr}" class="tp-tb-callout tp-tb-callout-tip rounded-xl p-3 border flex items-start gap-2 text-xs sm:text-sm">
        <i data-lucide="lightbulb" class="w-4 h-4 shrink-0 mt-0.5"></i>
        <div class="flex-1 leading-relaxed">${renderRichInlineText(fmt.calloutTip)}</div>
      </div>
    ` : '';

    const checklistHtml = meta.checklist.length > 0 ? `
      <div class="space-y-1.5 pt-1" data-tp-hw-checklist="${esc(item.id || '')}">
        ${meta.checklist.map((step, idx) => `
          <label dir="${dirAttr}" class="tp-tb-subcard flex items-center gap-2.5 px-3 py-2 rounded-xl border ${portal === 'parent' ? '' : 'cursor-pointer'} select-none">
            <input type="checkbox" ${step.done ? 'checked' : ''} ${portal === 'parent' ? 'disabled' : ''} onchange="toggleHomeworkChecklistStep('${esc(studentId)}', '${esc(item.id || '__primary__')}', ${idx}, this.checked)" class="rounded border-slate-700 text-brand-600 bg-slate-900 w-4 h-4 shrink-0" />
            <span class="text-xs sm:text-sm flex-1 ${step.done ? 'line-through opacity-60' : 'tp-tb-body'}">${renderRichInlineText(step.text)}</span>
          </label>
        `).join('')}
      </div>
    ` : '';

    const linkCardsHtml = meta.linkCards.length > 0 ? `
      <div class="space-y-1.5">
        ${meta.linkCards.map(lc => `
          <a href="${esc(lc.url)}" target="_blank" rel="noopener noreferrer" class="tp-tb-subcard flex items-center justify-between gap-2 px-3 py-2 rounded-xl border hover:border-sky-400/60 text-xs font-bold text-sky-300 transition">
            <span class="flex items-center gap-1.5 truncate"><i data-lucide="link" class="w-3.5 h-3.5 shrink-0"></i><span class="truncate">${esc(lc.title)}</span></span>
            <i data-lucide="external-link" class="w-3.5 h-3.5 shrink-0"></i>
          </a>
        `).join('')}
      </div>
    ` : '';

    const audioPromptBannerHtml = (meta.requestAudioSubmission && (portal === 'student' || portal === 'independent')) ? `
      <div class="px-3.5 py-2.5 rounded-xl bg-indigo-500/15 border border-indigo-500/35 flex items-center gap-2 text-xs font-bold text-indigo-300">
        <i data-lucide="mic" class="w-4 h-4 shrink-0"></i>
        <span>${isHe ? 'המורה ביקש להקליט ולשלוח ביצוע קולי במשימה זו' : 'Your tutor requested a short practice audio recording on this assignment'}</span>
      </div>
    ` : (meta.requestAudioSubmission && portal === 'tutor' ? `
      <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-[10px] font-bold text-indigo-300">
        <i data-lucide="mic" class="w-3 h-3"></i>
        <span>${isHe ? 'נדרשת הקלטת תלמיד' : 'Audio Submission Requested'}</span>
      </div>
    ` : '');

    const choices = getCalmConfidenceChoices(isHe);
    const activeConfChoice = choices.find(c => c.key === meta.studentConfidence);
    const confidenceHtml = (meta.confidenceCheckIn && (portal === 'student' || portal === 'independent')) ? `
      <div class="tp-tb-subcard p-3.5 rounded-2xl border flex items-center justify-between gap-2.5 flex-wrap" data-tp-hw-confidence="${esc(item.id || '')}">
        <span class="text-xs font-bold tp-tb-heading">${isHe ? 'בדיקת ביטחון בתרגול:' : 'Practice Confidence Check-In:'}</span>
        <div class="flex items-center gap-1.5 flex-wrap">
          ${choices.map(ch => {
            const isSel = meta.studentConfidence === ch.key;
            return `
              <button type="button" onclick="setHomeworkToolboxConfidence('${esc(item.id || '__primary__')}', '${esc(ch.key)}')" class="px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${isSel ? ch.cls + ' ring-1 ring-brand-400' : 'bg-slate-900/75 border-slate-700 text-slate-300 hover:text-white'}">
                <i data-lucide="${ch.icon}" class="w-3.5 h-3.5 shrink-0"></i>
                <span>${esc(ch.label)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    ` : ((portal === 'tutor' || portal === 'parent') && activeConfChoice ? `
      <div class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${activeConfChoice.cls}">
        <i data-lucide="${activeConfChoice.icon}" class="w-3 h-3"></i>
        <span>${esc(activeConfChoice.label)}</span>
      </div>
    ` : '');

    return `
      <div class="${gapCls}" data-tp-hw-formatted="${esc(item.id || '')}" data-tp-spacing="${esc(fmt.spacing)}">
        ${headingHtml}
        ${taskBodyHtml}
        ${calloutHtml}
        ${checklistHtml}
        ${linkCardsHtml}
        ${audioPromptBannerHtml}
        ${confidenceHtml}
      </div>
    `;
  }

  function renderHomeworkComposerMediumToolbarHtml(studentId, hwDraft, explicitIsHe) {
    const isHe = isHeUi(explicitIsHe);
    const d = hwDraft || {};
    const splitDays = Math.max(1, Number(d.splitDays || 1) || 1);
    return `
      <div class="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 items-center">
          <label class="space-y-0.5">
            <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'פיצול לימים' : 'Split Across Days'}</span>
            <select id="input-drawer-hw-split-days" onchange="if(typeof drawerHomeworkDraftMap==='object'&&drawerHomeworkDraftMap['${esc(studentId)}']){drawerHomeworkDraftMap['${esc(studentId)}'].splitDays=Number(this.value)||1;}" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
              <option value="1" ${splitDays === 1 ? 'selected' : ''}>${isHe ? 'כרטיס אחד' : 'Single Card'}</option>
              <option value="2" ${splitDays === 2 ? 'selected' : ''}>${isHe ? '2 ימים (יום 1..2)' : '2 Days (Day 1..2)'}</option>
              <option value="3" ${splitDays === 3 ? 'selected' : ''}>${isHe ? '3 ימים (יום 1..3)' : '3 Days (Day 1..3)'}</option>
              <option value="4" ${splitDays === 4 ? 'selected' : ''}>${isHe ? '4 ימים' : '4 Days'}</option>
              <option value="5" ${splitDays === 5 ? 'selected' : ''}>${isHe ? '5 ימים' : '5 Days'}</option>
            </select>
          </label>
          <label class="space-y-0.5">
            <span class="text-[10px] font-bold text-slate-400 block">${isHe ? 'עיצוב שלבים' : 'Steps Format'}</span>
            <select id="input-drawer-hw-list-style" onchange="if(typeof drawerHomeworkDraftMap==='object'&&drawerHomeworkDraftMap['${esc(studentId)}']){drawerHomeworkDraftMap['${esc(studentId)}'].listStyle=this.value;}" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
              <option value="plain" ${d.listStyle !== 'bullets' && d.listStyle !== 'numbered' ? 'selected' : ''}>${isHe ? 'פסקה רגילה' : 'Plain Text'}</option>
              <option value="bullets" ${d.listStyle === 'bullets' ? 'selected' : ''}>${isHe ? 'נקודות' : 'Bullet List'}</option>
              <option value="numbered" ${d.listStyle === 'numbered' ? 'selected' : ''}>${isHe ? 'שלבים ממוספרים' : 'Numbered Steps'}</option>
            </select>
          </label>
          <label class="inline-flex items-center gap-1.5 pt-3 cursor-pointer text-[11px] text-slate-300">
            <input id="input-drawer-hw-conf-toggle" type="checkbox" ${d.confidenceCheckIn ? 'checked' : ''} onchange="if(typeof drawerHomeworkDraftMap==='object'&&drawerHomeworkDraftMap['${esc(studentId)}']){drawerHomeworkDraftMap['${esc(studentId)}'].confidenceCheckIn=this.checked;}" class="rounded border-slate-700 text-brand-600 bg-slate-950 w-3.5 h-3.5" />
            <span>${isHe ? 'בדיקת ביטחון' : 'Confidence Check'}</span>
          </label>
          <label class="inline-flex items-center gap-1.5 pt-3 cursor-pointer text-[11px] text-slate-300">
            <input id="input-drawer-hw-audio-req" type="checkbox" ${d.requestAudioSubmission ? 'checked' : ''} onchange="if(typeof drawerHomeworkDraftMap==='object'&&drawerHomeworkDraftMap['${esc(studentId)}']){drawerHomeworkDraftMap['${esc(studentId)}'].requestAudioSubmission=this.checked;}" class="rounded border-slate-700 text-brand-600 bg-slate-950 w-3.5 h-3.5" />
            <span>${isHe ? 'בקש הקלטה' : 'Request Audio'}</span>
          </label>
        </div>
        <input id="input-drawer-hw-callout-tip" type="text" dir="auto" value="${esc(d.calloutTip || '')}" oninput="if(typeof drawerHomeworkDraftMap==='object'&&drawerHomeworkDraftMap['${esc(studentId)}']){drawerHomeworkDraftMap['${esc(studentId)}'].calloutTip=this.value;}" placeholder="${isHe ? 'טיפ קצר לתלמיד בתיבת הדגשה (אופציונלי)...' : 'Optional highlighted study tip for student...'}" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-400" />
      </div>
    `;
  }

  function computeStudentPacingBadge(student, explicitIsHe) {
    const isHe = isHeUi(explicitIsHe);
    if (!student) return null;
    const prog = typeof root.getStudentCourseProgress === 'function'
      ? root.getStudentCourseProgress(student)
      : { totalClasses: 0, completedClasses: 0, overallPct: 0 };
    const remaining = Math.max(0, (prog.totalClasses || 0) - (prog.completedClasses || 0));
    const targetRaw = String(student.targetEndDate || student.barMitzvahDate || '').trim();
    const hasValidTarget = /^\d{4}-\d{2}-\d{2}$/.test(targetRaw);

    if (!prog.totalClasses && !hasValidTarget) return null;

    if (hasValidTarget && remaining > 0) {
      const nowMs = Date.now();
      const targetMs = new Date(`${targetRaw}T12:00:00`).getTime();
      const weeksLeft = Math.max(0.5, (targetMs - nowMs) / (7 * 24 * 3600 * 1000));
      const cadencePerWeek = Math.max(1, Number(student.lessonsCadenceCount || 1) || 1);
      const projectedSlots = Math.floor(weeksLeft * cadencePerWeek);
      if (projectedSlots < remaining) {
        return {
          status: 'tight',
          icon: 'clock',
          label: isHe ? `קצב צפוף · ${remaining} שיעורים נותרו` : `Needs Focus · ${remaining} classes left`,
          cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35'
        };
      }
      if (projectedSlots >= remaining + 3) {
        return {
          status: 'ahead',
          icon: 'award',
          label: isHe ? `מקדים את היעד · ${prog.overallPct}%` : `Ahead of Pace · ${prog.overallPct}%`,
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
        };
      }
    }

    return {
      status: 'on_track',
      icon: 'compass',
      label: prog.totalClasses > 0
        ? (isHe ? `בקצב טוב · ${prog.completedClasses}/${prog.totalClasses}` : `On Track · ${prog.completedClasses}/${prog.totalClasses}`)
        : (isHe ? 'בקצב טוב' : 'On Track'),
      cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35'
    };
  }

  function renderContinuityPacingBadgeHtml(student, explicitIsHe) {
    const badge = computeStudentPacingBadge(student, explicitIsHe);
    if (!badge) return '';
    return `
      <span class="px-2.5 py-0.5 rounded-full border text-[10px] font-bold inline-flex items-center gap-1 ${badge.cls}" data-tp-pacing-status="${esc(badge.status)}">
        <i data-lucide="${esc(badge.icon)}" class="w-3 h-3 shrink-0"></i>
        <span>${esc(badge.label)}</span>
      </span>
    `;
  }

  // =========================================================================
  // TIER 3: SIMPLE TOOLBOX (SHARED NOTES, PRIVATE NOTES & PARENT OUTREACH)
  // =========================================================================
  function normalizeNoteFormatting(noteObj) {
    const n = (noteObj && typeof noteObj === 'object') ? noteObj : {};
    const fmt = (n.formatting && typeof n.formatting === 'object') ? n.formatting : {};
    const sizePreset = fmt.sizePreset === 'large' || n.sizePreset === 'large' ? 'large' : 'normal';
    const dir = VALID_DIRS.has(String(fmt.dir || n.dir || '').toLowerCase()) ? String(fmt.dir || n.dir).toLowerCase() : 'auto';
    const callout = ['none', 'tip', 'important'].includes(String(fmt.callout || n.callout || '').toLowerCase())
      ? String(fmt.callout || n.callout).toLowerCase()
      : 'none';
    const links = Array.isArray(n.links)
      ? n.links.filter(l => l && l.url).map(l => ({ label: stripUiEmojis(l.label || l.title || l.url), url: String(l.url).trim() }))
      : [];
    const attachments = Array.isArray(n.attachments)
      ? n.attachments.filter(a => a && a.url).map(a => ({
          id: String(a.id || ('natt_' + Date.now())),
          kind: String(a.kind || 'file'),
          name: stripUiEmojis(a.name || a.label || 'Attachment'),
          url: String(a.url)
        }))
      : [];
    return {
      pinned: Boolean(n.pinned),
      formatting: { sizePreset, dir, callout },
      links,
      attachments
    };
  }

  function sortSharedNotesWithPinnedFirst(notesArray) {
    const list = Array.isArray(notesArray) ? notesArray.slice() : [];
    const pinned = [];
    const regular = [];
    // Reverse each group so newest appears first while pinned always stay on top
    for (let i = list.length - 1; i >= 0; i--) {
      const n = list[i];
      if (!n) continue;
      if (n.pinned) pinned.push(n);
      else regular.push(n);
    }
    return [...pinned, ...regular];
  }

  function renderFormattedNoteBodyHtml(noteObjOrText, explicitMeta, options) {
    const opts = options || {};
    const isHe = isHeUi(opts.isHe);
    const noteObj = (noteObjOrText && typeof noteObjOrText === 'object')
      ? noteObjOrText
      : { text: String(noteObjOrText || ''), ...(explicitMeta || {}) };
    const meta = normalizeNoteFormatting(noteObj);
    const fmt = meta.formatting;
    const dirAttr = fmt.dir || 'auto';
    const sizeCls = fmt.sizePreset === 'large' ? 'text-base sm:text-lg' : 'text-sm';
    const rawText = typeof root.formatReadableMultilineText === 'function'
      ? root.formatReadableMultilineText(noteObj.text || '')
      : String(noteObj.text || '').trim();
    const renderedBody = renderRichInlineText(rawText, { multiline: true });

    const calloutCls = fmt.callout === 'tip'
      ? 'tp-tb-callout tp-tb-callout-tip p-3 rounded-xl border'
      : (fmt.callout === 'important' ? 'tp-tb-callout tp-tb-callout-key p-3 rounded-xl border' : '');

    const pinnedBadgeHtml = meta.pinned ? `
      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35 text-[10px] font-bold">
        <i data-lucide="pin" class="w-2.5 h-2.5"></i>
        <span>${isHe ? 'נעוץ' : 'Pinned'}</span>
      </span>
    ` : '';

    const linksHtml = meta.links.length > 0 ? `
      <div class="flex items-center gap-1.5 flex-wrap pt-1">
        ${meta.links.map(lk => `
          <a href="${esc(lk.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition">
            <i data-lucide="link" class="w-3 h-3 shrink-0"></i>
            <span class="truncate max-w-[200px]">${esc(lk.label)}</span>
          </a>
        `).join('')}
      </div>
    ` : '';

    const attsHtml = meta.attachments.length > 0 ? `
      <div class="flex items-center gap-2 flex-wrap pt-1">
        ${meta.attachments.map(att => {
          const isImg = att.kind === 'image' || /^data:image\/|\.(png|jpe?g|gif|webp)$/i.test(att.url);
          const resolvedUrl = resolveMediaSrc(att.url);
          if (isImg) {
            return `<a href="${esc(resolvedUrl)}" target="_blank" rel="noopener noreferrer" class="block"><img src="${esc(resolvedUrl)}" alt="${esc(att.name)}" class="h-20 w-20 object-cover rounded-xl border border-slate-700" /></a>`;
          }
          return `
            <a href="${esc(resolvedUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition">
              <i data-lucide="paperclip" class="w-3 h-3 text-brand-400"></i>
              <span class="truncate max-w-[180px]">${esc(att.name)}</span>
            </a>
          `;
        }).join('')}
      </div>
    ` : '';

    return `
      <div dir="${dirAttr}" class="space-y-1.5" data-tp-note-size="${esc(fmt.sizePreset)}" data-tp-note-dir="${esc(dirAttr)}" data-tp-note-pinned="${meta.pinned ? '1' : '0'}">
        ${pinnedBadgeHtml ? `<div class="flex items-center gap-1.5">${pinnedBadgeHtml}</div>` : ''}
        <div class="${sizeCls} ${calloutCls} tp-tb-body leading-relaxed whitespace-pre-wrap break-words">${renderedBody}</div>
        ${linksHtml}
        ${attsHtml}
      </div>
    `;
  }

  function getSharedNoteDraftMeta(studentId) {
    const k = String(studentId || 'global');
    if (!sharedNoteComposerMetaMap[k]) {
      sharedNoteComposerMetaMap[k] = {
        pinned: false,
        sizePreset: 'normal',
        dir: 'auto',
        callout: 'none',
        links: [],
        attachments: []
      };
    }
    return sharedNoteComposerMetaMap[k];
  }

  function resetSharedNoteDraftMeta(studentId) {
    const k = String(studentId || 'global');
    sharedNoteComposerMetaMap[k] = {
      pinned: false,
      sizePreset: 'normal',
      dir: 'auto',
      callout: 'none',
      links: [],
      attachments: []
    };
  }

  function renderSimpleNoteToolbarHtml(scope, textareaId, studentId, explicitIsHe) {
    const isHe = isHeUi(explicitIsHe);
    const isShared = scope === 'shared';
    const meta = isShared
      ? getSharedNoteDraftMeta(studentId)
      : (privateNoteToolbarMetaMap[studentId] || { sizePreset: 'normal', dir: 'auto' });

    return `
      <div class="flex items-center justify-between gap-1.5 flex-wrap px-2 py-1 rounded-xl bg-slate-900/75 border border-slate-800 text-[11px]">
        <div class="flex items-center gap-1 flex-wrap">
          <button type="button" onclick="insertToolboxTextMarker('${esc(textareaId)}', '**', '**')" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold" title="Bold">B</button>
          <button type="button" onclick="insertToolboxTextMarker('${esc(textareaId)}', '*', '*')" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 italic font-serif" title="Italic">I</button>
          <button type="button" onclick="insertToolboxTextMarker('${esc(textareaId)}', '++', '++')" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 underline" title="Underline">U</button>
          <button type="button" onclick="insertToolboxTextMarker('${esc(textareaId)}', '==', '==')" class="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-semibold" title="${isHe ? 'הדגשה' : 'Highlight'}">${isHe ? 'הדגש' : 'Mark'}</button>
          <button type="button" onclick="insertToolboxLinePrefix('${esc(textareaId)}', '• ')" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200" title="${isHe ? 'רשימת נקודות' : 'Bullet list'}">• List</button>
          <button type="button" onclick="insertToolboxLinePrefix('${esc(textareaId)}', '---')" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300" title="${isHe ? 'קו מפריד' : 'Section divider'}">---</button>
        </div>
        <div class="flex items-center gap-1 flex-wrap">
          ${isShared ? `
            <button type="button" onclick="toggleSharedNoteDraftFlag('${esc(studentId)}', 'pinned')" class="px-2 py-0.5 rounded border font-semibold inline-flex items-center gap-1 transition ${meta.pinned ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-slate-800 border-slate-700 text-slate-300'}" title="${isHe ? 'נעץ בראש הרשימה' : 'Pin to top'}"><i data-lucide="pin" class="w-3 h-3"></i><span>${isHe ? 'נעץ' : 'Pin'}</span></button>
            <button type="button" onclick="toggleSharedNoteDraftFlag('${esc(studentId)}', 'large')" class="px-2 py-0.5 rounded border font-semibold transition ${meta.sizePreset === 'large' ? 'bg-brand-600/20 border-brand-400/50 text-brand-200' : 'bg-slate-800 border-slate-700 text-slate-300'}">${meta.sizePreset === 'large' ? 'Aa+' : 'Aa'}</button>
            <button type="button" onclick="cycleSharedNoteDraftDir('${esc(studentId)}', '${esc(textareaId)}')" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono uppercase">${esc(meta.dir)}</button>
            <label class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer inline-flex items-center gap-1" title="${isHe ? 'צרף תמונה או קובץ' : 'Attach image or file'}">
              <i data-lucide="paperclip" class="w-3 h-3 text-brand-400"></i>
              <span>${meta.attachments.length > 0 ? `+${meta.attachments.length}` : (isHe ? 'קובץ' : 'File')}</span>
              <input type="file" accept="image/*,application/pdf,audio/*" onchange="handleSharedNoteDraftAttachment('${esc(studentId)}', this)" class="hidden" />
            </label>
          ` : `
            <button type="button" onclick="cyclePrivateNoteDir('${esc(studentId)}', '${esc(textareaId)}')" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono uppercase">${esc(meta.dir || 'auto')}</button>
          `}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // DETERMINISTIC PLAIN-TEXT PARENT OUTREACH & TONE POLISH (ZERO EMOJIS/MD)
  // =========================================================================
  function cleanPlainOutreachText(raw) {
    let txt = String(raw || '');
    if (typeof root.stripAiMarkdownFormatting === 'function') {
      txt = root.stripAiMarkdownFormatting(txt);
    }
    txt = stripUiEmojis(
      txt
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/`([^`]+)`/g, '$1')
    );
    return txt
      .split(/\r?\n/)
      .map(l => l.replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function buildDeterministicParentOutreachDraft(student, templateType, options) {
    const opts = options || {};
    if (!student) return '';
    const isHe = isHeUi(opts.isHe);
    const isIndep = typeof root.isAdultLearnerType === 'function'
      ? root.isAdultLearnerType(student.learnerType)
      : (student.learnerType === 'adult_student' || student.learnerType === 'adult');
    const studentName = typeof root.getStudentDisplayName === 'function'
      ? root.getStudentDisplayName(student)
      : String(student.name || '').trim();
    const guardianName = String((student.parentContact && student.parentContact.name) || '').trim();

    const greeting = isIndep
      ? (studentName ? (isHe ? `שלום ${studentName},` : `Hi ${studentName},`) : (isHe ? 'שלום,' : 'Hi,'))
      : (guardianName ? (isHe ? `שלום ${guardianName},` : `Hi ${guardianName},`) : (isHe ? 'שלום,' : 'Hi,'));

    if (templateType === 'payment_followup' || templateType === 'payment') {
      const ledger = typeof root.getStudentLedgerSnapshot === 'function'
        ? root.getStudentLedgerSnapshot(student)
        : (student.ledger || { balanceOwedCents: 0, unpaidLessonsCount: 0 });
      const balCents = Math.max(0, Number(ledger.balanceOwedCents || 0));
      const unpaidCount = Math.max(0, Number(ledger.unpaidLessonsCount || 0));
      const currency = String(student.lessonCurrency || (ledger && ledger.currency) || 'USD').toUpperCase();
      const balFmt = typeof root.formatMoneyCents === 'function' && currency === 'USD'
        ? root.formatMoneyCents(balCents)
        : `$${(balCents / 100).toFixed(balCents % 100 === 0 ? 0 : 2)}`;

      if (balCents <= 0) {
        return cleanPlainOutreachText([
          greeting,
          isIndep
            ? (isHe ? 'רציתי לעדכן שחשבון השיעורים שלך מעודכן במלואו ואין יתרה פתוחה. תודה רבה.' : 'Quick note to confirm your tutoring balance is completely settled with $0 owed. Thank you.')
            : (isHe ? `רציתי לעדכן שחשבון השיעורים של ${studentName} מעודכן במלואו ואין יתרה פתוחה. תודה רבה.` : `Quick note to confirm ${studentName}'s tutoring account is completely settled with $0 owed. Thank you.`)
        ].join('\n'));
      }

      const lessonsPhraseEn = unpaidCount > 0 ? ` (${unpaidCount} unpaid ${unpaidCount === 1 ? 'lesson' : 'lessons'})` : '';
      const lessonsPhraseHe = unpaidCount > 0 ? ` (${unpaidCount} שיעורים שטרם שולמו)` : '';
      return cleanPlainOutreachText([
        greeting,
        isIndep
          ? (isHe
            ? `תזכורת ידידותית לגבי יתרה פתוחה בסך ${balFmt}${lessonsPhraseHe}. אשמח שתעדכן לאחר ההעברה. תודה רבה.`
            : `Friendly reminder regarding your open tutoring balance of ${balFmt}${lessonsPhraseEn}. Please let me know once sent, and thank you as always.`)
          : (isHe
            ? `תזכורת ידידותית לגבי יתרת השיעורים הפתוחה של ${studentName} בסך ${balFmt}${lessonsPhraseHe}. אשמח לעדכון לאחר התשלום. תודה רבה.`
            : `Friendly reminder regarding ${studentName}'s open tutoring balance of ${balFmt}${lessonsPhraseEn}. Please let me know if you have any questions, and thank you.`)
      ].join('\n'));
    }

    if (typeof root.buildCleanParentMessageDraft === 'function') {
      const mode = (templateType === 'lesson_reminder' || templateType === 'reminder') ? 'reminder' : 'progress';
      return cleanPlainOutreachText(root.buildCleanParentMessageDraft(student, mode));
    }
    return cleanPlainOutreachText(`${greeting}\n${isHe ? `עדכון קצר לגבי ${studentName}.` : `Quick update regarding ${studentName}.`}`);
  }

  function applyDeterministicToneTransform(rawText, toneMode, student, explicitIsHe) {
    const isHe = isHeUi(explicitIsHe);
    const base = cleanPlainOutreachText(rawText);
    if (!base) return '';

    if (toneMode === 'shorten' || toneMode === 'concise') {
      const lines = base.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length <= 2) {
        return lines.map(l => (l.length > 140 ? l.slice(0, 137).trim() + '...' : l)).join('\n');
      }
      return [lines[0], lines[1], lines[lines.length - 1]].slice(0, 2).join('\n');
    }

    if (toneMode === 'warm_up' || toneMode === 'warm') {
      const closing = isHe
        ? 'תענוג לראות את ההשקעה וההתקדמות. המשך שבוע מצוין.'
        : 'It is a pleasure seeing the steady effort in class. Wishing you a wonderful week.';
      if (base.includes(closing)) return base;
      return `${base}\n${closing}`;
    }

    return base;
  }

  // =========================================================================
  // INTERACTIVE DOM HANDLERS EXPOSED ON WINDOW / GLOBAL
  // =========================================================================
  function toggleToolboxAccordion(accKey) {
    const next = !(toolboxAccordionOpenMap[accKey] !== false);
    toolboxAccordionOpenMap[accKey] = next;
    if (typeof document !== 'undefined') {
      const body = document.getElementById('body-' + accKey);
      const chev = document.getElementById('chev-' + accKey);
      if (body) body.classList.toggle('hidden', !next);
      if (chev && chev.style) chev.style.transform = next ? 'rotate(180deg)' : '';
    }
  }

  function toggleToolboxChecklistItem(stateKey, studentId, goalId, blockId, itemIdx, checked) {
    toolboxChecklistStateMap[stateKey] = Boolean(checked);
    const st = getAppState();
    if (studentId && goalId) {
      const stu = (st.students || []).find(s => s && s.id === studentId)
        || (st.studentPortalStudent && st.studentPortalStudent.id === studentId ? st.studentPortalStudent : null);
      const goal = stu && stu.skills && Array.isArray(stu.skills.customGoals)
        ? stu.skills.customGoals.find(g => g && String(g.id) === String(goalId))
        : null;
      const blk = goal && Array.isArray(goal.blocks)
        ? goal.blocks.find(b => b && String(b.id) === String(blockId))
        : null;
      if (blk && blk.data && Array.isArray(blk.data.items) && blk.data.items[itemIdx]) {
        if (typeof blk.data.items[itemIdx] === 'string') {
          blk.data.items[itemIdx] = { id: `chk_${itemIdx + 1}`, text: blk.data.items[itemIdx], checked: Boolean(checked) };
        } else {
          blk.data.items[itemIdx].checked = Boolean(checked);
        }
        if (typeof root.saveStudentsToStorage === 'function') root.saveStudentsToStorage(true);
        if (typeof root.isStudentPortalActive === 'function' && root.isStudentPortalActive() && typeof root.pushStudentPortalProgress === 'function') {
          root.pushStudentPortalProgress();
        } else if (stu && typeof root.pushStudentToCloud === 'function') {
          root.pushStudentToCloud(stu);
        }
      }
    }
  }

  function revealToolboxFillBlank(revKey) {
    toolboxFillBlankRevealMap[revKey] = !toolboxFillBlankRevealMap[revKey];
    if (typeof document !== 'undefined') {
      const el = document.getElementById('fb-status-' + revKey);
      if (el) el.classList.toggle('hidden', !toolboxFillBlankRevealMap[revKey]);
    }
  }

  function checkToolboxFillBlankInput(revKey, expectedCsv) {
    if (typeof document === 'undefined') return;
    const inp = document.getElementById('inp-' + revKey);
    const statusEl = document.getElementById('fb-status-' + revKey);
    if (!inp || !statusEl) return;
    const given = String(inp.value || '').trim().toLowerCase();
    const expectedList = String(expectedCsv || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const isHe = isHeUi();
    statusEl.classList.remove('hidden');
    if (given && expectedList.some(e => e === given || given.includes(e))) {
      statusEl.textContent = isHe ? 'נכון מאוד ✓' : 'Correct ✓';
      statusEl.className = 'text-xs font-bold text-emerald-400';
    } else {
      statusEl.textContent = isHe ? `נסה שוב (רמז: ${expectedCsv})` : `Try again (${expectedCsv})`;
      statusEl.className = 'text-xs font-bold text-amber-400';
    }
  }

  function toggleToolboxPracticeTimer(domKey, totalSec) {
    if (!toolboxPracticeTimerMap[domKey]) {
      toolboxPracticeTimerMap[domKey] = { remainingSec: totalSec, totalSec, running: false, intervalId: null };
    }
    const entry = toolboxPracticeTimerMap[domKey];
    if (entry.running) {
      entry.running = false;
      if (entry.intervalId) clearInterval(entry.intervalId);
      entry.intervalId = null;
      return;
    }
    entry.running = true;
    entry.intervalId = setInterval(() => {
      if (entry.remainingSec > 0) entry.remainingSec -= 1;
      if (typeof document !== 'undefined') {
        const disp = document.getElementById('tb-timer-disp-' + domKey);
        if (disp) {
          const m = String(Math.floor(entry.remainingSec / 60)).padStart(2, '0');
          const s = String(entry.remainingSec % 60).padStart(2, '0');
          disp.textContent = `${m}:${s}`;
        }
      }
      if (entry.remainingSec <= 0) {
        entry.running = false;
        clearInterval(entry.intervalId);
        entry.intervalId = null;
        if (typeof root.showToast === 'function') {
          root.showToast(isHeUi() ? 'טיימר התרגול הסתיים!' : 'Practice timer complete!');
        }
      }
    }, 1000);
  }

  function resetToolboxPracticeTimer(domKey, totalSec) {
    const entry = toolboxPracticeTimerMap[domKey];
    if (entry && entry.intervalId) clearInterval(entry.intervalId);
    toolboxPracticeTimerMap[domKey] = { remainingSec: totalSec, totalSec, running: false, intervalId: null };
    if (typeof document !== 'undefined') {
      const disp = document.getElementById('tb-timer-disp-' + domKey);
      if (disp) {
        const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
        const s = String(totalSec % 60).padStart(2, '0');
        disp.textContent = `${m}:${s}`;
      }
    }
  }

  function openToolboxCrossLink(targetKind, courseId, lessonId, pageNum, pdfUrl) {
    if (targetKind === 'lesson' && courseId && lessonId && typeof root.jumpToStudioLesson === 'function') {
      root.jumpToStudioLesson(courseId, lessonId);
      return;
    }
    if (pdfUrl && typeof root.openBookletPageViewerModal === 'function') {
      root.openBookletPageViewerModal(pdfUrl, Number(pageNum) || 1, `Page ${Number(pageNum) || 1}`, '', '', 0);
    }
  }

  function toggleToolboxSectionStylePanel(courseId, lessonId, secId) {
    const key = `${lessonId}::${secId}`;
    sectionStylePopoverOpenMap[key] = !sectionStylePopoverOpenMap[key];
    if (typeof root.renderCourseStudio === 'function') {
      root.renderCourseStudio(courseId, lessonId);
    }
  }

  async function applyStudioSectionStylePatch(courseId, lessonId, secId, stylePatch) {
    if (typeof root.executeTutorPilotAction === 'function') {
      await root.executeTutorPilotAction('lesson.update_blocks', {
        courseId,
        lessonId,
        operations: [{ op: 'style_section', sectionId: secId, style: stylePatch }]
      }, { source: 'manual' });
    }
  }

  async function applyStudioSectionRightColPdf(courseId, lessonId, secId, nextPdfUrl, nextPagesRaw) {
    const st = getAppState();
    const course = (st.customCourses || []).find(c => c && c.id === courseId);
    const bpSec = course && course.blueprint && Array.isArray(course.blueprint.sections)
      ? course.blueprint.sections.find(s => s && s.id === secId)
      : null;
    const prevRight = (bpSec && bpSec._style && bpSec._style.rightColumn) || {};
    const pdfUrl = nextPdfUrl !== null && nextPdfUrl !== undefined ? String(nextPdfUrl).trim() : String(prevRight.pdfUrl || '');
    const selectedPages = nextPagesRaw !== null && nextPagesRaw !== undefined
      ? parsePageSpec(nextPagesRaw)
      : (Array.isArray(prevRight.selectedPages) ? prevRight.selectedPages : []);

    await applyStudioSectionStylePatch(courseId, lessonId, secId, {
      layoutCols: 2,
      rightColumn: {
        kind: 'pdf',
        title: prevRight.title || (isHeUi() ? 'חוברת לימוד' : 'Workbook PDF'),
        pdfUrl,
        pdfMode: selectedPages.length > 0 ? 'pages' : 'all',
        selectedPages
      }
    });
  }

  function toggleGoalRichBlocksEditor(studentId, goalId) {
    const key = `${studentId}::${goalId}`;
    goalBlocksEditorOpenMap[key] = !goalBlocksEditorOpenMap[key];
    if (typeof root.renderStudentDrawer === 'function') root.renderStudentDrawer(studentId, true);
  }

  async function quickAddGoalToolboxBlock(studentId, goalId, presetKind) {
    const isHe = isHeUi();
    let newBlock;
    const id = 'gblk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    if (presetKind === 'checklist') {
      newBlock = { id, type: 'checklist', title: isHe ? 'שלבי תרגול' : 'Practice Steps', data: { items: [{ id: 'c1', text: isHe ? 'שלב ראשון' : 'Step 1', checked: false }] }, style: { spacing: 'normal' } };
    } else if (presetKind === 'callout') {
      newBlock = { id, type: 'callout', title: isHe ? 'טיפ חשוב' : 'Study Tip', data: { variant: 'tip', body: isHe ? 'שים לב להטעמה הנכונה.' : 'Focus on steady pacing.' }, style: { spacing: 'normal' } };
    } else if (presetKind === 'vocab_cards') {
      newBlock = { id, type: 'vocab_cards', title: isHe ? 'מושגי מפתח' : 'Key Terms', data: { items: [{ term: isHe ? 'מושג' : 'Term', definition: isHe ? 'הסבר קצר' : 'Clear meaning' }] }, style: { spacing: 'normal' } };
    } else if (presetKind === 'practice_timer') {
      newBlock = { id, type: 'practice_timer', title: isHe ? 'טיימר תרגול' : 'Practice Timer', data: { minutes: 5, prompt: isHe ? 'תרגול ממוקד במשך 5 דקות' : '5-minute focused practice' }, style: { spacing: 'normal' } };
    } else {
      newBlock = { id, type: 'callout', title: isHe ? 'הערה פרטית למורה' : 'Private Teacher Note', data: { variant: 'note', body: isHe ? 'דגש פדגוגי לשיעור הבא...' : 'Pedagogical cue for next class...' }, teacherOnly: true, style: { teacherOnly: true, spacing: 'compact' } };
    }
    if (typeof root.executeTutorPilotAction === 'function') {
      await root.executeTutorPilotAction('goal.update_blocks', {
        studentId,
        goalId,
        mode: 'append',
        blocks: [newBlock]
      }, { source: 'manual' });
    }
  }

  async function updateGoalToolboxBlockText(studentId, goalId, blockId, field, value) {
    const st = getAppState();
    const stu = (st.students || []).find(s => s && s.id === studentId);
    const goal = stu && stu.skills && Array.isArray(stu.skills.customGoals)
      ? stu.skills.customGoals.find(g => g && String(g.id) === String(goalId))
      : null;
    if (!goal || !Array.isArray(goal.blocks)) return;
    const nextBlocks = JSON.parse(JSON.stringify(goal.blocks));
    const blk = nextBlocks.find(b => b && String(b.id) === String(blockId));
    if (!blk) return;
    if (field === 'title') {
      blk.title = stripUiEmojis(value);
    } else if (field === 'body') {
      if (!blk.data || typeof blk.data !== 'object') blk.data = {};
      if (blk.type === 'checklist') {
        blk.data.items = String(value || '').split(/\r?\n/).map((l, i) => ({ id: `c_${i + 1}`, text: stripUiEmojis(l), checked: false })).filter(x => x.text);
      } else if (blk.type === 'vocab_cards') {
        blk.data.items = String(value || '').split(/\r?\n/).map((l, i) => {
          const idx = l.indexOf(':');
          return idx > 0
            ? { id: `v_${i + 1}`, term: stripUiEmojis(l.slice(0, idx)), definition: stripUiEmojis(l.slice(idx + 1)) }
            : { id: `v_${i + 1}`, term: stripUiEmojis(l), definition: '' };
        }).filter(x => x.term);
      } else if (blk.type === 'practice_timer') {
        blk.data.prompt = stripUiEmojis(value);
      } else {
        blk.data.body = String(value || '').trim();
      }
    }
    if (typeof root.executeTutorPilotAction === 'function') {
      await root.executeTutorPilotAction('goal.update_blocks', {
        studentId,
        goalId,
        mode: 'replace',
        blocks: nextBlocks
      }, { source: 'manual' });
    }
  }

  async function removeGoalToolboxBlock(studentId, goalId, blockId) {
    if (typeof root.executeTutorPilotAction === 'function') {
      await root.executeTutorPilotAction('goal.update_blocks', {
        studentId,
        goalId,
        mode: 'remove_block',
        removeBlockId: blockId
      }, { source: 'manual' });
    }
  }

  function toggleHomeworkChecklistStep(studentId, itemId, stepIdx, checked) {
    const st = getAppState();
    let stu = (st.students || []).find(s => s && s.id === studentId);
    if (!stu && typeof root.getStudentPortalActiveContext === 'function') {
      const ctx = root.getStudentPortalActiveContext();
      if (ctx && ctx.stu) stu = ctx.stu;
    }
    if (!stu || !stu.skills) return;
    const item = (!itemId || itemId === '__primary__')
      ? stu.skills.homework
      : (Array.isArray(stu.skills.homeworkItems) ? stu.skills.homeworkItems.find(h => h && String(h.id) === String(itemId)) : null);
    if (!item || !Array.isArray(item.checklist) || !item.checklist[stepIdx]) return;
    if (typeof item.checklist[stepIdx] === 'string') {
      item.checklist[stepIdx] = { id: `hwc_${stepIdx + 1}`, text: item.checklist[stepIdx], done: Boolean(checked) };
    } else {
      item.checklist[stepIdx].done = Boolean(checked);
    }
    stu.skills._updatedAt = Date.now();
    if (typeof root.isStudentPortalActive === 'function' && root.isStudentPortalActive()) {
      if (typeof root.pushStudentPortalProgress === 'function') root.pushStudentPortalProgress();
      if (typeof root.renderStudentPortalView === 'function') root.renderStudentPortalView();
    } else {
      if (typeof root.saveStudentsToStorage === 'function') root.saveStudentsToStorage(true);
      if (typeof root.pushStudentToCloud === 'function') root.pushStudentToCloud(stu);
      if (st.activeStudentDrawerId === stu.id && typeof root.renderStudentDrawer === 'function') root.renderStudentDrawer(stu.id, true);
    }
  }

  function setHomeworkToolboxConfidence(itemId, level) {
    const st = getAppState();
    let stu = null;
    if (typeof root.getStudentPortalActiveContext === 'function') {
      const ctx = root.getStudentPortalActiveContext();
      if (ctx && ctx.stu) stu = ctx.stu;
    }
    if (!stu && st.activeStudentDrawerId) {
      stu = (st.students || []).find(s => s && s.id === st.activeStudentDrawerId);
    }
    if (!stu || !stu.skills) return;
    const item = (!itemId || itemId === '__primary__')
      ? stu.skills.homework
      : (Array.isArray(stu.skills.homeworkItems) ? stu.skills.homeworkItems.find(h => h && String(h.id) === String(itemId)) : null);
    if (!item) return;
    item.studentConfidence = String(level || '');
    if (typeof root.setStudentHomeworkConfidence === 'function' && typeof root.isStudentPortalActive === 'function' && root.isStudentPortalActive()) {
      root.setStudentHomeworkConfidence(itemId, level);
      return;
    }
    stu.skills._updatedAt = Date.now();
    if (typeof root.saveStudentsToStorage === 'function') root.saveStudentsToStorage(true);
    if (typeof root.pushStudentToCloud === 'function') root.pushStudentToCloud(stu);
    if (typeof root.renderStudentPortalView === 'function') root.renderStudentPortalView();
  }

  function insertToolboxTextMarker(textareaId, openMark, closeMark) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(textareaId);
    if (!el) return;
    const val = String(el.value || '');
    const start = typeof el.selectionStart === 'number' ? el.selectionStart : val.length;
    const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : val.length;
    const selected = val.slice(start, end) || (isHeUi() ? 'טקסט' : 'text');
    el.value = val.slice(0, start) + openMark + selected + closeMark + val.slice(end);
    if (typeof el.focus === 'function') el.focus();
  }

  function insertToolboxLinePrefix(textareaId, prefix) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(textareaId);
    if (!el) return;
    const val = String(el.value || '');
    const sep = val && !val.endsWith('\n') ? '\n' : '';
    el.value = val + sep + prefix + (prefix === '---' ? '\n' : '');
    if (typeof el.focus === 'function') el.focus();
  }

  function toggleSharedNoteDraftFlag(studentId, flag) {
    const meta = getSharedNoteDraftMeta(studentId);
    if (flag === 'pinned') meta.pinned = !meta.pinned;
    if (flag === 'large') meta.sizePreset = meta.sizePreset === 'large' ? 'normal' : 'large';
    if (typeof root.renderStudentDrawer === 'function') root.renderStudentDrawer(studentId, true);
  }

  function cycleSharedNoteDraftDir(studentId, textareaId) {
    const meta = getSharedNoteDraftMeta(studentId);
    const order = ['auto', 'ltr', 'rtl'];
    meta.dir = order[(order.indexOf(meta.dir) + 1) % order.length];
    if (typeof document !== 'undefined' && textareaId) {
      const el = document.getElementById(textareaId);
      if (el && typeof el.setAttribute === 'function') el.setAttribute('dir', meta.dir);
    }
    if (typeof root.renderStudentDrawer === 'function') root.renderStudentDrawer(studentId, true);
  }

  function cyclePrivateNoteDir(studentId, textareaId) {
    const cur = privateNoteToolbarMetaMap[studentId] || { dir: 'auto' };
    const order = ['auto', 'ltr', 'rtl'];
    cur.dir = order[(order.indexOf(cur.dir || 'auto') + 1) % order.length];
    privateNoteToolbarMetaMap[studentId] = cur;
    if (typeof document !== 'undefined' && textareaId) {
      const el = document.getElementById(textareaId);
      if (el && typeof el.setAttribute === 'function') el.setAttribute('dir', cur.dir);
    }
  }

  function handleSharedNoteDraftAttachment(studentId, fileInput) {
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file || typeof FileReader === 'undefined') return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = String(reader.result || '');
      let finalUrl = dataUrl;
      try {
        if (typeof root.uploadMediaToR2 === 'function') {
          const up = await root.uploadMediaToR2({ file, dataUrl, contentType: file.type || '', originalName: file.name || 'note_file', studentId });
          if (up && up.url) finalUrl = up.url;
        }
      } catch (_) {}
      const meta = getSharedNoteDraftMeta(studentId);
      meta.attachments.push({
        id: 'natt_' + Date.now(),
        kind: String(file.type || '').startsWith('image/') ? 'image' : 'file',
        name: file.name || 'Attachment',
        url: finalUrl
      });
      if (fileInput) fileInput.value = '';
      if (typeof root.renderStudentDrawer === 'function') root.renderStudentDrawer(studentId, true);
    };
    reader.readAsDataURL(file);
  }

  async function toggleSavedSharedNotePin(studentId, noteId) {
    const st = getAppState();
    const stu = (st.students || []).find(s => s && s.id === studentId);
    const note = stu && Array.isArray(stu.sharedNotes) ? stu.sharedNotes.find(n => n && String(n.id) === String(noteId)) : null;
    if (!note) return;
    if (typeof root.executeTutorPilotAction === 'function') {
      await root.executeTutorPilotAction('shared_note.update_formatting', {
        studentId,
        noteId,
        pinned: !note.pinned
      }, { source: 'manual' });
    }
  }

  async function handleParentOutreachQuickAction(studentId, actionKind) {
    const st = getAppState();
    const stu = (st.students || []).find(s => s && s.id === studentId);
    if (!stu) return '';
    const inp = typeof document !== 'undefined' ? document.getElementById('input-drawer-parent-message') : null;
    const currentText = inp && inp.value ? String(inp.value) : String((root.drawerParentDraftMap && root.drawerParentDraftMap[studentId]) || '');

    if (actionKind === 'payment_followup') {
      if (typeof root.executeTutorPilotAction === 'function') {
        const res = await root.executeTutorPilotAction('parent_message.draft', {
          studentId,
          template: 'payment_followup',
          tone: 'standard'
        }, { source: 'manual' });
        return (res && res.data && res.data.draftText) || '';
      }
    }

    if (actionKind === 'shorten' || actionKind === 'warm_up') {
      if (typeof root.executeTutorPilotAction === 'function') {
        const res = await root.executeTutorPilotAction('parent_message.draft', {
          studentId,
          template: 'polish_existing',
          existingText: currentText || buildDeterministicParentOutreachDraft(stu, 'progress_update'),
          tone: actionKind
        }, { source: 'manual' });
        return (res && res.data && res.data.draftText) || '';
      }
    }
    return currentText;
  }

  // Expose interactive globals for inline HTML handlers
  root.toggleToolboxAccordion = toggleToolboxAccordion;
  root.toggleToolboxChecklistItem = toggleToolboxChecklistItem;
  root.revealToolboxFillBlank = revealToolboxFillBlank;
  root.checkToolboxFillBlankInput = checkToolboxFillBlankInput;
  root.toggleToolboxPracticeTimer = toggleToolboxPracticeTimer;
  root.resetToolboxPracticeTimer = resetToolboxPracticeTimer;
  root.openToolboxCrossLink = openToolboxCrossLink;
  root.toggleToolboxSectionStylePanel = toggleToolboxSectionStylePanel;
  root.applyStudioSectionStylePatch = applyStudioSectionStylePatch;
  root.applyStudioSectionRightColPdf = applyStudioSectionRightColPdf;
  root.toggleGoalRichBlocksEditor = toggleGoalRichBlocksEditor;
  root.quickAddGoalToolboxBlock = quickAddGoalToolboxBlock;
  root.updateGoalToolboxBlockText = updateGoalToolboxBlockText;
  root.removeGoalToolboxBlock = removeGoalToolboxBlock;
  root.toggleHomeworkChecklistStep = toggleHomeworkChecklistStep;
  root.setHomeworkToolboxConfidence = setHomeworkToolboxConfidence;
  root.insertToolboxTextMarker = insertToolboxTextMarker;
  root.insertToolboxLinePrefix = insertToolboxLinePrefix;
  root.toggleSharedNoteDraftFlag = toggleSharedNoteDraftFlag;
  root.cycleSharedNoteDraftDir = cycleSharedNoteDraftDir;
  root.cyclePrivateNoteDir = cyclePrivateNoteDir;
  root.handleSharedNoteDraftAttachment = handleSharedNoteDraftAttachment;
  root.toggleSavedSharedNotePin = toggleSavedSharedNotePin;
  root.handleParentOutreachQuickAction = handleParentOutreachQuickAction;

  root.TP_TOOLBOX = {
    CURATED_LUCIDE_ICONS,
    TIER1_CATALOG_EXTENSIONS,
    sanitizeIconName,
    stripUiEmojis,
    parsePageSpec,
    normalizeBlockStyle,
    isTeacherOnlyBlockOrSection,
    renderRichInlineText,
    parseTier1BlockData,
    renderColumnMediaOrCalloutHtml,
    renderTier1BlockHtml,
    wrapExistingLessonSectionHtml,
    renderLessonSectionStyleToolbarHtml,
    renderGoalBlocksReadOnlyHtml,
    renderGoalBlocksEditorHtml,
    normalizeHomeworkToolboxMeta,
    getCalmConfidenceChoices,
    renderHomeworkFormattedBodyHtml,
    renderHomeworkComposerMediumToolbarHtml,
    computeStudentPacingBadge,
    renderContinuityPacingBadgeHtml,
    normalizeNoteFormatting,
    sortSharedNotesWithPinnedFirst,
    renderFormattedNoteBodyHtml,
    getSharedNoteDraftMeta,
    resetSharedNoteDraftMeta,
    renderSimpleNoteToolbarHtml,
    cleanPlainOutreachText,
    buildDeterministicParentOutreachDraft,
    applyDeterministicToneTransform
  };

  if (typeof window !== 'undefined') {
    window.TP_TOOLBOX = root.TP_TOOLBOX;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
