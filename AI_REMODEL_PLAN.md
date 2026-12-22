# TutorPilot Operator Architecture — Master 3-Section Blueprint (`AI_REMODEL_PLAN.md`)

## Core Vision: The 3-Pillar Operator Architecture

TutorPilot is unified around three coordinated layers:
1. **AI Operator (`My Agent`):** The single conversational workspace where the tutor instructs the AI and watches it operate TutorPilot live in a Split-View workspace.
2. **Clean View Layer:** Courses (`#view-study`), Students (`#view-students` & `#drawer-student-detail`), Calendar (`#view-calendar`), and Parent/Student/Independent Portals remain calm, scannable views of live data.
3. **Full Manual Control Layer:** Every layout block, attachment, schedule slot, billing record, and setting is controllable both manually and by `My Agent` through one **Shared Action Layer**.

### Technical Non-Negotiables Across All 3 Sections
1. **Lean `index.html` via External `/js/` Modules:** New AI rulebooks, intent routing, multi-step loop execution, shared actions, and 3-tier toolbox schemas/renderers live in dedicated `/js/*.js` modules (`js/agent-rulebook.js`, `js/agent-router.js`, `js/agent-engine.js`, `js/shared-actions.js`, `js/toolbox-blocks.js`).
2. **Zero Regressions:** Preserve 100% of existing DOM IDs, inline event handlers (`onclick`, `onchange`, `oninput`, `onsubmit`), `.hidden` toggles, Clerk auth flows, role isolation (`student_portal` & parent accounts blocked from Tutor AI), and Cloudflare D1/R2 sync. Verify via automated pre/post DOM ID & handler diffs.
3. **Preserve Production Subsystems:** Calendar-Driven FIFO Billing ledger (4 outcomes only, locked saved lessons, manual `sessionId` delete, global/per-student cancellation policies), full Homework Edit, PDF Full/Specific Pages inline Student Portal viewer, compact Custom Goals cards, long-press drag-to-reorder, Web Audio A-B loop player, and serialized merge-safe student sync.
4. **Full Parity & Calm Commercial UI:** 100% Light (`html.theme-daylight`) & Dark mode parity, English (LTR) & Hebrew (RTL) parity, unified brand accent, neutral slate secondary buttons, muted red strictly for Danger Zone/delete actions, Lucide stroke icons only, and zero UI emojis.
5. **100% Additive Backward-Compatible Data:** Existing plain-text lessons, custom goals, homework, and notes in D1 continue rendering identically across Tutor, Parent, Student, and Independent Student portals.
6. **Strict PII Boundary:** Never expose guardian emails, guardian phone numbers, student emails/phones, `studentAccessCode`, `parentConnectCode`, payment public tokens, or raw `data:` binary blobs to AI prompts or AI tool responses.

---

## Section 1 — The Brain, 3-Layer Rulebook, Multi-Step Engine & Core Tools

### 1.1 Modular 3-Layer Settings Book (`js/agent-rulebook.js` + `js/agent-router.js`)
- **Layer 1 — Core Constitution (Always Injected):**
  1. Real Tools Only
  2. Zero Pretend Execution (`await`ed `{ ok: true }` required)
  3. Report Verified Database Output Only
  4. Zero Mental Math / Zero Blind Counting (always use deterministic JS read tools)
  5. Read Before Acting
  6. Clarify Before Guessing (1–3 concise questions on ambiguity)
  7. No Silent Fallbacks (never downgrade unmatched booklet/PDF/course/goal to `Custom` text)
  8. Strict Data Routing (never dump schedules, billing, or homework into Private Teacher Notes)
  9. Exact Calendar Grounding (`YYYY-MM-DD` local reference calendar)
  10. Language & Format Parity (natural EN / Israeli HE, zero raw markdown in student/parent fields, zero UI emojis)
  11. Subject-Agnostic Core (Parsha/Bar Mitzvah tools activate only when relevant)
  12. Personal Rules Override Defaults (except safety, PII, and FIFO billing integrity)
  13. Live Execution Model (act immediately on unambiguous commands; clarify only ambiguity or bulk destructive wipes)
