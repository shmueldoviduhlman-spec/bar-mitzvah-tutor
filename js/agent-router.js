/**
 * TutorPilot Operator Architecture — Deterministic Bilingual Intent Router
 * Maps English & Hebrew tutor prompts + UI context + multi-turn continuity
 * to only the relevant Layer 2 Playbook Chapters and scoped tool declarations.
 */
(function (root) {
  'use strict';

  const CHAPTER_PATTERNS = {
    ch1_analytics: [
      /\b(how many|count|counts|total|totals|report|analytics|statistics|stats|summary of|revenue|earned|income|between\b|from\s+\d{4}-\d{2}-\d{2}|this month|last month|this week|last week|this year|attendance history|except|excluding|exclude|who owes|anyone owe|unpaid total|balances)\b/i,
      /(כמה שיעורים|כמה פעמים|סך הכל|סה"כ|סה״כ|דוח|דו"ח|סטטיסטיקה|הכנסות|הרווחתי|לימדתי|החודש|בחודש|השבוע|בשבוע|השנה|מלבד|חוץ מ|למעט|מי חייב|חובות|יתרות)/
    ],
    ch2_calendar: [
      /\b(schedule|calendar|book\b|booking|reschedule|move\s+(?:the\s+)?lesson|cancel\s+(?:the\s+)?lesson|remove\s+(?:from|the\s+lesson|slot)|delete\s+(?:the\s+)?lesson|double lesson|back[- ]to[- ]back|time\s*slot|slot\b|upcoming lessons?|on\s+(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|tomorrow at|today at|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i,
      /(יומן|לוח שנה|לקבוע|קבע|תיאום|הזז|להזיז|בטל שיעור|לבטל שיעור|מחק שיעור|הסר שיעור|שיעור כפול|משבצת|בשעה|מחר ב|היום ב|ביום ראשון|ביום שני|ביום שלישי|ביום רביעי|ביום חמישי|ביום שישי)/
    ],
    ch3_billing: [
      /\b(owe|owes|owed|balance|billing|bill\b|ledger|paid|unpaid|payment|payments|settle|settled|credit|rate|hourly rate|price per lesson|charge|charged|waive|waived|no[- ]show|late cancel|cancellation policy|zelle|venmo|cashapp|cash\s*app|paypal|cash\b|bank transfer|stripe|invoice|\$\s*\d+|\d+\s*(?:dollars|usd|nis|ils|₪))\b/i,
      /(חייב|חייבת|חייבים|יתרה|חיוב|תשלום|תשלומים|שילם|שילמה|שילמו|לסלק|זיכוי|תעריף|מחיר לשיעור|ללא חיוב|לוותר על חיוב|מדיניות ביטולים|ביטול מאוחר|אי הגעה|מזומן|העברה בנקאית|זל|וונמו|ש"ח|ש״ח|₪)/
    ],
    ch4_homework: [
      /\b(homework|hw\b|practice|assign|assignment|booklet|page\s*\d+|pages?\s*\d+|pp\.\s*\d+|pdf|specific pages|full pdf|timer|minutes?\b|reps?\b|times a week|\d+x\b|day\s*1|day\s*2|multi[- ]day|split across|edit homework|update homework|delete homework|remove homework|did\s+.+\s+do\s+(?:his|her|their)\s+homework|practiced)\b/i,
      /(שיעורי בית|ש"ב|משימה|משימות|תרגול|לתרגל|להקצות|תן לו|תני לה|חוברת|עמוד|עמודים|עמ'|טיימר|דקות|פעמים בשבוע|יום 1|יום 2|לפצל|ערוך שיעורי בית|עדכן משימה|מחק שיעורי בית|מחק משימה|האם .+ תרגל)/
    ],
    ch5_recap: [
      /\b(recap|end of class|after class|today we|in class today|just taught|just finished|we learned|we covered|we worked on|holding at|where .+ is holding|catch[- ]?up|last taught|next to teach|next lesson|next class|check off|mark .+ completed|finished lesson|completed pages?)\b/i,
      /(סיכום שיעור|סוף שיעור|אחרי השיעור|היום למדנו|בשיעור היום|סיימנו|עבדנו על|איפה .+ אוחז|אוחז ב|השלמת פרופיל|נלמד לאחרונה|לשיעור הבא|המשכיות|סמן כהושלם|לסמן וי)/
    ],
    ch6_courses: [
      /\b(course|courses|curriculum|syllabus|study hub|create\s+(?:a\s+)?lesson|new lesson|create\s+(?:a\s+)?course|new course|full class|blueprint|lesson builder|creator studio|curriculum breakdown|plan\s+\d+\s+classes)\b/i,
      /(קורס|קורסים|תוכנית לימודים|סילבוס|צור שיעור|שיעור חדש|צור קורס|קורס חדש|בניית שיעור|פריסת שיעורים)/
    ],
    ch7_students_outreach: [
      /\b(add\s+(?:a\s+)?student|new student|create student|student profile|roster|custom goals?|add goal|copy goals?|shared notes?|private notes?|teacher notes?|parent|parents|guardian|mother|father|mom|dad|whatsapp|sms|text message|email|outreach|draft\s+(?:a\s+)?message|remind\s+(?:him|her|parent))\b/i,
      /(הוסף תלמיד|תלמיד חדש|פרופיל תלמיד|רשימת תלמידים|יעד|יעדים אישיים|העתק יעדים|הערה משותפת|הערות משותפות|הערה פרטית|הורה|הורים|אמא|אבא|וואטסאפ|הודעה להורים|טיוטת הודעה|תזכורת)/
    ],
    ch8_styling_toolbox: [
      /\b(layout|columns?|two[- ]column|2[- ]col|right column|left column|side[- ]by[- ]side|spacing|padding|cramped|more space|airy|compact|typography|font|serif|heading|h1|h2|h3|text size|make .+ larger|make .+ smaller|larger|smaller|highlight|underline|color|callout|tip box|divider|collapsible|accordion|toggle block|checklist|fill[- ]in[- ]the[- ]blank|vocab(?:ulary)? cards?|flashcards?|teacher[- ]only|answer key|pin(?:ned)? to top|pin note|confidence check|request audio|payment follow[- ]?up|shorten|warm up|icon|ltr|rtl)\b/i,
      /(עיצוב|פריסה|עמודה|שתי עמודות|זה לצד זה|ריווח|צפוף|מרווח|גופן|פונט|כותרת|גודל טקסט|גדול יותר|קטן יותר|הדגשה|קו תחתון|צבע|תיבת טיפ|מפריד|מתקפל|אקורדיון|צ'קליסט|צ׳קליסט|רשימת סימון|השלמת משפטים|אוצר מילים|כרטיסיות|למורה בלבד|נעיצה|נעץ|בדיקת ביטחון|תזכורת תשלום|לקצר|לחמם|אייקון|יישור לימין|יישור לשמאל)/
    ]
  };

  const PERSONAL_RULE_PATTERN = /\b(always|never|from now on|remember to|remember this rule|save rule|my rule|personal rule|default to|whenever you|delete rule|remove rule)\b|(תמיד|אף פעם|מעכשיו|תזכור|זכור כלל|שמור כלל|הכלל שלי|ברירת מחדל|מחק כלל)/i;

  const SHORT_FOLLOWUP_PATTERN = /^(yes|yep|yeah|no|nope|ok|okay|sure|do it|go ahead|both|the first|the second|option \d|page|pages|pp\.|\$?\d+|zelle|venmo|cash|paypal|כן|בטח|לא|אוקיי|סבבה|תעשה|הראשון|השני|עמוד|עמודים|מזומן)\b/i;

  const CORE_READ_AND_RULE_TOOLS = new Set([
    'query_lessons_and_billing',
    'get_student_detail',
    'get_course_structure',
    'get_calendar_range',
    'get_tutor_settings_summary',
    'save_agent_rule',
    'delete_agent_rule'
  ]);

  const CHAPTER_WRITE_TOOLS = {
    ch1_analytics: [],
    ch2_calendar: ['schedule_lesson', 'cancel_lesson', 'record_session_recap', 'log_session_attendance', 'plan_curriculum_breakdown'],
    ch3_billing: ['record_student_payment', 'record_session_recap', 'draft_parent_outreach'],
    ch4_homework: ['assign_student_homework', 'update_homework', 'update_homework_formatting', 'delete_homework', 'add_student_shared_note'],
    ch5_recap: ['record_session_recap', 'mark_course_progress', 'update_student', 'add_student_shared_note', 'update_note_formatting'],
    ch6_courses: ['create_course', 'create_lesson', 'create_full_class', 'update_lesson_blocks', 'plan_curriculum_breakdown', 'mark_course_progress'],
    ch7_students_outreach: ['add_student', 'update_student', 'update_goal_blocks', 'copy_student_goals', 'add_student_shared_note', 'update_note_formatting', 'draft_parent_outreach'],
    ch8_styling_toolbox: ['update_lesson_blocks', 'update_goal_blocks', 'update_homework_formatting', 'update_note_formatting', 'draft_parent_outreach', 'create_lesson', 'update_homework', 'update_student', 'add_student_shared_note']
  };

  const JUDAIC_SPECIALIZED_TOOLS = new Set([
    'mark_parsha_progress',
    'mark_topic_progress',
    'add_study_material'
  ]);

  const JUDAIC_INTENT_PATTERN = /\b(parsha|parashah|parshiot|chumash|torah|haftorah|haftarah|aliyah|trop|trope|tefillin|shabbat|kashrut|bar mitzvah|bat mitzvah|dvar torah|midrash|jewish concept)\b|(פרשה|פרשת|חומש|תורה|הפטרה|עלייה|טעמי המקרא|תפילין|שבת|כשרות|בר מצווה|דבר תורה|מדרש)/i;

  function detectMentionedStudents(text, leanIndex) {
    const raw = String(text || '').toLowerCase();
    if (!raw || !leanIndex || !Array.isArray(leanIndex.students)) return [];
    const hits = [];
    for (const s of leanIndex.students) {
      if (!s || !s.id) continue;
      const sid = String(s.id).toLowerCase();
      const nameEn = String(s.name || '').toLowerCase().trim();
      const nameHe = String(s.nameHe || '').toLowerCase().trim();
      const firstEn = nameEn.split(/\s+/)[0] || '';
      const firstHe = nameHe.split(/\s+/)[0] || '';
      if (
        raw.includes(sid) ||
        (nameEn.length >= 2 && raw.includes(nameEn)) ||
        (nameHe.length >= 2 && raw.includes(nameHe)) ||
        (firstEn.length >= 3 && raw.includes(firstEn)) ||
        (firstHe.length >= 2 && raw.includes(firstHe))
      ) {
        hits.push(String(s.id));
      }
    }
    return hits;
  }

  function routeAgentIntent(params) {
    const p = params || {};
    const userText = String(p.userText || '').trim();
    const uiContext = p.uiContext || {};
    const leanIndex = p.leanIndex || {};
    const previousChapters = Array.isArray(p.previousChapters) ? p.previousChapters : [];

    const matched = new Set();
    const touchesPersonalRules = PERSONAL_RULE_PATTERN.test(userText);

    Object.keys(CHAPTER_PATTERNS).forEach(chId => {
      const patterns = CHAPTER_PATTERNS[chId];
      if (patterns.some(rx => rx.test(userText))) {
        matched.add(chId);
      }
    });

    // Cross-chapter operational couplings
    if (matched.has('ch3_billing')) {
      matched.add('ch1_analytics');
    }
    if (matched.has('ch2_calendar') && /\b(missed|no[- ]?show|late|charge|waive|fee|paid|unpaid|ביטול|חיוב)\b/i.test(userText)) {
      matched.add('ch3_billing');
    }
    if (matched.has('ch5_recap') && /\b(missed|canceled|cancelled|no[- ]?show|לא הגיע|בוטל)\b/i.test(userText)) {
      matched.add('ch2_calendar');
      matched.add('ch3_billing');
    }

    // Active UI context signals
    if (uiContext.openStudentSubTab === 'billing') matched.add('ch3_billing');
    else if (uiContext.openStudentSubTab === 'homework') matched.add('ch4_homework');
    else if (uiContext.openStudentSubTab === 'goals') matched.add('ch7_students_outreach');
    else if (uiContext.openStudentSubTab === 'continuity') matched.add('ch5_recap');

    // Follow-up continuity on short conversational replies
    const isShortFollowUp = userText.length <= 90 && (matched.size === 0 || SHORT_FOLLOWUP_PATTERN.test(userText));
    if (isShortFollowUp && previousChapters.length > 0) {
      previousChapters.forEach(ch => {
        if (CHAPTER_PATTERNS[ch]) matched.add(ch);
      });
    }

    // Broad fallback when prompt is open-ended
    const usedFallback = matched.size === 0;
    if (usedFallback) {
      if (uiContext.activeTab === 'calendar') {
        matched.add('ch2_calendar');
        matched.add('ch1_analytics');
      } else if (uiContext.activeTab === 'study') {
        matched.add('ch6_courses');
      } else {
        matched.add('ch5_recap');
        matched.add('ch4_homework');
        matched.add('ch2_calendar');
        matched.add('ch7_students_outreach');
      }
    }

    const activeChapterIds = Array.from(matched);
    const mentionedStudentIds = detectMentionedStudents(userText, leanIndex);
    if (uiContext.openStudentId && !mentionedStudentIds.includes(String(uiContext.openStudentId))) {
      mentionedStudentIds.push(String(uiContext.openStudentId));
    }

    const workspaceUsesJudaic =
      JUDAIC_INTENT_PATTERN.test(userText) ||
      (Array.isArray(leanIndex.students) && leanIndex.students.some(s =>
        s && s.hasParsha && (mentionedStudentIds.length === 0 || mentionedStudentIds.includes(String(s.id)))
      )) ||
      (Array.isArray(leanIndex.courses) && leanIndex.courses.some(c =>
        c && JUDAIC_INTENT_PATTERN.test(`${c.title_en || ''} ${c.title_he || ''} ${c.category || ''}`)
      ));

    return {
      activeChapterIds,
      touchesPersonalRules,
      mentionedStudentIds,
      includeJudaicTools: Boolean(workspaceUsesJudaic),
      usedFallback
    };
  }

  function selectToolsForRoute(routeResult, allToolDeclarations) {
    const rawDecls = Array.isArray(allToolDeclarations)
      ? (allToolDeclarations[0] && Array.isArray(allToolDeclarations[0].functionDeclarations)
          ? allToolDeclarations[0].functionDeclarations
          : allToolDeclarations)
      : [];

    const r = routeResult || {};
    const chapters = Array.isArray(r.activeChapterIds) ? r.activeChapterIds : [];
    const allowedNames = new Set(CORE_READ_AND_RULE_TOOLS);

    if (r.usedFallback) {
      // On open-ended prompts, expose all general tools (excluding specialized Judaic tools unless relevant)
      rawDecls.forEach(d => {
        if (d && d.name && !JUDAIC_SPECIALIZED_TOOLS.has(d.name)) {
          allowedNames.add(d.name);
        }
      });
    } else {
      chapters.forEach(chId => {
        const list = CHAPTER_WRITE_TOOLS[chId] || [];
        list.forEach(tName => allowedNames.add(tName));
      });
    }

    if (r.includeJudaicTools) {
      JUDAIC_SPECIALIZED_TOOLS.forEach(tName => allowedNames.add(tName));
    }

    const filtered = rawDecls.filter(d => d && allowedNames.has(d.name));
    return [{ functionDeclarations: filtered }];
  }

  const exported = {
    CHAPTER_PATTERNS,
    CORE_READ_AND_RULE_TOOLS,
    CHAPTER_WRITE_TOOLS,
    detectMentionedStudents,
    routeAgentIntent,
    selectToolsForRoute
  };
  root.TP_AGENT_ROUTER = exported;
  if (typeof window !== 'undefined') window.TP_AGENT_ROUTER = exported;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