- **Layer 2 — 8 Dynamically Routed Playbooks (`js/agent-router.js`):**
  - Bilingual (English + Hebrew) + UI-context + follow-up continuity Intent Router injecting only matching chapters and narrowing declared tools:
    - Chapter 1: Analytics, Counts & Reporting (100% full `calendar_sessions` + FIFO scans, multi-slot days, inclusive/exclusive bounds, include/exclude students)
    - Chapter 2: Calendar & Multi-Lesson Scheduling (Calendar = sole source of billable lessons, exact `sessionId`/`timeSlot`, 4 valid outcomes only, `cancel_lesson` vs `record_session_recap`)
    - Chapter 3: Billing & FIFO Payments (`ledger_ops.js` single source of truth, cancellation policies, `record_student_payment` FIFO oldest-first + credit handling)
    - Chapter 4: Homework & Practice Lifecycle (real built-in resources first, hard JS block against silent `Custom` fallback with `closestMatches`, PDF Full vs Specific Pages, multi-day splitting, `assign_student_homework`, `update_homework`, `delete_homework`)
    - Chapter 5: End-of-Class Recap & Continuity (2–4 crisp `Last Taught` bullets, pacing-aware `Next to Teach`, course/booklet page range check-offs, zero unrequested homework)
    - Chapter 6: Courses, Booklets & Lesson Builder (`get_course_structure` before planning/editing, grounded materials)
    - Chapter 7: Student Roster, Custom Goals, Notes & Parent Outreach (`get_student_detail`, plain-text outreach grounded in real continuity/homework/FIFO balance)
    - Chapter 8: Live Styling, Layout & Toolbox Control (prepared vocabulary & hooks for Section 2)
- **Layer 3 — Personal Tutor Rules (D1 `agent_rules` + `functions/api/agent-rules.js`):**
  - `agent_rules` table (`id`, `tutor_user_id`, `school_id`, `scope` [`global`|`student`], `student_id`, `rule_text`, `enabled`, `created_at`, `updated_at`).
  - Tools `save_agent_rule` and `delete_agent_rule` + calm **"My Rules"** slide-over drawer in My Agent header (showing only Layer 3 Personal Rules).

### 1.2 Lean Context Index + 5 Deterministic On-Demand Read Tools (`js/agent-engine.js`)
- `getLeanAgentContextIndex()` replaces static roster dumps in `systemInstruction` (preserving legacy `getPortalContextData()` for existing test gates).
- 5 Read Tools over 100% live state + `GET /api/sessions?full=1&includeLedger=1`:
  1. `query_lessons_and_billing`
  2. `get_student_detail`
  3. `get_course_structure`
  4. `get_calendar_range`
  5. `get_tutor_settings_summary`

### 1.3 Production 5-Step Async Tool Loop & Fair Turn Quota (`js/agent-engine.js` + `functions/api/ai.js`)
- Up to 5 sequential `await`ed tool rounds per user turn, returning `{ ok, success, data, error, candidates, focusTarget, undoDescriptor }`.
- Preserves unmodified `candidates[0].content.parts` (including Gemini 3 `thoughtSignature` / `thought_signature` and `thought` parts) and pairs parallel `functionCall` / `functionResponse` turns in exact order while filtering `thought: true` parts from visible chat text.
- `POST /api/ai` supports `turnId` + `stepIndex`: charges **1 daily quota credit** on `stepIndex === 0` and permits up to 5 continuation steps (`stepIndex` `1..5`) in `APP_KV` (TTL 300s, bound to `user.id`).
- Chat history window expanded cleanly to 14 messages with payload compaction.

### 1.4 Upgraded/New Write Tools, Bug Fixes & 10-Part Golden Test Gate
- New `record_student_payment`, `update_homework`, `delete_homework`, `save_agent_rule`, `delete_agent_rule`.
- Upgraded `assign_student_homework` (hard JS resource-resolution guardrail, PDF Full/Specific Pages, multi-day splitting) and `schedule_lesson` / `cancel_lesson` / `record_session_recap` (`await`ed D1 sync, 4 outcomes only, multi-slot disambiguation).
- Fixes `"[object Object]"` bug in `sendStudentDrawerAiUpdate` and `polishOutreachMessageWithAi` and hardens `ai-chat.js` cross-device persistence.
- Verified via 10 automated Golden AI gates in `test_modular_curriculum_suite.js`.

---

## Section 2 — Shared Action Layer & Expanded 3-Tier Toolboxes (Gated After Section 1)

1. **Unified Shared Action Layer (`js/shared-actions.js`):**
   - `executeTutorPilotAction(actionType, payload, { source: 'manual' | 'agent' })` unifies manual UI controls and AI write tools, emitting structured `focusTarget` state-change events and reversible `undoDescriptor` entries.
2. **Expanded 3-Tier Additive Toolboxes (`js/toolbox-blocks.js`):**
   - **Tier 1 — Heavy Toolbox (Courses, Lessons & Custom Goals):** Multi-column rows, collapsible toggles/accordions, tables/grids, step cards, dividers, `Compact`/`Normal`/`Airy` spacing, H1/H2/H3, curated font/size/color presets, callouts, quotes, badges, per-block LTR/RTL, checklists, flashcards, comprehension checks, fill-in-the-blank, vocabulary cards, built-in timers, Teacher-Only blocks, inline PDFs (Full/Specific Pages), audio (speed + A-B loop), images/galleries, video embeds, link cards, booklet/lesson cross-links, Lucide icons, cover headers, and surface presets.
   - **Tier 2 — Medium Toolbox (Homework & Recaps):** Multi-day splitting, checklists, practice timers, rep targets, confidence check-ins, audio submission prompts, grouped booklet range chips, Full/Specific PDFs, course lessons, custom goals, tutor audio clips, reference images, link cards, headings/bullets/callouts, per-block LTR/RTL, structured `Last Taught`/`Next to Teach`, auto progress check-offs, pacing indicators.
   - **Tier 3 — Simple Toolbox (Shared Notes, Private Notes & Parent Messages):** Bold/italic/underline/highlight, `Normal`/`Large` size, bullet/numbered lists, dividers, note callouts, pin-to-top, per-line LTR/RTL, quick link chips, Shared Note attachments, and 1-tap Smart Templates & Tone Polish outputting clean plain text for WhatsApp/SMS/Email.
3. **Full AI Operator Control:**
   - Activates Chapter 8 structured block/style tools (`update_lesson_blocks`, `update_goal_blocks`, `update_homework_formatting`, `update_note_formatting`) through `executeTutorPilotAction` across Tutor, Parent, Student, and Independent Student portals.

---

## Section 3 — Unified Split-View Operator Workspace & Multi-Step Undo (Gated After Section 2)

1. **Zero-Clone Unified Split-View Workspace Inside `#view-ai`:**
   - Desktop splits into **Chat (Left)** and **Live TutorPilot Workspace (Right)** with resizable divider and Collapse/Expand toggle.
   - Uses CSS Grid/Flex layout docking of the **real existing DOM containers** (`#drawer-student-detail`, `#view-calendar`, `#view-study`) — zero DOM node cloning and zero duplicate DOM IDs.
   - **Auto-Follow Live Focus:** Automatically navigates to and highlights the active student, homework card, calendar date, billing ledger, or course lesson as `My Agent` reads or edits it.
   - **Mobile Mode Toggle:** Settings + mobile My Agent header toggle between **Top/Bottom Split** and **1-Tap Chat / Live Preview Flip**.
2. **Smart Context Shortcuts Across Tabs:**
   - In-tab AI buttons inside Student Profile, Calendar, and Courses open My Agent pre-docked to that exact entity with scoped UI context (preserving the fast End-of-Session Voice Recap modal).
3. **Live Execution + Session Multi-Step Undo Stack:**
   - Immediate live execution without blocking Confirm modals.
   - Session Multi-Step Undo Stack (`Undo` button in My Agent toolbar/message chip) reverting 1 or multiple steps across both local `APP_STATE` and Cloudflare D1 (including full FIFO billing ledger recalculation).
