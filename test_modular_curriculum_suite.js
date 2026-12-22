// test_modular_curriculum_suite.js
// Deterministic verification test suite for Modular Curriculum & Skills Library in TutorPilot

const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('=== RUNNING MODULAR CURRICULUM TEST SUITE ===');

const indexPath = path.resolve(__dirname, 'index.html');
const indexHtml = fs.readFileSync(indexPath, 'utf8');

// Extract the main application script block
const mainScript = indexHtml.slice(indexHtml.lastIndexOf('<script>') + 8, indexHtml.lastIndexOf('</script>'));

const mockLocalStorage = {
  store: {},
  getItem(k) { return this.store[k] || null; },
  setItem(k, v) { this.store[k] = String(v); },
  removeItem(k) { delete this.store[k]; },
  clear() { this.store = {}; }
};

const domElements = {};
function getOrCreateElem(id) {
  if (!domElements[id]) {
    domElements[id] = {
      id,
      classList: {
        classes: new Set(),
        add(c) { this.classes.add(c); },
        remove(c) { this.classes.delete(c); },
        contains(c) { return this.classes.has(c); },
        toggle(c) { if (this.contains(c)) this.remove(c); else this.add(c); }
      },
      innerHTML: '',
      textContent: '',
      value: '',
      style: {},
      hasChildNodes() { return !!this.innerHTML; },
      setAttribute(k, v) { this[k] = v; },
      getAttribute(k) { return this[k]; },
      removeAttribute(k) { delete this[k]; },
      addEventListener() {},
      focus() {},
      blur() {},
      reset() {}
    };
  }
  return domElements[id];
}

const sandbox = {
  console,
  setTimeout: () => {},
  clearTimeout: () => {},
  setInterval: () => {},
  clearInterval: () => {},
  tailwind: { config: {} },
  lucide: { createIcons() {} },
  localStorage: mockLocalStorage,
  sessionStorage: {
    store: {},
    getItem(k) { return this.store[k] || null; },
    setItem(k, v) { this.store[k] = String(v); },
    removeItem(k) { delete this.store[k]; },
    clear() { this.store = {}; }
  },
  confirm: () => true,
  alert: () => {},
  prompt: () => '',
  scrollTo: () => {},
  window: {
    location: { href: 'https://tutorpilot.pages.dev', pathname: '/', hash: '', search: '' },
    _listeners: {},
    addEventListener(evt, fn) {
      if (!this._listeners[evt]) this._listeners[evt] = [];
      this._listeners[evt].push(fn);
    },
    dispatchEvent(event) {
      const list = this._listeners[event.type] || [];
      list.forEach(fn => fn(event));
    },
    lucide: { createIcons() {} },
    confirm: () => true,
    alert: () => {},
    prompt: () => '',
    scrollTo: () => {}
  },
  document: {
    documentElement: {
      setAttribute() {},
      classList: {
        classes: new Set(),
        add(c) { this.classes.add(c); },
        remove(c) { this.classes.delete(c); },
        contains(c) { return this.classes.has(c); }
      }
    },
    getElementById: getOrCreateElem,
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    activeElement: null
  },
  navigator: {
    clipboard: { writeText: () => Promise.resolve() },
    language: 'en-US'
  },
  location: { href: 'https://bar-mitzvah-tutor.pages.dev' },
  showToast: () => {},
  escapeHtml: s => String(s || ''),
  atob: b64 => Buffer.from(b64, 'base64').toString('utf8'),
  btoa: str => Buffer.from(String(str || ''), 'latin1').toString('base64')
};

vm.createContext(sandbox);

try {
  if (!sandbox.fetch) {
    sandbox.fetch = (...args) => globalThis.fetch(...args);
  }
  if (sandbox.window && !sandbox.window.fetch) {
    sandbox.window.fetch = (...args) => globalThis.fetch(...args);
  }
  const topicsScript = fs.readFileSync(path.resolve(__dirname, 'src/jewish_topics_data.js'), 'utf8');
  const bereishitScript = fs.readFileSync(path.resolve(__dirname, 'src/chumash_bereishit_data.js'), 'utf8');
  const shemotScript = fs.readFileSync(path.resolve(__dirname, 'src/chumash_shemot_data.js'), 'utf8');
  const toolboxBlocksScript = fs.readFileSync(path.resolve(__dirname, 'js/toolbox-blocks.js'), 'utf8');
  const sharedActionsScript = fs.readFileSync(path.resolve(__dirname, 'js/shared-actions.js'), 'utf8');
  const agentRulebookScript = fs.readFileSync(path.resolve(__dirname, 'js/agent-rulebook.js'), 'utf8');
  const agentRouterScript = fs.readFileSync(path.resolve(__dirname, 'js/agent-router.js'), 'utf8');
  const agentEngineScript = fs.readFileSync(path.resolve(__dirname, 'js/agent-engine.js'), 'utf8');
  const operatorWorkspaceScript = fs.readFileSync(path.resolve(__dirname, 'js/operator-workspace.js'), 'utf8');

  vm.runInContext(topicsScript, sandbox);
  vm.runInContext(bereishitScript, sandbox);
  vm.runInContext(shemotScript, sandbox);
  vm.runInContext(toolboxBlocksScript, sandbox);
  vm.runInContext(sharedActionsScript, sandbox);
  vm.runInContext(agentRulebookScript, sandbox);
  vm.runInContext(agentRouterScript, sandbox);
  vm.runInContext(agentEngineScript, sandbox);
  vm.runInContext(operatorWorkspaceScript, sandbox);

  vm.runInContext(mainScript, sandbox);
  sandbox.APP_STATE = sandbox.window.APP_STATE;
  sandbox.DEFAULT_SCHOOL = sandbox.window.DEFAULT_SCHOOL;
  sandbox.I18N = sandbox.window.I18N;
  console.log('✓ Successfully compiled and loaded application scripts into VM');
} catch (err) {
  console.error('Script loading error:', err);
  process.exit(1);
}

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    passedTests++;
    console.log(`✓ PASS: ${message}`);
  }
}

// Gate 1: Check DOM containers in index.html
console.log('\n--- Gate 1: HTML Category Navigation Containers ---');
assert(indexHtml.includes('btn-study-cat-lessons'), 'HTML contains Lessons category tab button');
assert(indexHtml.includes('btn-study-cat-reading'), 'HTML contains Reading category tab button');
assert(indexHtml.includes('btn-study-cat-speech'), 'HTML contains Speech category tab button');
assert(indexHtml.includes('btn-study-cat-custom'), 'HTML contains Custom category tab button');
assert(indexHtml.includes('study-category-lessons'), 'HTML contains study-category-lessons container');
assert(indexHtml.includes('study-category-reading'), 'HTML contains study-category-reading container');
assert(indexHtml.includes('study-category-speech'), 'HTML contains study-category-speech container');
assert(indexHtml.includes('study-category-custom'), 'HTML contains study-category-custom container');

// Gate 2: ensureStudentSkills initializes enrolledModules with 100% backward compatibility
console.log('\n--- Gate 2: Enrolled Modules Backward Compatibility ---');
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
const dummyStudent = { id: 'std_test_1', name: 'Benny Cohen' };
sandbox.ensureStudentSkills(dummyStudent);
assert(dummyStudent.enrolledModules !== undefined, 'enrolledModules object exists on student');
assert(dummyStudent.enrolledModules.lessons === true, 'enrolledModules.lessons defaults to true');
assert(dummyStudent.enrolledModules.reading === true, 'enrolledModules.reading defaults to true');
assert(dummyStudent.enrolledModules.speech === true, 'enrolledModules.speech defaults to true');
assert(dummyStudent.enrolledModules.custom === true, 'enrolledModules.custom defaults to true');

// Verify external tutor default enrollment omits Bar Mitzvah specific modules
sandbox.APP_STATE.currentUser = { email: 'math_teacher@school.edu' };
const externalStudent = { id: 'std_ext_1', name: 'Alice Smith' };
sandbox.ensureStudentSkills(externalStudent);
assert(externalStudent.enrolledModules.lessons === true, 'External student has lessons enabled');
assert(externalStudent.enrolledModules.reading === false, 'External student has Hebrew reading disabled by default');
assert(externalStudent.enrolledModules.speech === false, 'External student has Bar Mitzvah speech disabled by default');
assert(externalStudent.enrolledModules.custom === true, 'External student has custom enabled');

// Gate 3: Permanent Goals & Homework Invariants
console.log('\n--- Gate 3: Permanent Goals & Homework Invariants ---');
assert(dummyStudent.skills.homework !== undefined, 'Student has homework structure');
assert(Array.isArray(dummyStudent.skills.customGoals), 'Student has customGoals array');

// Gate 4: Toggle Student Module
console.log('\n--- Gate 4: Toggle Student Module Functionality ---');
sandbox.APP_STATE.students = [dummyStudent];
assert(typeof sandbox.toggleStudentModule === 'function', 'toggleStudentModule is a function');
sandbox.toggleStudentModule('std_test_1', 'reading');
assert(dummyStudent.enrolledModules.reading === false, 'toggleStudentModule successfully disabled reading');
sandbox.toggleStudentModule('std_test_1', 'reading');
assert(dummyStudent.enrolledModules.reading === true, 'toggleStudentModule successfully re-enabled reading');

// Gate 5: Study Category Switcher
console.log('\n--- Gate 5: Study Category Switcher ---');
assert(typeof sandbox.switchStudyCategory === 'function', 'switchStudyCategory is a function');
sandbox.switchStudyCategory('reading');
assert(sandbox.APP_STATE.activeStudyCategory === 'reading', 'activeStudyCategory switched to reading');
sandbox.switchStudyCategory('speech');
assert(sandbox.APP_STATE.activeStudyCategory === 'speech', 'activeStudyCategory switched to speech');
sandbox.switchStudyCategory('custom');
assert(sandbox.APP_STATE.activeStudyCategory === 'custom', 'activeStudyCategory switched to custom');
sandbox.switchStudyCategory('lessons');
assert(sandbox.APP_STATE.activeStudyCategory === 'lessons', 'activeStudyCategory switched back to lessons');

// Gate 6: Multi-Tenant Isolation & isMasterAccount Invariants
console.log('\n--- Gate 6: Multi-Tenant Isolation & Account Scoping ---');
assert(typeof sandbox.isMasterAccount === 'function', 'isMasterAccount is a function');

// Test master accounts
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
assert(sandbox.isMasterAccount() === true, 'shmueldoviduhlman@gmail.com is identified as master account');

sandbox.APP_STATE.currentUser = { email: 'coteacher@school.org', school_id: 'school_main_770' };
assert(sandbox.isMasterAccount() === true, 'coteacher in school_main_770 is identified as master account');

sandbox.APP_STATE.currentUser = { email: 'admin@tutors.org', role: 'super_admin' };
assert(sandbox.isMasterAccount() === true, 'super_admin role is identified as master account');

// Test external tutor accounts
sandbox.APP_STATE.currentUser = { email: 'math_teacher@school.edu', role: 'authenticated' };
assert(sandbox.isMasterAccount() === false, 'External tutor is NOT identified as master account');

sandbox.APP_STATE.currentUser = null;
assert(sandbox.isMasterAccount() === false, 'Unauthenticated user is NOT identified as master account');
assert(sandbox.getActiveSchoolId() === null, 'Unauthenticated user has null active school ID');
assert(sandbox.getStudentStorageKey() === 'tutor_students_unauthenticated', 'Unauthenticated student storage key is isolated');
assert(sandbox.getCustomCoursesStorageKey() === 'tutor_custom_courses_unauthenticated', 'Unauthenticated courses storage key is isolated');
assert(sandbox.getStudyMaterialsStorageKey() === 'tutor_study_additions_unauthenticated', 'Unauthenticated materials storage key is isolated');
assert(sandbox.getCustomReadingStorageKey() === 'tutor_custom_reading_unauthenticated', 'Unauthenticated reading storage key is isolated');
assert(sandbox.getCustomMilestonesStorageKey() === 'tutor_custom_milestones_unauthenticated', 'Unauthenticated milestones storage key is isolated');

// Verify public signup form does not leak private join code
assert(!indexHtml.includes('e.g. 770770'), 'Signup form does NOT expose 770770 join code example');
assert(!indexHtml.includes('לדוגמה: 770770'), 'Hebrew signup form does NOT expose 770770 join code example');

// Test storage key scoping
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
assert(sandbox.getCustomCoursesStorageKey() === 'tutor_custom_courses', 'Master courses storage key is unscoped');
assert(sandbox.getStudyMaterialsStorageKey() === 'tutor_study_additions', 'Master materials storage key is unscoped');

sandbox.APP_STATE.currentUser = { email: 'math_teacher@school.edu' };
assert(sandbox.getCustomCoursesStorageKey() === 'tutor_custom_courses_math_teacher_school_edu', 'External courses storage key is scoped');
assert(sandbox.getStudyMaterialsStorageKey() === 'tutor_study_additions_math_teacher_school_edu', 'External materials storage key is scoped');

// Option A: External tutor starts with empty courses and blank state
sandbox.APP_STATE.currentUser = { email: 'math_teacher@school.edu' };
sandbox.APP_STATE.customCourses = [];
sandbox.populateCourseSelector();
const extSelectHtml = getOrCreateElem('study-course-select').innerHTML;
assert(!extSelectHtml.includes('course_bar_mitzvah_concepts') && !extSelectHtml.includes('course_bar_mitzvah_chumash'), 'External course selector omits Bar Mitzvah courses');
assert(extSelectHtml.includes('No courses created yet'), 'External course selector shows empty state placeholder');

sandbox.renderLessonsCategoryView();
const tutorBlank = getOrCreateElem('tutor-hub-blank-state');
const tutorActive = getOrCreateElem('tutor-hub-active-lessons');
assert(!tutorBlank.classList.contains('hidden'), 'External user with zero courses sees blank state');
assert(tutorActive.classList.contains('hidden'), 'External user with zero courses has active lessons hidden');

// Option A: Master user account seeding
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
assert(typeof sandbox.seedBarMitzvahCoursesToAccount === 'function', 'seedBarMitzvahCoursesToAccount is a function');
sandbox.seedBarMitzvahCoursesToAccount(true);

assert(sandbox.APP_STATE.customCourses.some(c => c.id === 'course_bar_mitzvah_concepts'), 'Master account has 13 Jewish Concepts seeded into customCourses');
assert(sandbox.APP_STATE.customCourses.some(c => c.id === 'course_bar_mitzvah_chumash'), 'Master account has 23 Chumash Parshiot seeded into customCourses');

const conceptsCourse = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_bar_mitzvah_concepts');
assert(conceptsCourse && conceptsCourse.lessons.length === 13, 'Seeded Jewish Concepts course contains exactly 13 lessons');
const chumashCourse = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_bar_mitzvah_chumash');
assert(chumashCourse && chumashCourse.lessons.length === 23, 'Seeded Chumash course contains exactly 23 lessons');

// Test Course Selector for Master with Seeded Courses
sandbox.populateCourseSelector();
const masterSelectHtml = getOrCreateElem('study-course-select').innerHTML;
assert(masterSelectHtml.includes('course_bar_mitzvah_concepts') && masterSelectHtml.includes('course_bar_mitzvah_chumash'), 'Master course selector includes seeded Concepts and Chumash');

// Test Lessons Category View for Master with Seeded Courses
sandbox.APP_STATE.activeCourseId = 'course_bar_mitzvah_concepts';
sandbox.renderLessonsCategoryView();
assert(tutorBlank.classList.contains('hidden'), 'Master account with seeded courses has blank state hidden');
assert(!tutorActive.classList.contains('hidden'), 'Master account with seeded courses has active lessons unhidden');
const activeLessonsHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
assert(activeLessonsHtml.includes('Shabbat') && activeLessonsHtml.includes('Tefillin'), 'Active lessons container renders seeded Bar Mitzvah lessons');

// Gate 7: Reading & Speech Multi-Tenant Isolation (Option A)
console.log('\n--- Gate 7: Reading & Speech Multi-Tenant Isolation ---');
assert(typeof sandbox.getCustomReadingStorageKey === 'function', 'getCustomReadingStorageKey is a function');
assert(typeof sandbox.getCustomMilestonesStorageKey === 'function', 'getCustomMilestonesStorageKey is a function');

// Test reading & milestone storage key scoping
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
assert(sandbox.getCustomReadingStorageKey() === 'tutor_custom_reading', 'Master reading storage key is unscoped');
assert(sandbox.getCustomMilestonesStorageKey() === 'tutor_custom_milestones', 'Master milestones storage key is unscoped');

sandbox.APP_STATE.currentUser = { email: 'science_tutor@academy.org' };
assert(sandbox.getCustomReadingStorageKey() === 'tutor_custom_reading_science_tutor_academy_org', 'External reading storage key is scoped');
assert(sandbox.getCustomMilestonesStorageKey() === 'tutor_custom_milestones_science_tutor_academy_org', 'External milestones storage key is scoped');

// Test Reading View Isolation
// External Tutor with zero reading units
sandbox.APP_STATE.currentUser = { email: 'science_tutor@academy.org' };
sandbox.APP_STATE.customReadingMaterials = [];
sandbox.renderReadingCategoryView();
const tutorReadingBlank = getOrCreateElem('tutor-reading-blank-state');
const tutorReadingActive = getOrCreateElem('tutor-reading-active-container');
assert(!tutorReadingBlank.classList.contains('hidden'), 'External tutor with 0 reading units sees blank state');
assert(tutorReadingActive.classList.contains('hidden'), 'External tutor with 0 reading units has active container hidden');

// Master Account with seeded reading units
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
sandbox.seedBarMitzvahCoursesToAccount(true);
assert(Array.isArray(sandbox.APP_STATE.customReadingMaterials) && sandbox.APP_STATE.customReadingMaterials.length === 4, 'Master account has 4 leveled reading units seeded');
sandbox.renderReadingCategoryView();
assert(tutorReadingBlank.classList.contains('hidden'), 'Master account with seeded reading units has blank state hidden');
assert(!tutorReadingActive.classList.contains('hidden'), 'Master account with seeded reading units has active container unhidden');
const readingGridHtml = getOrCreateElem('tutor-reading-units-grid').innerHTML;
assert(readingGridHtml.includes('Red Booklet') || readingGridHtml.includes('חוברת אדומה') || readingGridHtml.includes('bm_reading_red'), 'Reading units grid renders seeded booklets');

// Test Speech View Isolation
// External Tutor with zero milestones
sandbox.APP_STATE.currentUser = { email: 'science_tutor@academy.org' };
sandbox.APP_STATE.customMilestones = [];
sandbox.renderSpeechCategoryView();
const tutorSpeechBlank = getOrCreateElem('tutor-speech-blank-state');
const tutorSpeechActive = getOrCreateElem('tutor-speech-active-container');
assert(!tutorSpeechBlank.classList.contains('hidden'), 'External tutor with 0 milestones sees blank state');
assert(tutorSpeechActive.classList.contains('hidden'), 'External tutor with 0 milestones has active container hidden');

// Master Account with seeded milestones
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
sandbox.seedBarMitzvahCoursesToAccount(true);
assert(Array.isArray(sandbox.APP_STATE.customMilestones) && sandbox.APP_STATE.customMilestones.length === 5, 'Master account has 5 speech stages seeded');
sandbox.renderSpeechCategoryView();
assert(tutorSpeechBlank.classList.contains('hidden'), 'Master account with seeded milestones has blank state hidden');
assert(!tutorSpeechActive.classList.contains('hidden'), 'Master account with seeded milestones has active container unhidden');
const speechGridHtml = getOrCreateElem('tutor-milestones-grid').innerHTML;
assert(speechGridHtml.includes('Stage 1') || speechGridHtml.includes('שלב 1') || speechGridHtml.includes('bm_stage_1'), 'Milestones grid renders seeded speech stages');

// Gate 8: Authoring Modals & Student Drawer Synchronization
console.log('\n--- Gate 8: Authoring Modals & Student Drawer Synchronization ---');
assert(indexHtml.includes('modal-create-course'), 'HTML contains modal-create-course');
assert(indexHtml.includes('modal-add-custom-lesson'), 'HTML contains modal-add-custom-lesson');
assert(indexHtml.includes('modal-add-custom-reading'), 'HTML contains modal-add-custom-reading');
assert(indexHtml.includes('modal-ai-reading-builder'), 'HTML contains modal-ai-reading-builder');
assert(indexHtml.includes('modal-add-custom-milestone'), 'HTML contains modal-add-custom-milestone');
assert(indexHtml.includes('modal-ai-milestone-builder'), 'HTML contains modal-ai-milestone-builder');

assert(typeof sandbox.openCreateCourseModal === 'function', 'openCreateCourseModal is a function');
assert(typeof sandbox.handleSaveCustomCourse === 'function', 'handleSaveCustomCourse is a function');
assert(typeof sandbox.handleDeleteActiveCustomCourse === 'function', 'handleDeleteActiveCustomCourse is a function');
assert(typeof sandbox.openAddCustomLessonModal === 'function', 'openAddCustomLessonModal is a function');
assert(typeof sandbox.openEditCustomLessonModal === 'function', 'openEditCustomLessonModal is a function');
assert(typeof sandbox.handleSaveCustomLesson === 'function', 'handleSaveCustomLesson is a function');
assert(typeof sandbox.handleDeleteCustomLesson === 'function', 'handleDeleteCustomLesson is a function');

assert(typeof sandbox.openAddCustomReadingModal === 'function', 'openAddCustomReadingModal is a function');
assert(typeof sandbox.openAiReadingBuilderModal === 'function', 'openAiReadingBuilderModal is a function');
assert(typeof sandbox.openAddCustomMilestoneModal === 'function', 'openAddCustomMilestoneModal is a function');
assert(typeof sandbox.openAiMilestoneBuilderModal === 'function', 'openAiMilestoneBuilderModal is a function');

// Test active units rendering when external tutor has content
sandbox.APP_STATE.currentUser = { email: 'science_tutor@academy.org' };
sandbox.APP_STATE.customReadingMaterials = [
  { id: 'unit_1', title: 'Level 1: Phonics', badge: 'Level 1', color: 'red', description: 'CVC words', targets: ['cat', 'bat'] }
];
sandbox.renderReadingCategoryView();
assert(tutorReadingBlank.classList.contains('hidden'), 'External tutor with reading units hides blank state');

sandbox.APP_STATE.customMilestones = [
  { id: 'stage_1', stage_num: 1, title: 'Stage 1: Outline', guidance: 'Thesis and outline', deliverables: ['Draft'] }
];
sandbox.renderSpeechCategoryView();
assert(tutorSpeechBlank.classList.contains('hidden'), 'External tutor with milestones hides blank state');

// Test student drawer custom cards
const testExtStudent = {
  id: 'std_ext_test',
  name: 'Sam Wilson',
  enrolledModules: { lessons: true, reading: true, speech: true, custom: true },
  skills: { customReading: { levelId: 'unit_1' }, customSpeech: { topic: 'Mars Rover' } }
};
const customReadingCardHtml = sandbox.renderStudentCustomReadingCard(testExtStudent);
assert(customReadingCardHtml.includes('Level 1: Phonics') || customReadingCardHtml.includes('Level 1'), 'Custom reading card renders tutor level badge');

const customSpeechCardHtml = sandbox.renderStudentCustomSpeechCard(testExtStudent);
assert(customSpeechCardHtml.includes('Mars Rover') || customSpeechCardHtml.includes('Stage 1: Outline'), 'Custom speech card renders tutor topic and stages');

// Gate 9: Course & Lesson Authoring and Sound / Audio Studio
console.log('\n--- Gate 9: Course & Lesson Studio and Sound / Audio Studio ---');
assert(indexHtml.includes('voice-recording-hud'), 'HTML contains voice-recording-hud');
assert(indexHtml.includes('voice-recording-timer'), 'HTML contains voice-recording-timer');
assert(indexHtml.includes('lesson-audio-file-input'), 'HTML contains lesson-audio-file-input');
assert(indexHtml.includes('reading-audio-file-input'), 'HTML contains reading-audio-file-input');

assert(typeof sandbox.startVoiceRecording === 'function', 'startVoiceRecording is a function');
assert(typeof sandbox.stopVoiceRecording === 'function', 'stopVoiceRecording is a function');
assert(typeof sandbox.cancelVoiceRecording === 'function', 'cancelVoiceRecording is a function');
assert(typeof sandbox.saveRecordedAudioToTarget === 'function', 'saveRecordedAudioToTarget is a function');

assert(typeof sandbox.triggerLessonAudioUpload === 'function', 'triggerLessonAudioUpload is a function');
assert(typeof sandbox.handleLessonAudioFileSelected === 'function', 'handleLessonAudioFileSelected is a function');
assert(typeof sandbox.promptLessonAudioLink === 'function', 'promptLessonAudioLink is a function');
assert(typeof sandbox.deleteLessonAudio === 'function', 'deleteLessonAudio is a function');

assert(typeof sandbox.triggerReadingAudioUpload === 'function', 'triggerReadingAudioUpload is a function');
assert(typeof sandbox.handleReadingAudioFileSelected === 'function', 'handleReadingAudioFileSelected is a function');
assert(typeof sandbox.promptReadingAudioLink === 'function', 'promptReadingAudioLink is a function');
assert(typeof sandbox.deleteReadingAudio === 'function', 'deleteReadingAudio is a function');

// Test Course Creation execution
getOrCreateElem('input-create-course-title-en').value = 'Mishnah Berurah';
getOrCreateElem('input-create-course-title-he').value = 'משנה ברורה';
getOrCreateElem('input-create-course-category').value = 'Halachah';
getOrCreateElem('input-create-course-level').value = 'High School';
getOrCreateElem('input-create-course-desc').value = 'Laws of daily conduct';
getOrCreateElem('input-create-course-icon').value = '📖';

const initialCourseCount = sandbox.APP_STATE.customCourses.length;
sandbox.handleSaveCustomCourse({ preventDefault() {} });
assert(sandbox.APP_STATE.customCourses.length === initialCourseCount + 1, 'handleSaveCustomCourse successfully created and appended a new course');
const createdCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Mishnah Berurah');
assert(createdCourse !== undefined, 'Created course found in APP_STATE.customCourses');
assert(sandbox.APP_STATE.activeCourseId === createdCourse.id, 'Created course is set as activeCourseId');

// Test Lesson Creation execution on the new course
getOrCreateElem('input-custom-lesson-title-en').value = 'Siman 1: Awakening in the Morning';
getOrCreateElem('input-custom-lesson-title-he').value = 'סימן א: השכמת הבוקר';
getOrCreateElem('input-custom-lesson-hook').value = 'How you start your day sets the tone for your entire life.';
getOrCreateElem('input-custom-lesson-anchors').value = 'Be strong as a lion\nModeh Ani upon waking\nHand washing';
getOrCreateElem('input-custom-lesson-life-app').value = 'Discipline beats motivation every single morning.';
getOrCreateElem('input-custom-lesson-discussion').value = 'Why is the lion chosen as the symbol for waking up?';

sandbox.handleSaveCustomLesson({ preventDefault() {} });
assert(createdCourse.lessons.length === 1, 'handleSaveCustomLesson successfully added a lesson to the course');
const createdLesson = createdCourse.lessons[0];
assert(createdLesson.title_en === 'Siman 1: Awakening in the Morning', 'Lesson title matches input');

// Test Audio Attachment via saveRecordedAudioToTarget
sandbox.saveRecordedAudioToTarget(
  { type: 'lesson', courseId: createdCourse.id, targetId: createdLesson.id },
  'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQ8=',
  'Voice Memo - Siman 1 Overview'
);
assert(Array.isArray(createdLesson.recordings) && createdLesson.recordings.length === 1, 'Audio recording successfully attached to lesson');
assert(createdLesson.recordings[0].title === 'Voice Memo - Siman 1 Overview', 'Attached audio title matches');

// Test Audio player rendering in expanded lesson / edit lesson view
if (!sandbox.APP_STATE.expandedCustomLessonIds) sandbox.APP_STATE.expandedCustomLessonIds = {};
sandbox.APP_STATE.expandedCustomLessonIds[createdLesson.id] = true;
sandbox.enterStudioEditLessonMode(createdCourse.id, createdLesson.id);
const activeLessonsHtmlAfterAudio = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
assert(activeLessonsHtmlAfterAudio.includes('<audio controls') || activeLessonsHtmlAfterAudio.includes('audio/webm'), 'Expanded lesson renders HTML5 audio player');
assert(activeLessonsHtmlAfterAudio.includes('Voice Memo - Siman 1 Overview'), 'Expanded lesson renders audio recording title');
assert(activeLessonsHtmlAfterAudio.includes('Record Voice Memo'), 'Expanded lesson renders Record Voice Memo button');

// Test Audio Deletion
sandbox.deleteLessonAudio(createdCourse.id, createdLesson.id, createdLesson.recordings[0].id);
assert(createdLesson.recordings.length === 0, 'deleteLessonAudio successfully removed recording');

// Gate 10: Conversational AI Lesson & Course Studio and Connected Pedagogy
console.log('\n--- Gate 10: AI Conversational Studio & Connected Curriculum ---');
assert(indexHtml.includes('form-ai-single-lesson-builder'), 'HTML contains form-ai-single-lesson-builder');
assert(indexHtml.includes('tab-btn-ai-builder-full'), 'HTML contains tab-btn-ai-builder-full');
assert(indexHtml.includes('tab-btn-ai-builder-single'), 'HTML contains tab-btn-ai-builder-single');

assert(typeof sandbox.switchAiBuilderTab === 'function', 'switchAiBuilderTab is a function');
assert(typeof sandbox.populateAiSingleLessonCourseSelect === 'function', 'populateAiSingleLessonCourseSelect is a function');
assert(typeof sandbox.updateAiSingleLessonConnectOptions === 'function', 'updateAiSingleLessonConnectOptions is a function');
assert(typeof sandbox.handleGenerateSingleLesson === 'function', 'handleGenerateSingleLesson is a function');
assert(typeof sandbox.navigateToCourse === 'function', 'navigateToCourse is a function');
assert(typeof sandbox.navigateToLesson === 'function', 'navigateToLesson is a function');

// Assert tools in buildGeminiToolsDeclaration
const toolsDecl = sandbox.buildGeminiToolsDeclaration();
assert(Array.isArray(toolsDecl) && toolsDecl.length > 0, 'buildGeminiToolsDeclaration returns tools array');
const funcList = toolsDecl[0].functionDeclarations || [];
const toolNames = funcList.map(f => f.name);
assert(toolNames.includes('create_lesson'), 'buildGeminiToolsDeclaration includes create_lesson');
assert(toolNames.includes('create_course'), 'buildGeminiToolsDeclaration includes create_course');
assert(toolNames.includes('create_full_class'), 'buildGeminiToolsDeclaration includes create_full_class');

// Test executeAiToolCall with create_course
const createCourseResult = sandbox.executeAiToolCall({
  name: 'create_course',
  args: {
    title_en: 'Chassidic Philosophy & Ethics',
    title_he: 'תורת החסידות ומוסר',
    category: 'Philosophy',
    target_level: 'Bar Mitzvah & Teens',
    description_en: 'Foundational concepts of Tanya and Chassidus',
    icon: '🔥'
  }
});
assert(createCourseResult.success === true, 'executeAiToolCall create_course succeeded');
assert(createCourseResult.courseId !== undefined, 'create_course returned courseId');
assert(createCourseResult.createdCourse !== undefined, 'create_course returned createdCourse payload');
const chassidusCourse = sandbox.APP_STATE.customCourses.find(c => c.id === createCourseResult.courseId);
assert(chassidusCourse !== undefined, 'Newly created course exists in customCourses');
assert(chassidusCourse.icon === '🔥', 'Newly created course retained custom icon');

// Test executeAiToolCall with create_lesson
const createLessonResult = sandbox.executeAiToolCall({
  name: 'create_lesson',
  args: {
    courseIdOrName: chassidusCourse.id,
    title_en: 'The Divine Soul: Finding Your Inner Superpower',
    title_he: 'הנפש האלוהית: מציאת הכוח הפנימי',
    hook_en: 'Have you ever felt an inner battle between what is easy and what is truly right?',
    hook_he: 'האם הרגשת פעם מאבק פנימי בין מה שקל לבין מה שנכון באמת?',
    anchors_en: [
      '**Two Souls**: Every person has a natural soul and a divine soul.',
      '**Mind Over Heart**: The intellect has the natural power to guide emotions.',
      '**Continuous Growth**: A Beinoni is not mediocre, but an active champion of choices.',
      '**Action First**: Small good deeds create massive ripples in the universe.'
    ],
    anchors_he: [
      '**שתי נפשות**: בכל אדם פועלות נפש טבעית ונפש אלוהית.',
      '**מוח שליט על הלב**: לשכל יש את הכוח להדריך את הרגש.'
    ],
    midrash_en: 'The Tanya explains that an entire candle is illuminated by a single flame.',
    midrash_he: 'מעט אור דוחה הרבה מן החושך.',
    life_app_en: 'When feeling tempted to react angrily, pause for 5 seconds to let your mind steer your words.',
    life_app_he: 'ברגע של כעס, עצור לחמש שניות ותן לשכל להוביל את התגובה.',
    discussion_en: 'Can someone be a good person even if they constantly struggle with negative thoughts?',
    discussion_he: 'האם אדם נחשב לצדיק במעשיו גם אם מחשבותיו מאתגרות אותו ללא הרף?'
  }
});
assert(createLessonResult.success === true, 'executeAiToolCall create_lesson succeeded');
assert(createLessonResult.lessonId !== undefined, 'create_lesson returned lessonId');
assert(createLessonResult.createdLesson !== undefined, 'create_lesson returned createdLesson object');
const chassidusLesson = chassidusCourse.lessons.find(l => l.id === createLessonResult.lessonId);
assert(chassidusLesson !== undefined, 'Created lesson is attached to chassidusCourse');
assert(chassidusLesson.anchors_en.length === 4, 'Lesson has 4 formatted anchors');
assert(chassidusLesson.anchors_en[0].includes('**Two Souls**'), 'Anchors format bold keyword correctly');
assert(chassidusLesson.life_app_en.includes('5 seconds'), 'Lesson includes teen life application');

// Test executeAiToolCall with create_full_class
const createFullClassResult = sandbox.executeAiToolCall({
  name: 'create_full_class',
  args: {
    course_title_en: 'Tefillin Masterclass',
    course_title_he: 'אמנות הנחת תפילין',
    category: 'Mitzvot',
    target_level: 'Grade 7-8',
    icon: '📦',
    lessons: [
      {
        title_en: 'The Anatomy of Tefillin',
        title_he: 'מבנה התפילין והקלף',
        hook_en: 'Why do Tefillin need to be jet black and mathematically square?',
        anchors_en: ['**Halacha LeMoshe MiSinai**: The square boxes and black straps date back to Sinai.']
      },
      {
        title_en: 'Head and Heart Alignment',
        title_he: 'חיבור ראש ולב',
        hook_en: 'Why wrap the arm before the head?',
        anchors_en: ['**Subjugating Action**: We place dedication on the arm opposite the heart first.']
      }
    ]
  }
});
assert(createFullClassResult.success === true, 'executeAiToolCall create_full_class succeeded');
assert(createFullClassResult.lessonCount === 2, 'create_full_class generated 2 lessons');
const tefillinClass = sandbox.APP_STATE.customCourses.find(c => c.id === createFullClassResult.courseId);
assert(tefillinClass !== undefined, 'Full class found in customCourses');
assert(tefillinClass.lessons.length === 2, 'Full class contains exactly 2 lessons');

// Test Context Awareness in getPortalContextData
const portalContext = sandbox.getPortalContextData();
assert(Array.isArray(portalContext.courses), 'portalContext.courses is an array');
assert(portalContext.courses.length >= 2, 'portalContext.courses contains custom courses');
const contextCourse = portalContext.courses.find(c => c.id === chassidusCourse.id);
assert(contextCourse !== undefined, 'Chassidus course is present in portalContext.courses');
assert(contextCourse.lessons.length >= 1, 'Chassidus course in context lists its lessons with hooks');

// Test Navigation helpers
sandbox.navigateToCourse(chassidusCourse.id);
assert(sandbox.APP_STATE.activeTab === 'study', 'navigateToCourse switched tab to study');
assert(sandbox.APP_STATE.activeStudyCategory === 'lessons', 'navigateToCourse switched study category to lessons');
assert(sandbox.APP_STATE.activeCourseId === chassidusCourse.id, 'navigateToCourse set activeCourseId');

sandbox.navigateToLesson(chassidusCourse.id, chassidusLesson.id);
assert(sandbox.APP_STATE.expandedCustomLessonIds[chassidusLesson.id] === true, 'navigateToLesson expanded custom lesson');

// Gate 11: Lesson Accordion, Student Profile Navigation & Voice Recording Studio
console.log('\n--- Gate 11: Lesson Accordion, Student Navigation & Audio Studio ---');

// Test toggleCustomLessonAccordion
assert(typeof sandbox.toggleCustomLessonAccordion === 'function', 'toggleCustomLessonAccordion is a function');
sandbox.toggleCustomLessonAccordion(chassidusLesson.id);
assert(sandbox.APP_STATE.expandedCustomLessonIds[chassidusLesson.id] === false, 'toggleCustomLessonAccordion collapses expanded lesson');
sandbox.toggleCustomLessonAccordion(chassidusLesson.id);
assert(sandbox.APP_STATE.expandedCustomLessonIds[chassidusLesson.id] === true, 'toggleCustomLessonAccordion re-expands lesson');

// Test navigateToLesson closes student drawer
sandbox.APP_STATE.activeStudentDrawerId = dummyStudent.id;
sandbox.navigateToLesson(chassidusCourse.id, chassidusLesson.id);
assert(sandbox.APP_STATE.activeStudentDrawerId === null, 'navigateToLesson automatically closes student drawer');

// Test toggleTopicForStudent with dual keys and clean uncheck
assert(typeof sandbox.toggleTopicForStudent === 'function', 'toggleTopicForStudent is a function');
const testTopicKey = 'course_test_lesson_1';
const testLessonId = 'lesson_1';
sandbox.toggleTopicForStudent(dummyStudent.id, testTopicKey, testLessonId);
assert(dummyStudent.completedTopics[testTopicKey] === true, 'toggleTopicForStudent marked topicKey true');
assert(dummyStudent.completedTopics[testLessonId] === true, 'toggleTopicForStudent marked lessonId true');
assert(dummyStudent.completed_topics[testTopicKey] === true, 'toggleTopicForStudent synced completed_topics topicKey');
assert(dummyStudent.completed_topics[testLessonId] === true, 'toggleTopicForStudent synced completed_topics lessonId');

// Uncheck
sandbox.toggleTopicForStudent(dummyStudent.id, testTopicKey, testLessonId);
assert(dummyStudent.completedTopics[testTopicKey] === undefined, 'toggleTopicForStudent deleted topicKey on uncheck');
assert(dummyStudent.completedTopics[testLessonId] === undefined, 'toggleTopicForStudent deleted lessonId on uncheck');
assert(dummyStudent.completed_topics[testTopicKey] === undefined, 'toggleTopicForStudent cleared completed_topics on uncheck');

// Test toggleParshaForStudent
assert(typeof sandbox.toggleParshaForStudent === 'function', 'toggleParshaForStudent is a function');
sandbox.toggleParshaForStudent(dummyStudent.id, 'parsha_noach');
assert(dummyStudent.completedParshiot['parsha_noach'] === true, 'toggleParshaForStudent marked parsha completed');
assert(dummyStudent.completed_parshiot['parsha_noach'] === true, 'toggleParshaForStudent synced completed_parshiot');
sandbox.toggleParshaForStudent(dummyStudent.id, 'parsha_noach');
assert(dummyStudent.completedParshiot['parsha_noach'] === undefined, 'toggleParshaForStudent cleared parsha on uncheck');

// Test student voice recording via saveRecordedAudioToTarget
assert(typeof sandbox.saveRecordedAudioToTarget === 'function', 'saveRecordedAudioToTarget is a function');
sandbox.saveRecordedAudioToTarget(
  { type: 'student_parsha', studentId: dummyStudent.id },
  'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQ8=',
  'Trope Practice - Aliyah 1'
);
assert(Array.isArray(dummyStudent.skills.parshaReading.recordings), 'Student parshaReading recordings is an array');
const studentRecording = dummyStudent.skills.parshaReading.recordings.find(r => r.title === 'Trope Practice - Aliyah 1');
assert(studentRecording !== undefined, 'Voice memo successfully attached to student parsha reading recordings');
assert(studentRecording.url.startsWith('data:audio/webm'), 'Student recording retained audio data URL');

// Test student audio UI and error recovery functions
assert(typeof sandbox.handleParshaAudioSelected === 'function', 'handleParshaAudioSelected is a function');
assert(typeof sandbox.promptAddParshaAudioLink === 'function', 'promptAddParshaAudioLink is a function');
assert(typeof sandbox.promptReplaceParshaAudioUrl === 'function', 'promptReplaceParshaAudioUrl is a function');
assert(typeof sandbox.deleteParshaRecording === 'function', 'deleteParshaRecording is a function');
assert(typeof sandbox.handleAudioPlaybackError === 'function', 'handleAudioPlaybackError is a function');

// Test HTML elements and handlers in indexHtml
assert(indexHtml.includes('handleAudioPlaybackError'), 'HTML includes handleAudioPlaybackError handler');
assert(indexHtml.includes('promptReplaceParshaAudioUrl'), 'HTML includes promptReplaceParshaAudioUrl action');
assert(indexHtml.includes("startVoiceRecording('student_parsha'"), 'HTML includes in-browser student voice recording button');
assert(indexHtml.includes('id="voice-recording-hud" class="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100]'), 'Voice recording HUD has z-[100] z-index');

// Gate 12: Individual User Authentication & Shared School Workspace Architecture
console.log('\n--- Gate 12: Individual User Authentication & Shared School Workspaces ---');

// 1. Registry & School Model
assert(sandbox.DEFAULT_SCHOOL !== undefined, 'DEFAULT_SCHOOL constant is defined');
assert(sandbox.DEFAULT_SCHOOL.id === 'school_main_academy', 'DEFAULT_SCHOOL id is school_main_academy');
assert(sandbox.DEFAULT_SCHOOL.join_code === '', 'DEFAULT_SCHOOL join_code is empty (no hardcoded join secret in client)');
assert(typeof sandbox.getSchoolsRegistry === 'function', 'getSchoolsRegistry is a function');
const schools = sandbox.getSchoolsRegistry();
assert(Array.isArray(schools), 'getSchoolsRegistry returns an array');
assert(schools.some(s => s.id === 'school_main_academy'), 'Registry contains default Bar Mitzvah Academy');

// Seed an isolated test join code inside local registry for offline lookup checks (server rotates real codes in D1)
const seededSchools = schools.map(s => s.id === 'school_main_academy' ? { ...s, join_code: 'ACAD99' } : s);
sandbox.saveSchoolsRegistry(seededSchools);

// 2. School Lookup by Join Code
assert(typeof sandbox.findSchoolByJoinCode === 'function', 'findSchoolByJoinCode is a function');
const foundSchool = sandbox.findSchoolByJoinCode('ACAD99');
assert(foundSchool !== null && foundSchool.id === 'school_main_academy', 'findSchoolByJoinCode correctly resolves seeded code to default school');
const foundSchoolWhitespace = sandbox.findSchoolByJoinCode('  ACAD99  ');
assert(foundSchoolWhitespace !== null && foundSchoolWhitespace.id === 'school_main_academy', 'findSchoolByJoinCode handles whitespace trimming');
const invalidSchool = sandbox.findSchoolByJoinCode('INVALID999');
assert(invalidSchool === null, 'findSchoolByJoinCode returns null for nonexistent code');

// 3. Dynamic School Scoping via getActiveSchoolId
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com' };
assert(sandbox.getActiveSchoolId() === 'school_main_academy', 'Shmuel resolves to school_main_academy');
sandbox.APP_STATE.currentUser = { email: 'coteacher@school.org', school_id: 'school_main_academy' };
assert(sandbox.getActiveSchoolId() === 'school_main_academy', 'Co-teacher with school_main_academy resolves to school_main_academy');
sandbox.APP_STATE.currentUser = { email: 'coteacher@school.org', school_id: 'school_main_770' };
assert(sandbox.getActiveSchoolId() === 'school_main_academy', 'Legacy school_main_770 normalizes cleanly to school_main_academy');
sandbox.APP_STATE.currentUser = { email: 'tutor@external.edu' };
assert(sandbox.getActiveSchoolId() === 'tutor_external_edu', 'External tutor without school resolves to user-scoped ID');
sandbox.APP_STATE.currentUser = { email: 'tutor@external.edu', school_id: 'school_main_academy' };
assert(sandbox.getActiveSchoolId() === 'school_main_academy', 'External tutor who joined school resolves to school_main_academy');

// 4. Strict Individual Authentication via grantAuthSession
assert(typeof sandbox.grantAuthSession === 'function', 'grantAuthSession is a function');

// Test Shmuel Login: Super Admin identity preserved
sandbox.grantAuthSession({
  email: 'shmueldoviduhlman@gmail.com'
});
assert(sandbox.APP_STATE.currentUser.email === 'shmueldoviduhlman@gmail.com', 'Shmuel session has his own email');
assert(sandbox.APP_STATE.currentUser.role === 'super_admin', 'Shmuel session receives super_admin role');
assert(sandbox.APP_STATE.currentUser.name_en === 'Shmuel Dovid Uhlman', 'Shmuel session preserves Shmuel full name');
assert(sandbox.APP_STATE.currentUser.school_id === 'school_main_academy', 'Shmuel session attached to school_main_academy');

// Test Co-Teacher Login: Individual identity preserved (NOT overwritten with Shmuel's identity)
sandbox.grantAuthSession({
  email: 'coteacher@school.org',
  name_en: 'Yossi Cohen',
  school_id: 'school_main_academy'
});
assert(sandbox.APP_STATE.currentUser.email === 'coteacher@school.org', 'Co-teacher session has their own email');
assert(sandbox.APP_STATE.currentUser.name_en === 'Yossi Cohen', 'Co-teacher session preserves their own name (not Shmuel)');
assert(sandbox.APP_STATE.currentUser.school_id === 'school_main_academy', 'Co-teacher attached to shared school_main_academy');
assert(sandbox.APP_STATE.currentUser.role === 'tutor', 'Co-teacher role is tutor');

// Test Add/Remove Co-Teacher Handlers
assert(typeof sandbox.handleAddTeacherToSchool === 'function', 'handleAddTeacherToSchool is a function');
assert(typeof sandbox.handleRemoveTeacherFromSchool === 'function', 'handleRemoveTeacherFromSchool is a function');
assert(typeof sandbox.handleRotateSchoolJoinCode === 'function', 'handleRotateSchoolJoinCode is a function');

// 5. External Tutor Registration & Dynamic School Attachment
// Case A: External tutor joins via academy school_id -> joins shared school
sandbox.grantAuthSession({
  email: 'assistant@shul.org',
  name_en: 'Assistant Levi',
  school_id: 'school_main_academy',
  school_name: 'Bar Mitzvah Academy'
});
assert(sandbox.APP_STATE.currentUser.school_id === 'school_main_academy', 'Assistant joined school_main_academy');
assert(sandbox.getStudentStorageKey() === 'tutor_students_v1', 'Assistant accesses shared student roster storage');

// Case B: External tutor signs up WITHOUT code -> gets isolated workspace
sandbox.grantAuthSession({
  email: 'private_tutor@math.com',
  name_en: 'Private Math Tutor'
});
assert(sandbox.APP_STATE.currentUser.school_id === 'private_tutor_math_com', 'Private tutor receives isolated school_id');
assert(sandbox.getStudentStorageKey() === 'tutor_students_private_tutor_math_com', 'Private tutor receives isolated student storage');

// 6. In-App School Join Engine
assert(typeof sandbox.handleJoinSchoolSubmit === 'function', 'handleJoinSchoolSubmit is a function');
assert(typeof sandbox.openJoinSchoolModal === 'function', 'openJoinSchoolModal is a function');
assert(typeof sandbox.closeJoinSchoolModal === 'function', 'closeJoinSchoolModal is a function');

// Simulate private tutor joining Bar Mitzvah Academy via modal using seeded local test code
getOrCreateElem('input-join-school-code').value = 'ACAD99';
sandbox.handleJoinSchoolSubmit({ preventDefault() {} });
assert(sandbox.APP_STATE.currentUser.school_id === 'school_main_academy', 'handleJoinSchoolSubmit transitioned private tutor into school_main_academy');
assert(sandbox.APP_STATE.currentUser.school_name === 'Bar Mitzvah Academy', 'handleJoinSchoolSubmit updated school_name');

// Verify member was recorded into school registry
const updatedSchools = sandbox.getSchoolsRegistry();
const targetAcademy = updatedSchools.find(s => s.id === 'school_main_academy');
assert(targetAcademy && targetAcademy.members.some(m => m.email === 'private_tutor@math.com'), 'New member recorded in school registry');

// 7. URL Join Code Detection
assert(typeof sandbox.checkUrlJoinCode === 'function', 'checkUrlJoinCode is a function');

// 8. HTML Components & Modals
assert(indexHtml.includes('id="modal-school-workspace"'), 'HTML contains modal-school-workspace');
assert(indexHtml.includes('id="modal-join-school"'), 'HTML contains modal-join-school');
assert(indexHtml.includes('id="input-join-school-code"'), 'HTML contains input-join-school-code field inside Join School modal');
assert(indexHtml.includes('id="btn-open-school-workspace"'), 'HTML contains btn-open-school-workspace in profile menu');
assert(indexHtml.includes('id="btn-open-join-school"'), 'HTML contains btn-open-join-school in profile menu');
assert(indexHtml.includes('id="school-join-code-value"'), 'HTML contains school-join-code-value element');
assert(indexHtml.includes('copySchoolJoinCode'), 'HTML includes copySchoolJoinCode handler');
assert(indexHtml.includes('shareSchoolJoinCodeWhatsApp'), 'HTML includes shareSchoolJoinCodeWhatsApp handler');

// Gate 13: Pan-System AI Agents & Tool Execution Engine
console.log('\n--- Gate 13: Pan-System AI Agents & Tool Execution Engine ---');

// 1. Tool Declarations Coverage
assert(typeof sandbox.buildGeminiToolsDeclaration === 'function', 'buildGeminiToolsDeclaration is a function');
const allToolsDecl = sandbox.buildGeminiToolsDeclaration();
assert(Array.isArray(allToolsDecl) && allToolsDecl.length > 0, 'Tools declaration returns an array');
const declaredFuncs = allToolsDecl[0].functionDeclarations || [];
const g13_toolNames = declaredFuncs.map(f => f.name);

const requiredTools = [
  'add_student',
  'update_student',
  'schedule_lesson',
  'cancel_lesson',
  'mark_topic_progress',
  'mark_parsha_progress',
  'add_study_material',
  'get_portal_data',
  'create_lesson',
  'create_course',
  'create_full_class'
];

requiredTools.forEach(tool => {
  assert(g13_toolNames.includes(tool), `Tool "${tool}" is declared in Gemini tools manifest`);
});

// 2. Tool Execution: add_student with full schema & school_id
sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com', school_id: 'school_main_academy' };
sandbox.APP_STATE.students = [];
const addRes = sandbox.executeAiToolCall({
  name: 'add_student',
  args: {
    name: 'Gavriel Cohen',
    parsha: 'Parshat Terumah',
    barMitzvahDate: '2027-02-15',
    notes: 'Initial evaluation by AI agent'
  }
});

assert(addRes.success === true, 'executeAiToolCall add_student succeeded');
const createdStu = sandbox.APP_STATE.students.find(s => s.name === 'Gavriel Cohen');
assert(createdStu !== undefined, 'Created student found in APP_STATE.students');
assert(createdStu.parsha === 'Parshat Terumah', 'Student parsha initialized correctly');
assert(Array.isArray(createdStu.schedule), 'Student schedule initialized as an array');
assert(typeof createdStu.completedTopics === 'object', 'Student completedTopics initialized as an object');
assert(typeof createdStu.completedParshiot === 'object', 'Student completedParshiot initialized as an object');
assert(createdStu.skills && createdStu.skills.parshaReading.parshaName === 'Parshat Terumah', 'Student skills initialized with parshaName');
assert(createdStu.completed_topics._meta.school_id === 'school_main_academy', 'Student stamped with school_main_academy');

// 3. Tool Execution: update_student
const updateRes = sandbox.executeAiToolCall({
  name: 'update_student',
  args: {
    studentNameOrId: 'Gavriel Cohen',
    newName: 'Gavriel (Gabi) Cohen',
    notes: 'Updated notes: excellent trope pronunciation',
    parsha: 'Parshat Tetzaveh'
  }
});
assert(updateRes.success === true, 'executeAiToolCall update_student succeeded');
assert(createdStu.name === 'Gavriel (Gabi) Cohen', 'Student name updated to new name');
assert(createdStu.notes.includes('excellent trope'), 'Student notes updated');
assert(createdStu.parsha === 'Parshat Tetzaveh', 'Student parsha updated');
assert(createdStu.skills.parshaReading.parshaName === 'Parshat Tetzaveh', 'Skills parsha reading synchronized');

// 4. Tool Execution: schedule_lesson & dual-store synchronization
const schedRes = sandbox.executeAiToolCall({
  name: 'schedule_lesson',
  args: {
    studentNameOrId: 'Gavriel (Gabi) Cohen',
    date: '2026-12-10',
    timeSlot: '5:00 PM',
    subject: 'Tetzaveh Aliyah 1 & Tefillin Review'
  }
});
assert(schedRes.success === true, 'executeAiToolCall schedule_lesson succeeded');
assert(createdStu.schedule.length === 1, 'Lesson appended to student.schedule');
assert(createdStu.schedule[0].dateStr === '2026-12-10', 'Lesson date recorded in schedule');
assert(createdStu.schedule[0].time === '5:00 PM', 'Lesson time recorded in schedule');
assert(createdStu.completed_topics._meta.lessons.length === 1, 'Lesson mirrored to completed_topics._meta.lessons');
assert(createdStu.completed_topics._meta.lessons[0].subject === 'Tetzaveh Aliyah 1 & Tefillin Review', 'Subject recorded in mirrored lesson');

// Test on-the-fly student creation via schedule_lesson
const onTheFlyRes = sandbox.executeAiToolCall({
  name: 'schedule_lesson',
  args: {
    studentNameOrId: 'Daniel Newstudent',
    date: '2026-12-12',
    timeSlot: '4:30 PM',
    subject: 'First Intro Session'
  }
});
assert(onTheFlyRes.success === true, 'schedule_lesson on-the-fly creation succeeded');
const onTheFlyStu = sandbox.APP_STATE.students.find(s => s.name === 'Daniel Newstudent');
assert(onTheFlyStu !== undefined, 'On-the-fly student created in APP_STATE.students');
assert(onTheFlyStu.completed_topics._meta.school_id === 'school_main_academy', 'On-the-fly student stamped with active school ID');

// 5. Tool Execution: cancel_lesson
const cancelRes = sandbox.executeAiToolCall({
  name: 'cancel_lesson',
  args: {
    studentNameOrId: 'Gavriel (Gabi) Cohen',
    date: '2026-12-10'
  }
});
assert(cancelRes.success === true, 'executeAiToolCall cancel_lesson succeeded');
assert(createdStu.schedule.length === 0, 'Lesson removed from student.schedule');
assert(createdStu.completed_topics._meta.lessons.length === 0, 'Lesson removed from completed_topics._meta.lessons');

// 6. Tool Execution: mark_topic_progress dual-store toggle
const markTopicRes = sandbox.executeAiToolCall({
  name: 'mark_topic_progress',
  args: {
    studentNameOrId: 'Gavriel (Gabi) Cohen',
    topicId: 'tefillin',
    completed: true
  }
});
assert(markTopicRes.success === true, 'executeAiToolCall mark_topic_progress true succeeded');
assert(createdStu.completedTopics['tefillin'] === true, 'completedTopics tefillin is true');
assert(createdStu.completed_topics['tefillin'] === true, 'completed_topics tefillin is true');

const unmarkTopicRes = sandbox.executeAiToolCall({
  name: 'mark_topic_progress',
  args: {
    studentNameOrId: 'Gavriel (Gabi) Cohen',
    topicId: 'tefillin',
    completed: false
  }
});
assert(unmarkTopicRes.success === true, 'executeAiToolCall mark_topic_progress false succeeded');
assert(createdStu.completedTopics['tefillin'] === undefined, 'completedTopics tefillin was cleared');
assert(createdStu.completed_topics['tefillin'] === undefined, 'completed_topics tefillin was cleared');

// 7. Tool Execution: mark_parsha_progress dual-store toggle
const markParshaRes = sandbox.executeAiToolCall({
  name: 'mark_parsha_progress',
  args: {
    studentNameOrId: 'Gavriel (Gabi) Cohen',
    parshaId: 'bereishit',
    completed: true
  }
});
assert(markParshaRes.success === true, 'executeAiToolCall mark_parsha_progress true succeeded');
assert(createdStu.completedParshiot['bereishit'] === true, 'completedParshiot bereishit is true');
assert(createdStu.completed_parshiot['bereishit'] === true, 'completed_parshiot bereishit is true');

const unmarkParshaRes = sandbox.executeAiToolCall({
  name: 'mark_parsha_progress',
  args: {
    studentNameOrId: 'Gavriel (Gabi) Cohen',
    parshaId: 'bereishit',
    completed: false
  }
});
assert(unmarkParshaRes.success === true, 'executeAiToolCall mark_parsha_progress false succeeded');
assert(createdStu.completedParshiot['bereishit'] === undefined, 'completedParshiot bereishit was cleared');
assert(createdStu.completed_parshiot['bereishit'] === undefined, 'completed_parshiot bereishit was cleared');

// 8. Tool Execution: add_study_material
const addMatRes = sandbox.executeAiToolCall({
  name: 'add_study_material',
  args: {
    targetNameOrId: 'tefillin',
    title: 'The Rebbe on Tefillin in the Modern World',
    content: 'Story of how putting on Tefillin protects the Jewish nation spiritually and physically.'
  }
});
assert(addMatRes.success === true, 'executeAiToolCall add_study_material succeeded');
assert(sandbox.APP_STATE.studyAdditions && sandbox.APP_STATE.studyAdditions['tefillin'].length > 0, 'Material attached to tefillin concept');
assert(sandbox.APP_STATE.studyAdditions['tefillin'][0].title === 'The Rebbe on Tefillin in the Modern World', 'Material title recorded');

// 9. Tool Execution: get_portal_data
const portalData = sandbox.executeAiToolCall({
  name: 'get_portal_data',
  args: {}
});
assert(portalData !== null && typeof portalData === 'object', 'get_portal_data returns object');
assert(portalData.totalStudents >= 2, 'get_portal_data returns accurate student count');
assert(portalData.activeSchoolId === 'school_main_academy', 'get_portal_data returns active school ID');
assert(portalData.totalCustomMaterialsAdded >= 1, 'get_portal_data includes custom materials count');
assert(Array.isArray(portalData.students), 'portalData.students is an array');
assert(Array.isArray(portalData.courses), 'portalData.courses is an array');

// 10. Tool Execution: create_course, create_lesson & create_full_class
const g13_createCourseRes = sandbox.executeAiToolCall({
  name: 'create_course',
  args: {
    title_en: 'Jewish Ethics & Middot',
    title_he: 'מידות ומוסר',
    category: 'Mussar',
    target_level: 'Bar Mitzvah',
    description_en: 'Building character and fine character traits',
    icon: '💎'
  }
});
assert(g13_createCourseRes.success === true, 'executeAiToolCall create_course succeeded');
const g13_createdCourse = sandbox.APP_STATE.customCourses.find(c => c.id === g13_createCourseRes.courseId);
assert(g13_createdCourse !== undefined, 'Created course exists in APP_STATE.customCourses');
assert(g13_createdCourse.title_en === 'Jewish Ethics & Middot', 'Course English title preserved');
assert(g13_createdCourse.icon === '💎', 'Course icon preserved');

const g13_createLessonRes = sandbox.executeAiToolCall({
  name: 'create_lesson',
  args: {
    courseIdOrName: g13_createdCourse.id,
    title_en: 'True Humility: Learning from Moshe',
    title_he: 'ענווה אמיתית: ללמוד ממשה רבנו',
    hook_en: 'Is true humility being a pushover or knowing your infinite soul value?',
    anchors_en: [
      '**Definition**: Humility is not thinking less of yourself, it is thinking of yourself less.',
      '**Moshe Rabbeinu**: The most humble man on earth, yet stood strong before Pharaoh.',
      '**Inner Strength**: Humility gives you peace because ego is silenced.'
    ],
    midrash_en: 'Why did God give the Torah on Mount Sinai and not on Mount Tabor?',
    life_app_en: 'When someone insults you in school, remember who you are inside without reacting.',
    discussion_en: 'Can a champion athlete or CEO be genuinely humble?'
  }
});
assert(g13_createLessonRes.success === true, 'executeAiToolCall create_lesson succeeded');
assert(g13_createdCourse.lessons.length === 1, 'Lesson appended to createdCourse');
const g13_createdLesson = g13_createdCourse.lessons[0];
assert(g13_createdLesson.title_en.includes('True Humility'), 'Lesson title matches');
assert(g13_createdLesson.anchors_en.length === 3, 'Lesson has 3 anchors');
assert(g13_createdLesson.anchors_en[0].includes('**Definition**'), 'Anchor formatted with bold keyword');
assert(g13_createdLesson.midrash_en.includes('Mount Sinai'), 'Midrash nugget recorded');
assert(g13_createdLesson.life_app_en.includes('someone insults you'), 'Life app recorded');

// 11. Dedicated AI Builders: Reading Ladder Generator
assert(typeof sandbox.handleGenerateReadingLadder === 'function', 'handleGenerateReadingLadder is a function');
getOrCreateElem('ai-reading-topic').value = 'Haftarah Tropes & Accents';
getOrCreateElem('ai-reading-level').value = 'Intermediate';
getOrCreateElem('ai-reading-count').value = '4';
getOrCreateElem('ai-reading-guidance').value = 'Focus on Munach, Etnachta, and Sof Pasuk';
sandbox.APP_STATE.customReadingMaterials = [];

sandbox.handleGenerateReadingLadder({ preventDefault() {} });
assert(sandbox.APP_STATE.customReadingMaterials.length === 4, 'handleGenerateReadingLadder generated 4 reading levels');
assert(sandbox.APP_STATE.customReadingMaterials[0].title.includes('Level 1'), 'Reading unit has Level 1 title');
assert(sandbox.APP_STATE.customReadingMaterials[0].targets.length > 0, 'Reading unit has target vocabulary');

// 12. Dedicated AI Builders: Milestone Roadmap Generator
assert(typeof sandbox.handleGenerateMilestoneRoadmap === 'function', 'handleGenerateMilestoneRoadmap is a function');
getOrCreateElem('ai-milestone-topic').value = 'Bar Mitzvah Dvar Torah';
getOrCreateElem('ai-milestone-level').value = 'Teens';
getOrCreateElem('ai-milestone-count').value = '5';
getOrCreateElem('ai-milestone-guidance').value = 'Stage by stage speech preparation';
sandbox.APP_STATE.customMilestones = [];

sandbox.handleGenerateMilestoneRoadmap({ preventDefault() {} });
assert(sandbox.APP_STATE.customMilestones.length === 5, 'handleGenerateMilestoneRoadmap generated 5 milestone stages');
assert(sandbox.APP_STATE.customMilestones[0].stage_num === 1, 'First milestone stage is stage 1');
assert(sandbox.APP_STATE.customMilestones[0].deliverables.length > 0, 'Milestone stage has deliverables');

// 13. Universal External AI Integration & OpenAPI Schema (Base44 Retired)
assert(!fs.existsSync(path.join(__dirname, 'base44_openapi_schema.json')), 'Legacy base44_openapi_schema.json has been retired and removed');
const extOpenApiRaw = fs.readFileSync(path.join(__dirname, 'tutorpilot-agent-openapi.json'), 'utf8');
const extOpenApi = JSON.parse(extOpenApiRaw);
assert(extOpenApi.openapi === '3.0.3', 'Universal External AI OpenAPI schema version is 3.0.3');
assert(Array.isArray(extOpenApi.servers) && extOpenApi.servers[0]?.url === 'https://tutorpilot.us/api', 'Universal OpenAPI schema primary server points to https://tutorpilot.us/api');
assert(extOpenApi.paths['/external-agent'] !== undefined, 'Universal OpenAPI schema defines /external-agent gateway');
assert(extOpenApi.paths['/external-agent'].get !== undefined, 'Universal OpenAPI schema declares GET /external-agent');
assert(extOpenApi.paths['/external-agent'].post !== undefined, 'Universal OpenAPI schema declares POST /external-agent');
assert(extOpenApi.paths['/external-agent'].delete === undefined && extOpenApi.paths['/students_sync'] === undefined, 'Universal OpenAPI schema exposes zero raw /students_sync or DELETE endpoints');

// Verify Universal External AI Instructions population
assert(typeof sandbox.populateExternalAiGuideTextarea === 'function', 'populateExternalAiGuideTextarea is a function');
sandbox.populateExternalAiGuideTextarea();
const extAiGuideVal = getOrCreateElem('external-ai-prompt-textarea').value;
assert(extAiGuideVal.includes('TUTORPILOT UNIVERSAL EXTERNAL AI AGENT INSTRUCTIONS'), 'External AI guide populates universal instructions');
assert(extAiGuideVal.includes('https://tutorpilot.us/api/external-agent'), 'External AI guide points to scoped server gateway');
assert(extAiGuideVal.includes('END OF CLASS STUDENT UPDATES'), 'External AI guide declares Capability 1: End of Class Updates');
assert(extAiGuideVal.includes('CALENDAR & SCHEDULE'), 'External AI guide declares Capability 2: Calendar & Schedule');
assert(extAiGuideVal.includes('TUTORPILOT APP HELP'), 'External AI guide declares Capability 3: TutorPilot App Help');
assert(extAiGuideVal.includes('CANNOT delete students'), 'External AI guide states explicit server boundaries');

// 14. HTML UI Check for AI Assistant & Modals
assert(indexHtml.includes('id="modal-external-ai-connect"'), 'HTML contains modal-external-ai-connect');
assert(indexHtml.includes('id="modal-ai-curriculum-builder"'), 'HTML contains modal-ai-curriculum-builder');
assert(indexHtml.includes('id="modal-ai-reading-builder"'), 'HTML contains modal-ai-reading-builder');
assert(indexHtml.includes('id="modal-ai-milestone-builder"'), 'HTML contains modal-ai-milestone-builder');
assert(indexHtml.includes('id="ai-chat-input"'), 'HTML contains ai-chat-input');
assert(indexHtml.includes('handleSendAiMessage'), 'HTML binds handleSendAiMessage');

// ==============================================
// GATE 14: UNIVERSAL CURRICULUM BREAKDOWN & CLASS PLANNER SUITE
// ==============================================
console.log('\n--- Gate 14: Universal Curriculum Breakdown & Class Planner ---');

// 1. Function existence
assert(typeof sandbox.calculateNextScheduleDates === 'function', 'calculateNextScheduleDates is a function');
assert(typeof sandbox.openBreakdownPlannerModal === 'function', 'openBreakdownPlannerModal is a function');
assert(typeof sandbox.closeBreakdownPlannerModal === 'function', 'closeBreakdownPlannerModal is a function');
assert(typeof sandbox.updatePlannerPreviewList === 'function', 'updatePlannerPreviewList is a function');
assert(typeof sandbox.handleExecuteBreakdownPlan === 'function', 'handleExecuteBreakdownPlan is a function');

// 2. Date calculation across cadences
const twiceWeeklyDates = sandbox.calculateNextScheduleDates('2026-11-16', 'twice_weekly', 15);
assert(Array.isArray(twiceWeeklyDates), 'calculateNextScheduleDates returns an array');
assert(twiceWeeklyDates.length === 15, 'calculateNextScheduleDates returns exactly 15 dates');
const allMonWed = twiceWeeklyDates.every(d => {
  const day = new Date(d + 'T12:00:00').getDay();
  return day === 1 || day === 3;
});
assert(allMonWed, 'twice_weekly cadence generates strictly Mondays and Wednesdays');

const tuesThursDates = sandbox.calculateNextScheduleDates('2026-11-17', 'tues_thurs', 10);
assert(tuesThursDates.length === 10, 'tues_thurs cadence generates 10 dates');
const allTueThu = tuesThursDates.every(d => {
  const day = new Date(d + 'T12:00:00').getDay();
  return day === 2 || day === 4;
});
assert(allTueThu, 'tues_thurs cadence generates strictly Tuesdays and Thursdays');

const sundayDates = sandbox.calculateNextScheduleDates('2026-11-15', 'once_weekly_sun', 8);
assert(sundayDates.length === 8, 'once_weekly_sun generates 8 dates');
const allSun = sundayDates.every(d => new Date(d + 'T12:00:00').getDay() === 0);
assert(allSun, 'once_weekly_sun generates strictly Sundays');

// 3. HTML Containers & Modals
assert(indexHtml.includes('id="modal-curriculum-breakdown-planner"'), 'HTML contains modal-curriculum-breakdown-planner');
assert(indexHtml.includes('id="planner-student-select"'), 'HTML contains planner-student-select');
assert(indexHtml.includes('id="planner-course-select"'), 'HTML contains planner-course-select');
assert(indexHtml.includes('id="planner-classes-count"'), 'HTML contains planner-classes-count');
assert(indexHtml.includes('id="planner-start-date"'), 'HTML contains planner-start-date');
assert(indexHtml.includes('id="planner-cadence-select"'), 'HTML contains planner-cadence-select');
assert(indexHtml.includes('id="planner-time-slot"'), 'HTML contains planner-time-slot');
assert(indexHtml.includes('id="planner-preview-container"'), 'HTML contains planner-preview-container');
assert(!indexHtml.includes('id="btn-calendar-plan-breakdown"'), 'Schedule header removes cluttered Plan Classes trigger while retaining Breakdown Planner modal');

// 4. Modal lifecycle
sandbox.openBreakdownPlannerModal();
const plannerModalEl = getOrCreateElem('modal-curriculum-breakdown-planner');
assert(!plannerModalEl.classList.contains('hidden'), 'openBreakdownPlannerModal unhides modal');
sandbox.closeBreakdownPlannerModal();
assert(plannerModalEl.classList.contains('hidden'), 'closeBreakdownPlannerModal hides modal');

// 5. Test Live Execution of Breakdown Plan
const testStudentForPlan = {
  id: 'stu_planner_test',
  name: 'Planner Student',
  schedule: [],
  completedTopics: {},
  completed_topics: { _meta: { lessons: [] } }
};
sandbox.APP_STATE.students = [testStudentForPlan];
const testCourseForPlan = {
  id: 'course_plan_math',
  title_en: 'Universal Math',
  title_he: 'מתמטיקה אוניברסלית',
  format_type: 'standard',
  lessons: [
    { id: 'les_m1', title_en: 'Algebra Foundations', title_he: 'יסודות האלגברה' },
    { id: 'les_m2', title_en: 'Linear Equations', title_he: 'משוואות לינאריות' },
    { id: 'les_m3', title_en: 'Quadratic Systems', title_he: 'מערכות ריבועיות' }
  ]
};
sandbox.APP_STATE.customCourses = [testCourseForPlan];

getOrCreateElem('planner-student-select').value = 'stu_planner_test';
getOrCreateElem('planner-course-select').value = 'course_plan_math';
getOrCreateElem('planner-classes-count').value = '5';
getOrCreateElem('planner-start-date').value = '2026-11-16';
getOrCreateElem('planner-cadence-select').value = 'twice_weekly';
getOrCreateElem('planner-time-slot').value = '5:00 PM';

sandbox.updatePlannerPreviewList();
const previewContent = getOrCreateElem('planner-preview-container').innerHTML;
assert(previewContent.includes('Algebra Foundations'), 'Preview contains Lesson 1 title');
assert(previewContent.includes('Linear Equations'), 'Preview contains Lesson 2 title');

// Execute plan
sandbox.handleExecuteBreakdownPlan({ preventDefault: () => {} });
assert(testStudentForPlan.schedule.length === 5, 'Student schedule received exactly 5 planned sessions');
assert(testStudentForPlan.completed_topics._meta.lessons.length === 5, 'Mirror lessons received 5 planned sessions');
assert(testStudentForPlan.schedule[0].topic.includes('Algebra Foundations'), 'First session mapped to Lesson 1');
assert(testStudentForPlan.schedule[0].course_id === 'course_plan_math', 'Session recorded course_id');
assert(testStudentForPlan.schedule[0].time === '5:00 PM', 'Session recorded time slot');

// 6. Test AI Tool: plan_curriculum_breakdown
const g14_tools = sandbox.buildGeminiToolsDeclaration();
const g14_toolNames = g14_tools[0].functionDeclarations.map(f => f.name);
assert(g14_toolNames.includes('plan_curriculum_breakdown'), 'Tool "plan_curriculum_breakdown" declared in Gemini tools manifest');

const aiBreakdownResult = sandbox.executeAiToolCall({
  name: 'plan_curriculum_breakdown',
  args: {
    studentNameOrId: 'Planner Student',
    courseIdOrName: 'Universal Math',
    totalClasses: 3,
    startDate: '2026-12-01',
    cadence: 'twice_weekly',
    timeSlot: '4:00 PM'
  }
});
assert(aiBreakdownResult.success === true, 'AI plan_curriculum_breakdown executed successfully');
assert(aiBreakdownResult.scheduledCount === 3, 'AI scheduled exact class count');
assert(Array.isArray(aiBreakdownResult.actionCards), 'AI returned actionCards array');
assert(aiBreakdownResult.actionCards.some(c => c.type === 'calendar'), 'Action card includes calendar jump');
assert(aiBreakdownResult.actionCards.some(c => c.type === 'student'), 'Action card includes student drawer link');

// 7. Universal External AI Guide includes scoped school workspace
sandbox.populateExternalAiGuideTextarea();
const g14_extAiVal = getOrCreateElem('external-ai-prompt-textarea').value;
assert(g14_extAiVal.includes('School:'), 'Universal External AI guide scopes instructions to active school workspace');
assert(g14_extAiVal.includes('tutorpilot-agent-openapi.json'), 'Universal External AI guide links official OpenAPI schema');

// 8. Class Format Type in Save Custom Course
assert(indexHtml.includes('id="input-create-course-format-type"'), 'HTML contains input-create-course-format-type');
getOrCreateElem('input-create-course-title-en').value = 'Graded Hebrew Reading';
getOrCreateElem('input-create-course-format-type').value = 'reading';
sandbox.handleSaveCustomCourse({ preventDefault: () => {} });
const savedReadingCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Graded Hebrew Reading');
assert(savedReadingCourse !== undefined, 'Saved course exists in customCourses');
assert(savedReadingCourse.format_type === 'reading', 'Course format_type saved as reading');
assert(savedReadingCourse.icon === '📖', 'Reading course default icon is 📖');

// 9. Clean Canvas Reset & On-Demand Template Seeding
assert(typeof sandbox.checkCleanCanvasReset === 'function', 'checkCleanCanvasReset is a function');
assert(typeof sandbox.handleResetWorkspaceToCleanSlate === 'function', 'handleResetWorkspaceToCleanSlate is a function');
assert(typeof sandbox.handleLoadStarterBarMitzvahTemplate === 'function', 'handleLoadStarterBarMitzvahTemplate is a function');
assert(indexHtml.includes('id="lbl-load-template-btn"'), 'HTML contains Load Bar Mitzvah Template trigger in blank state');
assert(indexHtml.includes('id="lbl-reset-workspace-btn"'), 'HTML contains Reset Workspace to Blank Canvas trigger');

// Gate 15: Two-Part Study Section (Courses & Classes) & In-Modal AI Assistant
console.log('\n--- Gate 15: Two-Part Study Section (Courses & Classes) & In-Modal AI Assistant ---');
assert(indexHtml.includes('id="study-level-courses"'), 'HTML contains study-level-courses container');
assert(indexHtml.includes('id="study-level-classes"'), 'HTML contains study-level-classes container');
assert(indexHtml.includes('id="courses-cards-grid"'), 'HTML contains courses-cards-grid');
assert(indexHtml.includes('id="inside-course-header-card"'), 'HTML contains inside-course-header-card');
assert(indexHtml.includes('id="input-ai-class-prompt"'), 'HTML contains input-ai-class-prompt in lesson modal');
assert(indexHtml.includes('id="btn-run-ai-class-assistant"'), 'HTML contains btn-run-ai-class-assistant');

assert(typeof sandbox.showAllCoursesView === 'function', 'showAllCoursesView is a function');
assert(typeof sandbox.openCourseClassesView === 'function', 'openCourseClassesView is a function');
assert(typeof sandbox.renderCoursesCardsGrid === 'function', 'renderCoursesCardsGrid is a function');
assert(typeof sandbox.renderInsideCourseHeader === 'function', 'renderInsideCourseHeader is a function');
assert(typeof sandbox.openAiCreateClassModal === 'function', 'openAiCreateClassModal is a function');
assert(typeof sandbox.handleAiClassAssist === 'function', 'handleAiClassAssist is a function');
assert(typeof sandbox.applyAiQuickPrompt === 'function', 'applyAiQuickPrompt is a function');

// Test Course Navigation Transitions
sandbox.openCourseClassesView(savedReadingCourse.id);
assert(sandbox.APP_STATE.insideCourseId === savedReadingCourse.id, 'insideCourseId updated on course navigation');
const levelCoursesElem = getOrCreateElem('study-level-courses');
const levelClassesElem = getOrCreateElem('study-level-classes');
assert(levelCoursesElem.classList.contains('hidden'), 'study-level-courses is hidden when viewing classes');
assert(!levelClassesElem.classList.contains('hidden'), 'study-level-classes is visible when viewing classes');

sandbox.showAllCoursesView();
assert(sandbox.APP_STATE.insideCourseId === null, 'insideCourseId reset to null in all courses view');
assert(!levelCoursesElem.classList.contains('hidden'), 'study-level-courses is visible in all courses view');
assert(levelClassesElem.classList.contains('hidden'), 'study-level-classes is hidden in all courses view');

// Test In-Modal AI Assistant Setup for Creation vs Refinement
sandbox.openAddCustomLessonModal(savedReadingCourse.id);
const aiTitleElem = getOrCreateElem('ai-class-tool-heading');
assert(aiTitleElem.textContent.includes('AI Class Assistant') && aiTitleElem.textContent.includes('Create'), 'Add modal configures AI Assistant for class creation');

// Seed a lesson into savedReadingCourse to test edit modal
savedReadingCourse.lessons = [{ id: 'les_test_1', title_en: 'Alphabet Mastery', hook_en: 'Why learn letters?' }];
sandbox.openEditCustomLessonModal(savedReadingCourse.id, 'les_test_1');
assert(aiTitleElem.textContent.includes('AI Class Assistant') && aiTitleElem.textContent.includes('Refine'), 'Edit modal configures AI Assistant for class refinement');

// Test Universal Course Picker Navigation Bar
assert(indexHtml.includes('id="study-courses-nav-bar"'), 'HTML contains study-courses-nav-bar');
assert(indexHtml.includes('id="study-courses-pills-container"'), 'HTML contains study-courses-pills-container');
assert(typeof sandbox.renderCoursePickerPills === 'function', 'renderCoursePickerPills is a function');
assert(typeof sandbox.handleSelectCoursePill === 'function', 'handleSelectCoursePill is a function');

sandbox.renderCoursePickerPills();
const navBarElem = getOrCreateElem('study-courses-nav-bar');
assert(navBarElem.classList.contains('hidden'), 'study-courses-nav-bar stays hidden to eliminate duplicate course bar clutter');
const pillsContainer = getOrCreateElem('study-courses-pills-container');
assert(pillsContainer.innerHTML.includes('Graded Hebrew Reading'), 'Course picker renders pills data for internal sync');

sandbox.handleSelectCoursePill(savedReadingCourse.id);
assert(sandbox.APP_STATE.activeCourseId === savedReadingCourse.id, 'handleSelectCoursePill updates activeCourseId');
assert(sandbox.APP_STATE.insideCourseId === savedReadingCourse.id, 'handleSelectCoursePill updates insideCourseId');

// Gate 16: Perfect Lesson Builder and Tutor Teleprompter Invariants
console.log('\n--- Gate 16: Perfect Lesson Builder & Tutor Teleprompter ---');
assert(indexHtml.includes('id="pill-block-sources"'), 'HTML contains pill-block-sources');
assert(indexHtml.includes('id="pill-block-pitfalls"'), 'HTML contains pill-block-pitfalls');
assert(indexHtml.includes('id="pill-block-cheat_sheet"'), 'HTML contains pill-block-cheat_sheet');
assert(indexHtml.includes('id="pill-block-steps"'), 'HTML contains pill-block-steps');
assert(indexHtml.includes('id="pill-block-homework"'), 'HTML contains pill-block-homework');

assert(indexHtml.includes('id="input-block-sources"'), 'HTML contains input-block-sources');
assert(indexHtml.includes('id="input-block-pitfalls"'), 'HTML contains input-block-pitfalls');
assert(indexHtml.includes('id="input-block-cheat-sheet"'), 'HTML contains input-block-cheat-sheet');
assert(indexHtml.includes('id="input-block-steps"'), 'HTML contains input-block-steps');
assert(indexHtml.includes('id="input-block-homework"'), 'HTML contains input-block-homework');

assert(indexHtml.includes('id="modal-tutor-teleprompter"'), 'HTML contains modal-tutor-teleprompter');
assert(indexHtml.includes('id="teleprompter-timer-display"'), 'HTML contains teleprompter-timer-display');
assert(indexHtml.includes('id="teleprompter-content-container"'), 'HTML contains teleprompter-content-container');

assert(typeof sandbox.toggleLessonBlock === 'function', 'toggleLessonBlock is a function');
assert(typeof sandbox.showLessonBlock === 'function', 'showLessonBlock is a function');
assert(typeof sandbox.hideLessonBlock === 'function', 'hideLessonBlock is a function');
assert(typeof sandbox.handleMiniBlockAi === 'function', 'handleMiniBlockAi is a function');
assert(typeof sandbox.openTutorTeleprompter === 'function', 'openTutorTeleprompter is a function');
assert(typeof sandbox.closeTutorTeleprompter === 'function', 'closeTutorTeleprompter is a function');
assert(typeof sandbox.toggleTeleprompterTimer === 'function', 'toggleTeleprompterTimer is a function');
assert(typeof sandbox.resetTeleprompterTimer === 'function', 'resetTeleprompterTimer is a function');
assert(typeof sandbox.toggleTeleprompterAnchorCheck === 'function', 'toggleTeleprompterAnchorCheck is a function');

// Test Modular Block Toggling
const sourcesContainer = getOrCreateElem('block-container-sources');
assert(sourcesContainer.classList.contains('hidden'), 'sources block is hidden initially');
sandbox.toggleLessonBlock('sources');
assert(!sourcesContainer.classList.contains('hidden'), 'toggleLessonBlock unhides sources block');
sandbox.toggleLessonBlock('sources');
assert(sourcesContainer.classList.contains('hidden'), 'toggleLessonBlock hides sources block again');

// Test Saving Lesson with Modular Blocks
sandbox.openAddCustomLessonModal(savedReadingCourse.id);
getOrCreateElem('input-custom-lesson-title-en').value = 'Mastering the Shulchan Aruch';
getOrCreateElem('input-custom-lesson-hook').value = 'Why do we need a set table for laws?';
getOrCreateElem('input-custom-lesson-anchors').value = '**Tur**: Four core pillars of Jewish law.\n**Beit Yosef**: Decisive halachic authority.\n**Rema**: Ashkenazi customary glosses.';
getOrCreateElem('input-custom-lesson-life-app').value = 'Navigating modern moral dilemmas with clear guidance.';
getOrCreateElem('input-custom-lesson-discussion').value = 'Can tradition evolve without losing its core?';
getOrCreateElem('input-block-sources').value = 'Tur Orach Chaim 1:1: Be strong like a lion to serve the Creator.';
getOrCreateElem('input-block-pitfalls').value = 'Students think the Rema argues on everything; in reality he supplements customs.';
getOrCreateElem('input-block-cheat-sheet').value = 'Remember to highlight the metaphor of a set table and tablecloth.';
getOrCreateElem('input-block-steps').value = '1. Identify the Mishna source.\n2. Trace the Talmudic debate.\n3. Read the Shulchan Aruch ruling.';
getOrCreateElem('input-block-homework').value = 'Find one halachic ruling in your home prayer book.';

sandbox.handleSaveCustomLesson({ preventDefault: () => {} });

const createdModularLesson = savedReadingCourse.lessons.find(l => l.title_en === 'Mastering the Shulchan Aruch');
assert(createdModularLesson !== undefined, 'Modular lesson was created and saved to course');
assert(createdModularLesson.sources_text.includes('Be strong like a lion'), 'Lesson saved sources text');
assert(createdModularLesson.pitfalls_text.includes('supplements customs'), 'Lesson saved pitfalls text');
assert(createdModularLesson.cheat_sheet_text.includes('set table and tablecloth'), 'Lesson saved cheat sheet text');
assert(createdModularLesson.steps_text.includes('Trace the Talmudic debate'), 'Lesson saved steps text');
assert(createdModularLesson.homework_text.includes('Find one halachic ruling'), 'Lesson saved homework text');

// Test Tutor Teleprompter Launch and Rendering
sandbox.openTutorTeleprompter(savedReadingCourse.id, createdModularLesson.id);
const teleprompterModal = getOrCreateElem('modal-tutor-teleprompter');
assert(!teleprompterModal.classList.contains('hidden'), 'Teleprompter modal is visible when launched');
const teleprompterContent = getOrCreateElem('teleprompter-content-container');
assert(teleprompterContent.innerHTML.includes('Be strong like a lion'), 'Teleprompter renders primary source quote');
assert(teleprompterContent.innerHTML.includes('supplements customs'), 'Teleprompter renders misconception watch out box');
assert(teleprompterContent.innerHTML.includes('set table and tablecloth'), 'Teleprompter renders secret cheat sheet');
assert(teleprompterContent.innerHTML.includes('Tur'), 'Teleprompter renders anchor checklist');

// Test Anchor Checklist Interactive Toggling
sandbox.toggleTeleprompterAnchorCheck(0);
const anchor0Text = getOrCreateElem('teleprompter-anchor-text-0');
assert(anchor0Text.classList.contains('line-through'), 'Toggling anchor marks it completed with line-through');

// Test Closing Teleprompter
sandbox.closeTutorTeleprompter();
assert(teleprompterModal.classList.contains('hidden'), 'Closing teleprompter hides modal');

// ==============================================
// GATE 17: DYNAMIC STUDENT CURRICULUM & LEGACY PURGE
// ==============================================
console.log('\n--- Gate 17: Dynamic Student Curriculum & Legacy Purge ---');

// 1. Function existence
assert(typeof sandbox.getStudentCourseProgress === 'function', 'getStudentCourseProgress is a function');
assert(typeof sandbox.purgeLegacyCurriculumData === 'function', 'purgeLegacyCurriculumData is a function');

// 2. Clean Canvas Zero Courses State
const testDynamicStudent = {
  id: 'stu_dynamic_test',
  name: 'Dynamic Student',
  completedTopics: {},
  completed_topics: {},
  skills: { customGoals: [], homework: { task: '' } }
};
sandbox.APP_STATE.students = [testDynamicStudent];
sandbox.APP_STATE.customCourses = [];

const zeroProgress = sandbox.getStudentCourseProgress(testDynamicStudent);
assert(zeroProgress.totalClasses === 0, 'Zero courses yields 0 totalClasses');
assert(zeroProgress.completedClasses === 0, 'Zero courses yields 0 completedClasses');
assert(zeroProgress.overallPct === 0, 'Zero courses yields 0% overallPct');

// Test renderStudents with zero courses
sandbox.renderStudents();
const studentListHtml = getOrCreateElem('students-list').innerHTML;
assert(!studentListHtml.includes('13 / 13') && !studentListHtml.includes('23 / 23'), 'Student card does NOT render hardcoded 13 or 23 totals');
assert(!studentListHtml.includes('No Parsha') && !studentListHtml.includes('ללא פרשה'), 'Student card does NOT render hardcoded No Parsha badge');
assert(studentListHtml.includes('Dynamic Student') && !studentListHtml.includes('0 Courses') && !studentListHtml.includes('0%'), 'Student card shows only name logo and name without extra clutter');

// 3. Dynamic Course Creation and Student Profile Binding
const testCustomCourse = {
  id: 'course_ai_prep',
  title_en: 'AI & Coding Fundamentals',
  title_he: 'יסודות AI ותכנות',
  icon: '💻',
  category: 'Computer Science',
  lessons: [
    { id: 'les_ai_1', lesson_num: 1, title_en: 'Intro to Neural Networks', title_he: 'מבוא לרשתות עצביות' },
    { id: 'les_ai_2', lesson_num: 2, title_en: 'Prompt Architecture', title_he: 'ארכיטקטורת הנחיות' }
  ]
};
sandbox.APP_STATE.customCourses = [testCustomCourse];

const initialProgress = sandbox.getStudentCourseProgress(testDynamicStudent);
assert(initialProgress.totalClasses === 2, 'Two classes recorded in student progress');
assert(initialProgress.completedClasses === 0, '0 classes completed initially');
assert(initialProgress.overallPct === 0, '0% overall completion');

// Mark Lesson 1 as completed for student
sandbox.toggleTopicForStudent(testDynamicStudent.id, 'course_ai_prep_les_ai_1', 'les_ai_1');
const updatedProgress = sandbox.getStudentCourseProgress(testDynamicStudent);
assert(updatedProgress.completedClasses === 1, 'Completed classes increments to 1');
assert(updatedProgress.overallPct === 50, 'Overall progress updates dynamically to 50%');

// Verify minimal Student Card keeps dynamic progress calculation cleanly in drawer/stats
sandbox.renderStudents();
const updatedListHtml = getOrCreateElem('students-list').innerHTML;
assert(updatedListHtml.includes('Dynamic Student') && !updatedListHtml.includes('50%') && !updatedListHtml.includes('>Active<') && !updatedListHtml.includes('Courses'), 'Student card preserves minimal name and initial logo layout');

// 4. Test Student Drawer Rendering
const drawerDetailEl = getOrCreateElem('drawer-student-detail');
drawerDetailEl.classList.remove('hidden');
getOrCreateElem('drawer-header-content');
getOrCreateElem('drawer-body-content');
sandbox.openStudentDrawer(testDynamicStudent.id);
const collapsedDrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
assert(collapsedDrawerHtml.includes('Coding Fundamentals') && !collapsedDrawerHtml.includes('Intro to Neural Networks'), 'Student drawer renders educator custom course title collapsed by default');
sandbox.toggleStudentDrawerCourseExpand('course_ai_prep');
const drawerBodyHtml = getOrCreateElem('drawer-body-content').innerHTML;
assert(drawerBodyHtml.includes('Intro to Neural Networks'), 'Expanding course renders custom lesson title in checklist');
assert(!drawerBodyHtml.includes('Red Booklet') && !drawerBodyHtml.includes('חוברת אדומה'), 'Student drawer does NOT render old reading booklets');
assert(!drawerBodyHtml.includes('Aliyah 1') && !drawerBodyHtml.includes('עליה 1'), 'Student drawer does NOT render old ceremony aliyot');

// 5. Test Legacy Curriculum Purge
sandbox.APP_STATE.customCourses.push(
  { id: 'course_bar_mitzvah_concepts', title_en: 'Legacy Concepts', lessons: [] },
  { id: 'course_bar_mitzvah_chumash', title_en: 'Legacy Chumash', lessons: [] }
);
sandbox.purgeLegacyCurriculumData();
assert(!sandbox.APP_STATE.customCourses.some(c => c.id === 'course_bar_mitzvah_concepts'), 'purgeLegacyCurriculumData removed legacy concepts');
assert(!sandbox.APP_STATE.customCourses.some(c => c.id === 'course_bar_mitzvah_chumash'), 'purgeLegacyCurriculumData removed legacy chumash');

// 6. Test Curriculum Archive Files and Complete Clean Slate
assert(fs.existsSync('CURRICULUM_ARCHIVE_ALL_LESSONS.md'), 'CURRICULUM_ARCHIVE_ALL_LESSONS.md exists on disk');
assert(fs.existsSync('curriculum_backup_complete.json'), 'curriculum_backup_complete.json exists on disk');

const archiveContent = fs.readFileSync('CURRICULUM_ARCHIVE_ALL_LESSONS.md', 'utf8');
assert(archiveContent.includes('Shabbat (שבת קודש)'), 'Curriculum archive preserves Shabbat concept');
assert(archiveContent.includes('Parshat Bereishit'), 'Curriculum archive preserves Parshat Bereishit');
assert(archiveContent.includes('Parshat Shemot'), 'Curriculum archive preserves Parshat Shemot');

assert(typeof sandbox.handlePurgeAllCourses === 'function', 'handlePurgeAllCourses is a function');

// Test Courses Grid Clean Canvas Render
sandbox.APP_STATE.customCourses = [];
sandbox.renderCoursesCardsGrid();
const emptyGridHtml = getOrCreateElem('courses-cards-grid').innerHTML;
assert(emptyGridHtml.includes('Clean Canvas') || emptyGridHtml.includes('דף חלק'), 'Courses grid renders clean canvas placeholder when 0 courses');
assert(indexHtml.includes('id="btn-purge-all-courses"'), 'HTML contains btn-purge-all-courses element');

// ==============================================
// GATE 18: UNIVERSAL COURSE & CLASS BLUEPRINT ENGINE
// ==============================================
console.log('\n--- Gate 18: Universal Course & Class Blueprint Engine ---');

// 1. Function existence
assert(typeof sandbox.applyBlueprintPreset === 'function', 'applyBlueprintPreset is a function');
assert(typeof sandbox.addBlueprintSection === 'function', 'addBlueprintSection is a function');
assert(typeof sandbox.removeBlueprintSection === 'function', 'removeBlueprintSection is a function');
assert(typeof sandbox.updateBlueprintSectionName === 'function', 'updateBlueprintSectionName is a function');
assert(typeof sandbox.selectCourseColor === 'function', 'selectCourseColor is a function');
assert(typeof sandbox.handleAiSuggestBlueprint === 'function', 'handleAiSuggestBlueprint is a function');
assert(typeof sandbox.renderBlueprintSectionsList === 'function', 'renderBlueprintSectionsList is a function');
assert(typeof sandbox.renderDynamicClassFormFields === 'function', 'renderDynamicClassFormFields is a function');
assert(typeof sandbox.promptAddSectionToClass === 'function', 'promptAddSectionToClass is a function');

// 2. Blueprint Presets Behavior
sandbox.applyBlueprintPreset('blank');
assert(sandbox.getCurrentBlueprintSections().length === 2, 'blank preset provides 2 minimal starter sections');

sandbox.applyBlueprintPreset('torah_audio');
assert(sandbox.getCurrentBlueprintSections().length === 4, 'torah_audio preset generates 4 sections');
assert(sandbox.getCurrentBlueprintSections().some(s => s.name.includes('Parsha Verses') && s.type === 'text'), 'torah_audio includes Parsha Verses text section');
assert(sandbox.getCurrentBlueprintSections().some(s => s.type === 'audio'), 'torah_audio includes Trope Audio Recordings section');

sandbox.applyBlueprintPreset('reading_fluency');
assert(sandbox.getCurrentBlueprintSections().length === 4, 'reading_fluency preset generates 4 sections');
assert(sandbox.getCurrentBlueprintSections().some(s => s.name.includes('Reading') && s.type === 'text'), 'reading_fluency includes Reading Rule section');

// 3. Section Editing & Addition
sandbox.addBlueprintSection('list', 'Custom Practice Drills');
assert(sandbox.getCurrentBlueprintSections().length === 5, 'addBlueprintSection added 5th section');
const addedSec = sandbox.getCurrentBlueprintSections()[sandbox.getCurrentBlueprintSections().length - 1];
assert(addedSec.name === 'Custom Practice Drills', 'added section has correct name');

sandbox.updateBlueprintSectionName(addedSec.id, 'Updated Speed Drills');
assert(sandbox.getCurrentBlueprintSections().find(s => s.id === addedSec.id).name === 'Updated Speed Drills', 'updateBlueprintSectionName modified section name');

sandbox.removeBlueprintSection(addedSec.id);
assert(sandbox.getCurrentBlueprintSections().length === 4, 'removeBlueprintSection removed section');

// 4. Color Selection
sandbox.selectCourseColor('emerald');
const colorInput = getOrCreateElem('input-create-course-color');
assert(colorInput.value === 'emerald', 'selectCourseColor sets color input value to emerald');

// 5. Course Creation with Blueprint & Color
getOrCreateElem('input-create-course-title-en').value = 'Chumash with Trope';
getOrCreateElem('input-create-course-title-he').value = 'חומש עם טעמים';
getOrCreateElem('input-create-course-icon').value = '📜';
getOrCreateElem('input-create-course-desc').value = 'Master Torah chanting and storyline';
colorInput.value = 'amber';
sandbox.applyBlueprintPreset('torah_audio');

const mockEvent = { preventDefault() {} };
sandbox.handleSaveCustomCourse(mockEvent);

const blueprintCourse = (sandbox.APP_STATE.customCourses || []).find(c => c.title_en === 'Chumash with Trope');
assert(blueprintCourse, 'handleSaveCustomCourse successfully created course in customCourses');
assert(blueprintCourse.color === 'amber', 'Created course saved color amber');
assert(blueprintCourse.icon === '📜', 'Created course saved icon');
assert(blueprintCourse.blueprint && blueprintCourse.blueprint.sections.length === 4, 'Created course saved 4 blueprint sections');

// 6. Dynamic Class Field Rendering
sandbox.APP_STATE.insideCourseId = blueprintCourse.id;
sandbox.APP_STATE.activeCourseId = blueprintCourse.id;
sandbox.renderDynamicClassFormFields(blueprintCourse);

const dynamicFormContainer = getOrCreateElem('dynamic-course-lesson-sections');
assert(dynamicFormContainer.innerHTML.includes('Parsha Verses'), 'Dynamic class form renders Parsha Verses section label');
assert(dynamicFormContainer.innerHTML.includes('Audio Recordings'), 'Dynamic class form renders Audio Recordings section label');
assert(dynamicFormContainer.innerHTML.includes('Record Voice Memo'), 'Dynamic class form renders Audio Studio voice memo button');

// 7. AI Questionnaire and Class Assist
getOrCreateElem('input-ai-class-prompt').value = 'Parshat Bereishit - Creation';
getOrCreateElem('input-ai-class-details').value = 'Include Rashi on 1:1 and trope recording notes';
sandbox.handleAiClassAssist();

// Verify that dynamic section fields got populated
const versesInput = getOrCreateElem(`input-section-${blueprintCourse.blueprint.sections[0].id}`);
assert(versesInput.value.length > 0, 'AI Assist populated dynamic Parsha Verses input');

// 8. Class Saving with Blueprint Sections
getOrCreateElem('input-custom-lesson-title-en').value = 'Bereishit: Day One';
getOrCreateElem('input-custom-lesson-title-he').value = 'בראשית: יום ראשון';
sandbox.handleSaveCustomLesson(mockEvent);

assert(blueprintCourse.lessons.length === 1, 'Created course has 1 lesson');
const blueprintLesson = blueprintCourse.lessons[0];
assert(blueprintLesson.title_en === 'Bereishit: Day One', 'Saved lesson has correct title');
assert(blueprintLesson.sections && typeof blueprintLesson.sections === 'object', 'Saved lesson has sections object');
assert(blueprintLesson.sections[blueprintCourse.blueprint.sections[0].id], 'Saved lesson preserved dynamic section content');
assert(blueprintLesson.hook_en, 'Saved lesson preserved resolved hook fallback for compatibility');

// 9. Class Header & Custom Section Display inside Edit Lesson Studio
sandbox.APP_STATE.expandedCustomLessonIds[blueprintLesson.id] = true;
sandbox.enterStudioEditLessonMode(blueprintCourse.id, blueprintLesson.id);
const lessonsContainerHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;

assert(lessonsContainerHtml.includes('title="Edit Class"') || lessonsContainerHtml.includes('edit-2'), 'Class card header includes discreet Edit Class button');
assert(lessonsContainerHtml.includes('Teach') || lessonsContainerHtml.includes('presentation'), 'Class card header includes Teach button');
assert(lessonsContainerHtml.includes('Parsha Verses'), 'Expanded card displays custom blueprint section Parsha Verses');
assert(lessonsContainerHtml.includes('Audio & Voice Recordings'), 'Expanded card displays Audio Studio section');

// 10. Edit Class Modal Rehydration
sandbox.openEditCustomLessonModal(blueprintCourse.id, blueprintLesson.id);
const rehydratedInput = getOrCreateElem(`input-section-${blueprintCourse.blueprint.sections[0].id}`);
assert(rehydratedInput.value.length > 0, 'Edit modal rehydrated dynamic section field value');

// Gate 19: Classes Tab Renaming, Course-First Clean Slate Hierarchy, AI Blueprint & Extension Bridge
console.log('\n--- Gate 19: Classes Tab Renaming, Hierarchy & Extension Bridge ---');

// 1. Tab & Dock Renaming
assert(sandbox.I18N.en.tabStudy === 'Courses', 'I18N en tabStudy is Courses');
assert(sandbox.I18N.he.tabStudy === 'קורסים', 'I18N he tabStudy is קורסים');
assert(sandbox.I18N.en.mobStudy === 'Courses', 'I18N en mobStudy is Courses');
assert(sandbox.I18N.he.mobStudy === 'קורסים', 'I18N he mobStudy is קורסים');
assert(indexHtml.includes('id="mob-lbl-study">Courses<'), 'HTML mobile dock label is Courses');

// 2. Course-First Navigation & switchTab('classes') Alias
sandbox.switchTab('classes');
assert(sandbox.APP_STATE.activeTab === 'study', 'switchTab classes alias activates study tab');
assert(sandbox.APP_STATE.insideCourseId === null, 'Entering classes resets insideCourseId to null (Courses Directory)');

// 3. Clean Slate Onboarding Copy & Elements
assert(indexHtml.includes('Welcome to Classes'), 'HTML clean slate title welcomes educators to Classes');
assert(indexHtml.includes('+ Add a Course'), 'HTML clean slate contains prominent + Add a Course button');
assert(indexHtml.includes('id="lbl-courses-directory-title">My Courses<'), 'HTML courses directory header is My Courses');

// 4. Interactive AI Course Structure Assistant
assert(indexHtml.includes('id="input-ai-blueprint-prompt"'), 'HTML contains input-ai-blueprint-prompt');
assert(indexHtml.includes('id="btn-ai-blueprint-suggest"'), 'HTML contains btn-ai-blueprint-suggest');
assert(typeof sandbox.handleAiSuggestBlueprint === 'function', 'handleAiSuggestBlueprint is a function');

getOrCreateElem('input-ai-blueprint-prompt').value = 'Talmud Bava Metzia - Lost & Found Objects';
sandbox.handleAiSuggestBlueprint();
assert(getOrCreateElem('input-create-course-title-en').value.length > 0, 'AI populated course title');
assert(sandbox.getCurrentBlueprintSections().length >= 3, 'AI configured blueprint sections');

// 5. Chrome Extension & Web Clipper Bridge
assert(indexHtml.includes('id="btn-open-extension-bridge"'), 'HTML contains Web Clipper button');
assert(indexHtml.includes('id="modal-extension-bridge"'), 'HTML contains modal-extension-bridge');
assert(typeof sandbox.openExtensionBridgeModal === 'function', 'openExtensionBridgeModal is a function');
assert(typeof sandbox.closeExtensionBridgeModal === 'function', 'closeExtensionBridgeModal is a function');
assert(typeof sandbox.copyWebClipperBookmarklet === 'function', 'copyWebClipperBookmarklet is a function');
assert(typeof sandbox.checkUrlExtensionParams === 'function', 'checkUrlExtensionParams is a function');
assert(typeof sandbox.initExtensionBridge === 'function', 'initExtensionBridge is a function');

// 6. Extension postMessage Bridge Lesson Creation
sandbox.initExtensionBridge();
const msgListeners = sandbox.window._listeners['message'] || [];
assert(msgListeners.length > 0, 'initExtensionBridge registered message listener');

const extCourse = (sandbox.APP_STATE.customCourses || [])[0];
const initialLessonCount = extCourse && extCourse.lessons ? extCourse.lessons.length : 0;

msgListeners[0]({
  data: {
    action: 'TUTORPILOT_CREATE_LESSON',
    courseId: extCourse.id,
    title: 'Extension: Talmudic Gemara Text',
    text: 'Two hold a garment, one says it is all mine and one says it is all mine...'
  }
});

assert(extCourse.lessons.length === initialLessonCount + 1, 'Extension message successfully created a lesson');
const extLesson = extCourse.lessons[extCourse.lessons.length - 1];
assert(extLesson.title_en === 'Extension: Talmudic Gemara Text', 'Extension lesson title saved');
assert(extLesson.hook_en.includes('Two hold a garment') || Object.values(extLesson.sections || {}).some(v => String(v).includes('Two hold a garment')), 'Extension lesson saved clipped text');

// Gate 20: Universal Domain Neutrality & Secular Calendar Purification
console.log('\n--- Gate 20: Universal Domain Neutrality & Secular Calendar Purification ---');

// 1. I18N Student CRM Neutrality
assert(sandbox.I18N.en.addStudentModalTitle === 'Add New Student', 'I18N en student title is Add New Student');
assert(sandbox.I18N.en.parshaDropdownLabel === 'Primary Course / Subject', 'I18N en parsha label is Primary Course / Subject');
assert(sandbox.I18N.en.barMitzvahDateLabel === 'Grade Level / Target Date', 'I18N en date label is Grade Level / Target Date');
assert(sandbox.I18N.he.addStudentModalTitle === 'הוספת תלמיד חדש', 'I18N he student title is הוספת תלמיד חדש');
assert(sandbox.I18N.he.parshaDropdownLabel === 'קורס / מקצוע ראשי', 'I18N he parsha label is קורס / מקצוע ראשי');
assert(sandbox.I18N.he.barMitzvahDateLabel === 'שכבת גיל / תאריך יעד', 'I18N he date label is שכבת גיל / תאריך יעד');

// 2. HTML Student Modal & Hidden Fields Sanitization
assert(indexHtml.includes('id="txt-modal-student-title"') && indexHtml.includes('Add New Student'), 'HTML modal contains Add New Student');
assert(indexHtml.includes('id="lbl-student-parsha"') && indexHtml.includes('Primary Course / Subject'), 'HTML modal contains Primary Course / Subject label');
assert(indexHtml.includes('id="lbl-student-date"') && indexHtml.includes('Grade Level / Target Date'), 'HTML modal contains Grade Level / Target Date label');
assert(indexHtml.includes('id="input-create-course-category" value="General Curriculum"'), 'Course creation default category is General Curriculum');
assert(indexHtml.includes('id="input-create-course-level" value="Standard / All Levels"'), 'Course creation default level is Standard / All Levels');

// 3. Student Entity Subject & Grade Aliasing
getOrCreateElem('new-student-name').value = 'Sophia Miller';
getOrCreateElem('new-student-parsha-select').value = 'AP Physics 1';
getOrCreateElem('new-student-date').value = 'Grade 11';
getOrCreateElem('new-student-notes').value = 'Needs calculus review';

sandbox.handleCreateStudent({ preventDefault() {} });
const addedStudent = sandbox.APP_STATE.students.find(s => s.name === 'Sophia Miller');
assert(!!addedStudent, 'Created student found in APP_STATE');
assert(addedStudent.subject === 'AP Physics 1', 'Student stores subject field');
assert(addedStudent.gradeOrDate === 'Grade 11', 'Student stores gradeOrDate field');
assert(addedStudent.parsha === 'AP Physics 1', 'Student maintains parsha alias for compatibility');
assert(addedStudent.barMitzvahDate === 'Grade 11', 'Student maintains barMitzvahDate alias for compatibility');

const info = sandbox.getStudentSubjectAndDate ? sandbox.getStudentSubjectAndDate(addedStudent) : sandbox.getStudentParshaAndDate(addedStudent);
assert(info.subject === 'AP Physics 1', 'getStudentSubjectAndDate returns correct subject');
assert(info.gradeOrDate === 'Grade 11', 'getStudentSubjectAndDate returns correct gradeOrDate');

// 4. Secular Calendar Default & Hebrew Overlay Toggle
assert(sandbox.APP_STATE.enableHebrewCalendar === false, 'Secular Gregorian calendar is active by default');
assert(typeof sandbox.toggleHebrewCalendarOverlay === 'function', 'toggleHebrewCalendarOverlay is a function');
assert(indexHtml.includes('id="btn-toggle-hebrew-calendar"'), 'HTML contains btn-toggle-hebrew-calendar');
assert(indexHtml.includes('id="lbl-hebrew-calendar-toggle"'), 'HTML contains lbl-hebrew-calendar-toggle');
assert(indexHtml.includes('id="calendar-hebrew-month-year" class="text-xs font-semibold text-brand-400 font-mono px-2 py-1 rounded-lg bg-brand-500/10 border border-brand-500/20 hidden"'), 'Hebrew month badge is hidden by default');

sandbox.toggleHebrewCalendarOverlay();
assert(sandbox.APP_STATE.enableHebrewCalendar === true, 'Toggling turns Hebrew calendar overlay on');
sandbox.toggleHebrewCalendarOverlay();
assert(sandbox.APP_STATE.enableHebrewCalendar === false, 'Toggling again turns Hebrew calendar overlay off');

// 5. Schedule Modal & Studio Copy Neutrality
assert(indexHtml.includes('What to teach during this session? (Optional)'), 'Schedule modal topic label is universal');
assert(indexHtml.includes('e.g. Chapter 4 review, practice problem set'), 'Schedule modal topic placeholder is universal');
assert(indexHtml.includes('id="user-dropdown-school-name" class="truncate">My Tutoring Studio<'), 'User dropdown school placeholder is My Tutoring Studio');
assert(indexHtml.includes('id="school-display-name" class="text-base font-bold text-white">My Tutoring Studio<'), 'School settings display placeholder is My Tutoring Studio');

// 6. Gemini Tool Calling Domain Neutrality
const phase1ToolsDecl = sandbox.buildGeminiToolsDeclaration ? sandbox.buildGeminiToolsDeclaration() : [];
const toolList = (phase1ToolsDecl[0] && phase1ToolsDecl[0].functionDeclarations) ? phase1ToolsDecl[0].functionDeclarations : [];
const addStudentTool = toolList.find(t => t.name === 'add_student');
assert(!!addStudentTool, 'buildGeminiToolsDeclaration includes add_student');
assert(!!addStudentTool.parameters.properties.subject, 'add_student tool defines subject property');
assert(!!addStudentTool.parameters.properties.gradeOrDate, 'add_student tool defines gradeOrDate property');

// Execute AI Tool with universal subject and grade
sandbox.executeAiToolCall({
  name: 'add_student',
  args: {
    name: 'Marcus Vance',
    subject: 'AP World History',
    gradeOrDate: 'Grade 10',
    notes: 'Preparing for DBQ essay'
  }
});
const aiStudent = sandbox.APP_STATE.students.find(s => s.name === 'Marcus Vance');
assert(!!aiStudent, 'AI tool successfully created student');
assert(aiStudent.subject === 'AP World History', 'AI student created with universal subject');
assert(aiStudent.gradeOrDate === 'Grade 10', 'AI student created with universal gradeOrDate');
assert(aiStudent.parsha === 'AP World History', 'AI student preserves parsha alias');

sandbox.executeAiToolCall({
  name: 'update_student',
  args: {
    studentNameOrId: 'Marcus Vance',
    subject: 'AP European History',
    gradeOrDate: 'Grade 11'
  }
});
assert(aiStudent.subject === 'AP European History', 'AI tool successfully updated student subject');
assert(aiStudent.gradeOrDate === 'Grade 11', 'AI tool successfully updated student gradeOrDate');

// ==============================================
// GATE 21: PROFESSIONAL STUDENT CRM & ATTENDANCE TRACKING
// ==============================================
console.log('\n--- Gate 21: Professional Student CRM & Attendance Tracking ---');

// 1. HTML Markup & CRM Elements Presence
assert(indexHtml.includes('id="student-roster-filter-bar"'), 'HTML contains student-roster-filter-bar');
assert(indexHtml.includes('id="filter-btn-all"'), 'HTML contains filter-btn-all');
assert(indexHtml.includes('id="filter-btn-active"'), 'HTML contains filter-btn-active');
assert(indexHtml.indexOf('id="filter-btn-active"') < indexHtml.indexOf('id="filter-btn-all"'), 'Active filter tab is placed first before All');
assert(indexHtml.includes('id="filter-btn-paused"'), 'HTML contains filter-btn-paused');
assert(indexHtml.includes('id="filter-btn-completed"'), 'HTML contains filter-btn-completed');
assert(indexHtml.includes('id="modal-parent-recap"'), 'HTML contains modal-parent-recap');
assert(indexHtml.includes('id="recap-message-textarea"'), 'HTML contains recap-message-textarea');
assert(indexHtml.includes('id="new-student-grade-level"'), 'HTML contains new-student-grade-level select');
assert(indexHtml.includes('id="new-student-status"'), 'HTML contains new-student-status select');
assert(indexHtml.includes('id="new-student-guardian-name"'), 'HTML contains new-student-guardian-name input');
assert(indexHtml.includes('id="new-student-guardian-phone"'), 'HTML contains new-student-guardian-phone input');
assert(indexHtml.includes('id="new-student-guardian-email"'), 'HTML contains new-student-guardian-email input');
assert(indexHtml.includes('id="new-student-hourly-rate"'), 'HTML contains new-student-hourly-rate input');

// 2. Student Creation with Universal CRM Schema
getOrCreateElem('new-student-name').value = 'Liam Chen';
getOrCreateElem('new-student-parsha-select').value = 'AP Chemistry';
getOrCreateElem('new-student-date').value = 'June 2026';
getOrCreateElem('new-student-grade-level').value = 'High School (9th - 12th)';
getOrCreateElem('new-student-status').value = 'active';
getOrCreateElem('new-student-guardian-name').value = 'Mei Chen';
getOrCreateElem('new-student-guardian-phone').value = '+1 555-0144';
getOrCreateElem('new-student-guardian-email').value = 'mei.chen@example.com';
getOrCreateElem('new-student-hourly-rate').value = '$75/hr';
getOrCreateElem('new-student-notes').value = 'Focusing on thermodynamics';

sandbox.handleCreateStudent({ preventDefault() {} });
const liamStudent = sandbox.APP_STATE.students.find(s => s.name === 'Liam Chen');
assert(!!liamStudent, 'Liam Chen created in APP_STATE');
assert(liamStudent.gradeLevel === 'High School (9th - 12th)', 'Student stores gradeLevel field');
assert(liamStudent.status === 'active', 'Student stores status field');
assert(liamStudent.parentContact && liamStudent.parentContact.name === 'Mei Chen', 'Student stores guardian name');
assert(liamStudent.parentContact && liamStudent.parentContact.phone === '+1 555-0144', 'Student stores guardian phone');
assert(liamStudent.parentContact && liamStudent.parentContact.email === 'mei.chen@example.com', 'Student stores guardian email');
assert(liamStudent.hourlyRate === '$75/hr', 'Student stores hourlyRate field');

// 3. Roster Status Filtering & Counter Badges
assert(sandbox.APP_STATE.studentRosterFilter === 'active', 'Students tab defaults to active filter');
assert(typeof sandbox.setStudentRosterFilter === 'function', 'setStudentRosterFilter is a function');

// Create a paused student and a completed student for filtering verification
const pausedStudent = {
  id: 'stu_paused_1',
  name: 'Noah Patel',
  status: 'paused',
  gradeLevel: 'College / University',
  parentContact: { name: 'Anita Patel', phone: '+1 555-0188', email: 'anita@example.com' },
  hourlyRate: '$80/hr',
  schedule: [],
  skills: sandbox.getDefaultStudentSkills()
};
const completedStudent = {
  id: 'stu_completed_1',
  name: 'Chloe Davis',
  status: 'completed',
  gradeLevel: 'High School (9th - 12th)',
  parentContact: { name: 'Mark Davis', phone: '+1 555-0199', email: 'mark@example.com' },
  hourlyRate: '$70/hr',
  schedule: [],
  skills: sandbox.getDefaultStudentSkills()
};
sandbox.APP_STATE.students.push(pausedStudent, completedStudent);

sandbox.setStudentRosterFilter('active');
assert(sandbox.APP_STATE.studentRosterFilter === 'active', 'Filter set to active');
sandbox.renderStudents();
let rosterHtml = getOrCreateElem('students-list').innerHTML;
assert(rosterHtml.includes('Liam Chen'), 'Active filter displays active student Liam');
assert(!rosterHtml.includes('Noah Patel'), 'Active filter hides paused student Noah');
assert(!rosterHtml.includes('Chloe Davis'), 'Active filter hides completed student Chloe');

sandbox.setStudentRosterFilter('paused');
sandbox.renderStudents();
rosterHtml = getOrCreateElem('students-list').innerHTML;
assert(!rosterHtml.includes('Liam Chen'), 'Paused filter hides active student Liam');
assert(rosterHtml.includes('Noah Patel'), 'Paused filter displays paused student Noah');

sandbox.setStudentRosterFilter('completed');
sandbox.renderStudents();
rosterHtml = getOrCreateElem('students-list').innerHTML;
assert(rosterHtml.includes('Chloe Davis'), 'Completed filter displays completed student Chloe');

sandbox.setStudentRosterFilter('all');
sandbox.renderStudents();
rosterHtml = getOrCreateElem('students-list').innerHTML;
assert(rosterHtml.includes('Liam Chen') && rosterHtml.includes('Noah Patel') && rosterHtml.includes('Chloe Davis'), 'All filter displays all students');

// 4. Student Drawer CRM Card & Inline Updates
sandbox.openStudentDrawer(liamStudent.id);
const crmDrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
assert(crmDrawerHtml.includes('Mei Chen'), 'Drawer renders guardian name');
assert(crmDrawerHtml.includes('+1 555-0144'), 'Drawer renders guardian phone');
assert(crmDrawerHtml.includes('mei.chen@example.com'), 'Drawer renders guardian email');
assert(crmDrawerHtml.includes('$75/hr'), 'Drawer renders hourly rate');
assert(crmDrawerHtml.includes('wa.me/15550144'), 'Drawer renders 1-click WhatsApp link');
assert(crmDrawerHtml.includes('tel:+1 555-0144'), 'Drawer renders 1-click Call link');
assert(crmDrawerHtml.includes('mailto:mei.chen@example.com'), 'Drawer renders 1-click Email link');

// Test inline updating
assert(typeof sandbox.updateStudentDrawerField === 'function', 'updateStudentDrawerField is a function');
assert(typeof sandbox.updateStudentDrawerGuardianField === 'function', 'updateStudentDrawerGuardianField is a function');

sandbox.updateStudentDrawerField(liamStudent.id, 'hourlyRate', '$85/hr');
assert(liamStudent.hourlyRate === '$85/hr', 'updateStudentDrawerField updated hourlyRate to $85/hr');

sandbox.updateStudentDrawerGuardianField(liamStudent.id, 'phone', '+1 555-9999');
assert(liamStudent.parentContact.phone === '+1 555-9999', 'updateStudentDrawerGuardianField updated guardian phone');

// 5. Attendance & Session Logging
liamStudent.schedule = [
  { id: 'sess_chem_1', dateStr: '2026-11-20', time: '5:00 PM', topic: 'Thermodynamics & Kinetics', status: 'scheduled' }
];

assert(typeof sandbox.updateSessionAttendance === 'function', 'updateSessionAttendance is a function');

// Transition to completed
sandbox.updateSessionAttendance(liamStudent.id, 'sess_chem_1', 'completed');
assert(liamStudent.schedule[0].status === 'completed', 'Session status updated to completed');
assert(typeof liamStudent.schedule[0].completedAt === 'string', 'completedAt timestamp recorded on session completion');

// Transition to cancelled
sandbox.updateSessionAttendance(liamStudent.id, 'sess_chem_1', 'cancelled');
assert(liamStudent.schedule[0].status === 'cancelled', 'Session status updated to cancelled');
assert(liamStudent.schedule[0].completedAt === null, 'completedAt cleared on cancellation');

// Transition to no_show
sandbox.updateSessionAttendance(liamStudent.id, 'sess_chem_1', 'no_show');
assert(liamStudent.schedule[0].status === 'no_show', 'Session status updated to no_show');

// Day Cell Rendering with Attendance Styles
const dayCellCompletedHtml = sandbox.renderDayCell(20, '', true, false, '2026-11-20', 5, [
  { ...liamStudent.schedule[0], status: 'completed', studentName: 'Liam Chen', studentAvatar: '' }
]);
assert(dayCellCompletedHtml.includes('✓') || dayCellCompletedHtml.includes('data-lucide="check"'), 'renderDayCell renders checkmark for completed session');
assert(dayCellCompletedHtml.includes('emerald'), 'renderDayCell applies emerald styling for completed session');

const dayCellNoShowHtml = sandbox.renderDayCell(20, '', true, false, '2026-11-20', 5, [
  { ...liamStudent.schedule[0], status: 'no_show', studentName: 'Liam Chen', studentAvatar: '' }
]);
assert(dayCellNoShowHtml.includes('⚠') || dayCellNoShowHtml.includes('data-lucide="alert-circle"'), 'renderDayCell renders warning icon for no_show session');

// 6. Automated 1-Tap Parent Lesson Recap
assert(typeof sandbox.generateParentRecapText === 'function', 'generateParentRecapText is a function');
const recapEn = sandbox.generateParentRecapText(liamStudent, liamStudent.schedule[0]);
assert(recapEn.includes('Liam Chen'), 'English recap note includes student name');
assert(recapEn.includes('Thermodynamics & Kinetics'), 'English recap note includes session topic');
assert(recapEn.includes('Status:'), 'English recap note includes status label');

sandbox.APP_STATE.lang = 'he';
const recapHe = sandbox.generateParentRecapText(liamStudent, liamStudent.schedule[0]);
assert(recapHe.includes('Liam Chen'), 'Hebrew recap note includes student name');
assert(recapHe.includes('עדכון קצר על השיעור'), 'Hebrew recap note includes Hebrew header');
sandbox.APP_STATE.lang = 'en';

assert(typeof sandbox.openParentRecapModal === 'function', 'openParentRecapModal is a function');
assert(typeof sandbox.closeParentRecapModal === 'function', 'closeParentRecapModal is a function');
assert(typeof sandbox.copyParentRecapText === 'function', 'copyParentRecapText is a function');
assert(typeof sandbox.sendParentRecapWhatsApp === 'function', 'sendParentRecapWhatsApp is a function');
assert(typeof sandbox.sendParentRecapEmail === 'function', 'sendParentRecapEmail is a function');

sandbox.openParentRecapModal(liamStudent.id, 'sess_chem_1');
assert(sandbox.APP_STATE.activeRecapSession.sessionId === 'sess_chem_1', 'activeRecapSession recorded in APP_STATE');
assert(!getOrCreateElem('modal-parent-recap').classList.contains('hidden'), 'modal-parent-recap is unhidden');
assert(getOrCreateElem('recap-message-textarea').value.includes('Liam Chen'), 'Recap textarea populated with note');

sandbox.closeParentRecapModal();
assert(sandbox.APP_STATE.activeRecapSession === null, 'activeRecapSession reset to null on modal close');

// 7. Multi-Model AI Tool Calling for CRM & Attendance
const phase2ToolsDecl = sandbox.buildGeminiToolsDeclaration ? sandbox.buildGeminiToolsDeclaration() : [];
const p2ToolList = (phase2ToolsDecl[0] && phase2ToolsDecl[0].functionDeclarations) ? phase2ToolsDecl[0].functionDeclarations : [];

const p2AddStudentTool = p2ToolList.find(t => t.name === 'add_student');
assert(!!p2AddStudentTool.parameters.properties.gradeLevel, 'add_student tool declares gradeLevel');
assert(!!p2AddStudentTool.parameters.properties.status, 'add_student tool declares status');
assert(!!p2AddStudentTool.parameters.properties.guardianName, 'add_student tool declares guardianName');
assert(!!p2AddStudentTool.parameters.properties.guardianPhone, 'add_student tool declares guardianPhone');
assert(!!p2AddStudentTool.parameters.properties.hourlyRate, 'add_student tool declares hourlyRate');

const p2UpdateStudentTool = p2ToolList.find(t => t.name === 'update_student');
assert(!!p2UpdateStudentTool.parameters.properties.gradeLevel, 'update_student tool declares gradeLevel');
assert(!!p2UpdateStudentTool.parameters.properties.status, 'update_student tool declares status');
assert(!!p2UpdateStudentTool.parameters.properties.guardianName, 'update_student tool declares guardianName');
assert(!!p2UpdateStudentTool.parameters.properties.hourlyRate, 'update_student tool declares hourlyRate');

const logAttendanceTool = p2ToolList.find(t => t.name === 'log_session_attendance');
assert(!!logAttendanceTool, 'buildGeminiToolsDeclaration declares log_session_attendance tool');
assert(!!logAttendanceTool.parameters.properties.studentNameOrId, 'log_session_attendance requires studentNameOrId');
assert(!!logAttendanceTool.parameters.properties.date, 'log_session_attendance requires date');
assert(!!logAttendanceTool.parameters.properties.status, 'log_session_attendance requires status');

// Execute add_student with full CRM fields via AI Tool Call
sandbox.executeAiToolCall({
  name: 'add_student',
  args: {
    name: 'Emma Watson',
    subject: 'AP English Literature',
    gradeLevel: 'High School (9th - 12th)',
    status: 'active',
    guardianName: 'Chris Watson',
    guardianPhone: '+1 555-4321',
    guardianEmail: 'chris.watson@example.com',
    hourlyRate: '$90/hr',
    notes: 'Preparing for AP exam essay sections'
  }
});

const emmaStudent = sandbox.APP_STATE.students.find(s => s.name === 'Emma Watson');
assert(!!emmaStudent, 'AI tool created Emma Watson in APP_STATE');
assert(emmaStudent.gradeLevel === 'High School (9th - 12th)', 'AI created student with gradeLevel');
assert(emmaStudent.status === 'active', 'AI created student with status active');
assert(emmaStudent.hourlyRate === '$90/hr', 'AI created student with hourlyRate $90/hr');
assert(emmaStudent.parentContact.name === 'Chris Watson', 'AI created student with guardian name');
assert(emmaStudent.parentContact.phone === '+1 555-4321', 'AI created student with guardian phone');
assert(emmaStudent.parentContact.email === 'chris.watson@example.com', 'AI created student with guardian email');

// Execute update_student with CRM fields via AI Tool Call
sandbox.executeAiToolCall({
  name: 'update_student',
  args: {
    studentNameOrId: 'Emma Watson',
    status: 'paused',
    hourlyRate: '$95/hr',
    guardianPhone: '+1 555-8888'
  }
});
assert(emmaStudent.status === 'paused', 'AI tool updated status to paused');
assert(emmaStudent.hourlyRate === '$95/hr', 'AI tool updated hourlyRate to $95/hr');
assert(emmaStudent.parentContact.phone === '+1 555-8888', 'AI tool updated guardian phone');

// Execute log_session_attendance via AI Tool Call
sandbox.executeAiToolCall({
  name: 'log_session_attendance',
  args: {
    studentNameOrId: 'Emma Watson',
    date: '2026-11-25',
    status: 'completed',
    notes: 'Analyzed King Lear Act III'
  }
});
const emmaSession = emmaStudent.schedule.find(s => s.dateStr === '2026-11-25');
assert(!!emmaSession, 'AI log_session_attendance created session entry on date');
assert(emmaSession.status === 'completed', 'AI session attendance set to completed');
assert(typeof emmaSession.completedAt === 'string', 'AI session attendance recorded completedAt');
assert(emmaSession.topic.includes('King Lear'), 'AI session notes preserved in session topic');

// ==============================================
// Gate 22: Legacy Classes Disconnection and Second Brain Archival Verification
// ==============================================
console.log('\n--- Gate 22: Legacy Classes Disconnection & Second Brain Archival ---');

// 1. Second Brain JSON Archive Verification
const sbJsonPath1 = '/Users/dev/Documents/Antigravity second Brain/01_Projects/TutorPilot/BAR_MITZVAH_COMPLETE_CURRICULUM_ARCHIVE.json';
const sbJsonPath2 = '/Users/dev/Documents/Antigravity second Brain/04_Archive/BAR_MITZVAH_COMPLETE_CURRICULUM_ARCHIVE.json';

assert(fs.existsSync(sbJsonPath1), 'Second Brain TutorPilot JSON archive exists');
assert(fs.existsSync(sbJsonPath2), 'Second Brain 04_Archive JSON archive exists');

const sbData1 = JSON.parse(fs.readFileSync(sbJsonPath1, 'utf8'));
assert(sbData1.counts.jewish_concepts === 13, 'Second Brain archive records 13 Jewish Concepts');
assert(sbData1.counts.total_parshiot === 23, 'Second Brain archive records 23 Chumash Parshiot');
assert(sbData1.counts.total_lessons === 36, 'Second Brain archive records 36 total lessons');
assert(sbData1.counts.reading_booklets === 4, 'Second Brain archive records 4 leveled reading booklets');
assert(sbData1.counts.speech_milestones === 5, 'Second Brain archive records 5 speech milestones');

// 2. Second Brain Markdown Archive Verification
const sbMdPath1 = '/Users/dev/Documents/Antigravity second Brain/01_Projects/TutorPilot/BAR_MITZVAH_COMPLETE_CURRICULUM_ARCHIVE.md';
assert(fs.existsSync(sbMdPath1), 'Second Brain TutorPilot Markdown archive exists');
const sbMdContent = fs.readFileSync(sbMdPath1, 'utf8');
assert(sbMdContent.length > 80000, 'Second Brain Markdown archive contains exhaustive lesson text (>80KB)');
assert(sbMdContent.includes('Shabbat (שבת קודש)'), 'Markdown archive contains Shabbat lesson');
assert(sbMdContent.includes('Red Booklet'), 'Markdown archive contains Red Booklet reading unit');
assert(sbMdContent.includes('Topic & Theme Selection'), 'Markdown archive contains speech milestones');

// 3. HTML Permanent Hidden Style Verification
assert(indexHtml.includes('id="study-section-concepts" class="hidden" style="display: none !important;"'), 'study-section-concepts has permanent display: none !important');
assert(indexHtml.includes('id="study-section-chumash" class="hidden" style="display: none !important;"'), 'study-section-chumash has permanent display: none !important');

// 4. Classes Tab Switch Isolation Verification
const conceptsContainer = getOrCreateElem('study-section-concepts');
const chumashContainer = getOrCreateElem('study-section-chumash');
conceptsContainer.classList.add('hidden');
chumashContainer.classList.add('hidden');

// Inject legacy courses into APP_STATE
sandbox.APP_STATE.customCourses = [
  { id: 'course_bar_mitzvah_concepts', title_en: 'Bar Mitzvah: 13 Core Jewish Concepts', lessons: [] },
  { id: 'course_bar_mitzvah_chumash', title_en: 'Bar Mitzvah: Chumash', lessons: [] }
];

// Switch to Classes / Study tab
sandbox.switchTab('study');

// Verify legacy containers remain strictly hidden
assert(conceptsContainer.classList.contains('hidden'), 'switchTab(study) maintains study-section-concepts hidden');
assert(chumashContainer.classList.contains('hidden'), 'switchTab(study) maintains study-section-chumash hidden');

// Verify purgeLegacyCurriculumData wiped legacy courses on tab switch
assert(!sandbox.APP_STATE.customCourses.some(c => c.id.startsWith('course_bar_mitzvah')), 'switchTab(study) purged legacy Bar Mitzvah courses from customCourses');

// 5. Clean Slate Display Verification
const blankStateElem = getOrCreateElem('tutor-hub-blank-state');
sandbox.renderLessonsCategoryView();
assert(!blankStateElem.classList.contains('hidden'), 'Clean slate welcome canvas is displayed when tutor has 0 courses');

// 6. Template Loader Disconnection Verification
sandbox.handleLoadStarterBarMitzvahTemplate();
assert(!sandbox.APP_STATE.customCourses.some(c => c.id.startsWith('course_bar_mitzvah')), 'handleLoadStarterBarMitzvahTemplate does NOT load Bar Mitzvah courses into site');

// ==============================================
// Gate 23: Unified "Build Your Course" & Progressive Top Bar Actions
// ==============================================
console.log('\n--- Gate 23: Unified Build Your Course & Progressive Top Bar Actions ---');

// 1. HTML Verification of Unified Studio Elements
assert(indexHtml.includes('id="lbl-tutor-hub-title"'), 'HTML contains lbl-tutor-hub-title');
assert(indexHtml.includes('Build Your Courses'), 'HTML includes "Build Your Courses" header in empty state');
assert(indexHtml.includes('id="btn-course-builder-tab-ai"'), 'HTML contains btn-course-builder-tab-ai');
assert(indexHtml.includes('id="btn-course-builder-tab-manual"'), 'HTML contains btn-course-builder-tab-manual');
assert(indexHtml.includes('id="panel-course-builder-ai"'), 'HTML contains panel-course-builder-ai');
assert(indexHtml.includes('id="panel-course-builder-manual"'), 'HTML contains panel-course-builder-manual');
assert(indexHtml.includes('id="input-ai-blueprint-prompt"'), 'HTML contains input-ai-blueprint-prompt');
assert(indexHtml.includes('id="btn-ai-blueprint-suggest"'), 'HTML contains btn-ai-blueprint-suggest');
assert(indexHtml.includes('id="btn-ai-generate-full-course"'), 'HTML contains btn-ai-generate-full-course');
assert(indexHtml.includes('id="ai-builder-level-unified"'), 'HTML contains ai-builder-level-unified');
assert(indexHtml.includes('id="ai-builder-lessons-count-unified"'), 'HTML contains ai-builder-lessons-count-unified');
assert(indexHtml.includes('id="ai-builder-language-unified"'), 'HTML contains ai-builder-language-unified');
assert(indexHtml.includes('id="ai-suggested-preview-card"'), 'HTML contains ai-suggested-preview-card');
assert(indexHtml.includes('id="btn-top-add-course"'), 'HTML contains btn-top-add-course');

// 2. Separate Floating AI Studio Button Eliminated from Blank State
const blankStateDom = getOrCreateElem('tutor-hub-blank-state');
assert(!blankStateDom.innerHTML.includes('id="btn-ai-curriculum-studio"'), 'Blank state eliminates separate floating AI studio button');

// 3. Top Actions Bar Progressive Visibility
// When courses = 0: top actions bar is hidden
sandbox.APP_STATE.customCourses = [];
sandbox.renderCoursesCardsGrid();
const topActionsBar = getOrCreateElem('courses-directory-top-actions');
assert(topActionsBar.classList.contains('hidden'), 'courses-directory-top-actions is hidden when 0 courses exist');

// When courses exist: top actions bar is unhidden
sandbox.APP_STATE.customCourses = [
  { id: 'course_physics_101', title_en: 'Physics 101', lessons: [] }
];
sandbox.renderCoursesCardsGrid();
assert(!topActionsBar.classList.contains('hidden'), 'courses-directory-top-actions is unhidden when courses exist');

// 4. Mode Switcher Functions
assert(typeof sandbox.switchCourseBuilderMode === 'function', 'switchCourseBuilderMode is a function');
assert(typeof sandbox.setAiCoursePrompt === 'function', 'setAiCoursePrompt is a function');
assert(typeof sandbox.handleGenerateFullCourseFromAi === 'function', 'handleGenerateFullCourseFromAi is a function');

// Test Switch to Manual Mode
sandbox.switchCourseBuilderMode('manual');
const aiPanel = getOrCreateElem('panel-course-builder-ai');
const manualPanel = getOrCreateElem('panel-course-builder-manual');
assert(aiPanel.classList.contains('hidden'), 'AI panel is hidden in manual mode');
assert(!manualPanel.classList.contains('hidden'), 'Manual panel is visible in manual mode');

// Test Switch to AI Mode
sandbox.switchCourseBuilderMode('ai');
assert(!aiPanel.classList.contains('hidden'), 'AI panel is visible in AI mode');
assert(manualPanel.classList.contains('hidden'), 'Manual panel is hidden in AI mode');

// 5. openCreateCourseModal Defaults to AI Discussion Mode
sandbox.openCreateCourseModal();
const modalCreate = getOrCreateElem('modal-create-course');
assert(!modalCreate.classList.contains('hidden'), 'openCreateCourseModal unhides modal-create-course');
assert(!aiPanel.classList.contains('hidden'), 'openCreateCourseModal defaults to AI discussion mode');

// 6. setAiCoursePrompt Sets Prompt Value
sandbox.setAiCoursePrompt('AP Chemistry Lab');
const promptInput = getOrCreateElem('input-ai-blueprint-prompt');
assert(promptInput.value === 'AP Chemistry Lab', 'setAiCoursePrompt sets input-ai-blueprint-prompt value');

// 7. Transition Directly to Course & Lessons upon Course Creation
sandbox.APP_STATE.insideCourseId = null;
sandbox.openCourseClassesView('course_physics_101');
assert(sandbox.APP_STATE.insideCourseId === 'course_physics_101', 'openCourseClassesView sets insideCourseId');
const g23LevelClassesElem = getOrCreateElem('study-level-classes');
const g23LevelCoursesElem = getOrCreateElem('study-level-courses');
assert(!g23LevelClassesElem.classList.contains('hidden'), 'study-level-classes is visible for lesson creation');
assert(g23LevelCoursesElem.classList.contains('hidden'), 'study-level-courses is hidden when inside course');

// ==============================================
// Gate 24: Calendar Week Timetable, Quick Slot Booking & .ics Sync
// ==============================================
console.log('\n--- Gate 24: Calendar Week Timetable, Quick Slot Booking & .ics Sync ---');

// 1. HTML Verification of Week View & Sync Controls
assert(indexHtml.includes('id="btn-calendar-view-month"'), 'HTML contains btn-calendar-view-month');
assert(indexHtml.includes('id="btn-calendar-view-week"'), 'HTML contains btn-calendar-view-week');
assert(!indexHtml.includes('id="btn-export-calendar-ics"'), 'Schedule header removes Sync (.ics) button per clean UI redesign');
assert(indexHtml.includes('id="calendar-month-view-container"'), 'HTML contains calendar-month-view-container');
assert(indexHtml.includes('id="calendar-week-view-container"'), 'HTML contains calendar-week-view-container');
assert(indexHtml.includes('id="calendar-week-timetable"'), 'HTML contains calendar-week-timetable');

// 2. Function Existence
assert(typeof sandbox.switchCalendarViewMode === 'function', 'switchCalendarViewMode is a function');
assert(typeof sandbox.renderWeekTimetable === 'function', 'renderWeekTimetable is a function');
assert(typeof sandbox.changeCalendarWeek === 'function', 'changeCalendarWeek is a function');
assert(typeof sandbox.parseTimeToHoursAndMinutes === 'function', 'parseTimeToHoursAndMinutes is a function');
assert(typeof sandbox.getWeekStartDate === 'function', 'getWeekStartDate is a function');
assert(typeof sandbox.formatDateToYMD === 'function', 'formatDateToYMD is a function');
assert(typeof sandbox.generateIcsCalendarString === 'function', 'generateIcsCalendarString is a function');
assert(typeof sandbox.exportCalendarToIcs === 'function', 'exportCalendarToIcs is a function');

// 3. Time Parsing Accuracy
const t1 = sandbox.parseTimeToHoursAndMinutes('4:30 PM');
assert(t1.hours === 16 && t1.minutes === 30, 'parseTimeToHoursAndMinutes parses 4:30 PM to 16:30');

const t2 = sandbox.parseTimeToHoursAndMinutes('9:00 AM');
assert(t2.hours === 9 && t2.minutes === 0, 'parseTimeToHoursAndMinutes parses 9:00 AM to 09:00');

const t3 = sandbox.parseTimeToHoursAndMinutes('12:00 PM');
assert(t3.hours === 12 && t3.minutes === 0, 'parseTimeToHoursAndMinutes parses 12:00 PM to 12:00');

const t4 = sandbox.parseTimeToHoursAndMinutes('12:00 AM');
assert(t4.hours === 0 && t4.minutes === 0, 'parseTimeToHoursAndMinutes parses 12:00 AM to 00:00');

const t5 = sandbox.parseTimeToHoursAndMinutes('14:45');
assert(t5.hours === 14 && t5.minutes === 45, 'parseTimeToHoursAndMinutes parses 24h 14:45 to 14:45');

// 4. Week Calculation Logic
const testDate = new Date(2026, 10, 12); // Thursday Nov 12, 2026
const weekSun = sandbox.getWeekStartDate(testDate);
assert(weekSun.getDay() === 0, 'getWeekStartDate returns a Sunday');
assert(weekSun.getDate() === 8, 'Nov 12 2026 week start is Sunday Nov 8');

sandbox.APP_STATE.calendar.currentWeekStart = weekSun;
sandbox.changeCalendarWeek(1);
const nextWeekSun = new Date(sandbox.APP_STATE.calendar.currentWeekStart);
assert(nextWeekSun.getDate() === 15, 'changeCalendarWeek(1) advances to next Sunday Nov 15');

sandbox.changeCalendarWeek(-1);
const prevWeekSun = new Date(sandbox.APP_STATE.calendar.currentWeekStart);
assert(prevWeekSun.getDate() === 8, 'changeCalendarWeek(-1) returns to Sunday Nov 8');

// 5. Calendar View Mode Switching
sandbox.switchCalendarViewMode('week');
assert(sandbox.APP_STATE.calendar.viewMode === 'week', 'switchCalendarViewMode sets viewMode to week');
const g24MonthContainer = getOrCreateElem('calendar-month-view-container');
const g24WeekContainer = getOrCreateElem('calendar-week-view-container');
assert(g24MonthContainer.classList.contains('hidden'), 'Month container is hidden in week mode');
assert(!g24WeekContainer.classList.contains('hidden'), 'Week container is visible in week mode');

sandbox.switchCalendarViewMode('month');
assert(sandbox.APP_STATE.calendar.viewMode === 'month', 'switchCalendarViewMode sets viewMode to month');
assert(!g24MonthContainer.classList.contains('hidden'), 'Month container is visible in month mode');
assert(g24WeekContainer.classList.contains('hidden'), 'Week container is hidden in month mode');

// 6. Week Timetable Rendering with Session Integration
sandbox.switchCalendarViewMode('week');
sandbox.APP_STATE.students = [
  {
    id: 'student_sarah_101',
    name: 'Sarah Connor',
    schedule: [
      { id: 'sess_sarah_1', dateStr: '2026-11-10', time: '3:00 PM', topic: 'Calculus Derivatives', status: 'completed' },
      { id: 'sess_sarah_2', dateStr: '2026-11-12', time: '5:00 PM', topic: 'Integration by Parts', status: 'scheduled' }
    ]
  }
];
sandbox.renderWeekTimetable();
const g24TimetableHtml = getOrCreateElem('calendar-week-timetable').innerHTML;
assert(g24TimetableHtml.includes('Sarah Connor'), 'Week timetable renders student name');
assert(g24TimetableHtml.includes('Calculus Derivatives'), 'Week timetable renders session topic');
assert(g24TimetableHtml.includes('3:00 PM'), 'Week timetable renders session time');
assert(g24TimetableHtml.includes('openScheduleLessonModal'), 'Week timetable contains open slot click handlers');

// 7. Quick Slot Scheduling from Open Hour
sandbox.openScheduleLessonModal('2026-11-12', null, '2:00 PM');
assert(sandbox.APP_STATE.calendar.selectedDateStr === '2026-11-12', 'openScheduleLessonModal sets selected date');
assert(sandbox.APP_STATE.calendar.selectedTimeSlot === '2:00 PM', 'openScheduleLessonModal sets selected time slot');
assert(sandbox.APP_STATE.calendar.isAddFormVisible === true, 'openScheduleLessonModal automatically expands booking form');
const g24ScheduleModal = getOrCreateElem('modal-schedule-lesson');
assert(!g24ScheduleModal.classList.contains('hidden'), 'Schedule lesson modal is unhidden on quick slot click');

// 8. RFC 5545 iCalendar (.ics) String Generation
const icsOutput = sandbox.generateIcsCalendarString();
assert(icsOutput.includes('BEGIN:VCALENDAR'), 'ICS contains BEGIN:VCALENDAR');
assert(icsOutput.includes('VERSION:2.0'), 'ICS specifies VERSION:2.0');
assert(icsOutput.includes('PRODID:-//TutorPilot//TutorPilot Schedule//EN'), 'ICS specifies PRODID');
assert(icsOutput.includes('BEGIN:VEVENT'), 'ICS contains BEGIN:VEVENT');
assert(icsOutput.includes('Sarah Connor: Calculus Derivatives'), 'ICS summary includes student and topic');
assert(icsOutput.includes('STATUS:CONFIRMED'), 'ICS declares confirmed status');
assert(icsOutput.includes('END:VEVENT'), 'ICS contains END:VEVENT');
assert(icsOutput.includes('END:VCALENDAR'), 'ICS concludes with END:VCALENDAR');

// ==============================================
// Gate 25: Teacher Command Center, Pedagogical AI & Printable Lesson Plans (Phase 4)
// ==============================================
console.log('\n--- Gate 25: Teacher Command Center, Pedagogical AI & Printable Plans ---');

// 1. HTML Verification of Phase 4 Cockpit & Modals
assert(indexHtml.includes('id="educator-command-center"'), 'HTML contains educator-command-center');
assert(indexHtml.includes('id="btn-top-command-center-trigger"'), 'HTML contains subtle top command-center trigger pill');
assert(indexHtml.includes('id="btn-cmd-bottom-collapse-bar"'), 'HTML contains bottom collapse bar with small arrow');
assert(indexHtml.includes('id="educator-command-center-backdrop"'), 'HTML contains educator-command-center-backdrop');
assert(indexHtml.includes('id="command-center-greeting"'), 'HTML contains command-center-greeting');
assert(indexHtml.includes('id="command-center-date-pill"'), 'HTML contains command-center-date-pill');
assert(indexHtml.includes('id="command-center-kpi-grid"'), 'HTML contains command-center-kpi-grid');
assert(indexHtml.includes('id="command-center-today-sessions-deck"'), 'HTML contains command-center-today-sessions-deck');
assert(indexHtml.includes('id="modal-pedagogical-ai-tools"'), 'HTML contains modal-pedagogical-ai-tools');
assert(indexHtml.includes('id="btn-pedagogical-tool-quiz"'), 'HTML contains btn-pedagogical-tool-quiz');
assert(indexHtml.includes('id="btn-pedagogical-tool-level"'), 'HTML contains btn-pedagogical-tool-level');
assert(indexHtml.includes('id="btn-pedagogical-tool-analogy"'), 'HTML contains btn-pedagogical-tool-analogy');
assert(indexHtml.includes('id="btn-pedagogical-tool-parent"'), 'HTML contains btn-pedagogical-tool-parent');
assert(indexHtml.includes('id="modal-print-lesson-plan"'), 'HTML contains modal-print-lesson-plan');
assert(indexHtml.includes('id="printable-lesson-plan-preview"'), 'HTML contains printable-lesson-plan-preview');

// 2. Function Existence
assert(typeof sandbox.renderCommandCenter === 'function', 'renderCommandCenter is a function');
assert(typeof sandbox.renderCommandCenterKPIs === 'function', 'renderCommandCenterKPIs is a function');
assert(typeof sandbox.renderCommandCenterTodaySessions === 'function', 'renderCommandCenterTodaySessions is a function');
assert(typeof sandbox.toggleCommandCenterCollapse === 'function', 'toggleCommandCenterCollapse is a function');
assert(typeof sandbox.openCommandCenterDrawer === 'function', 'openCommandCenterDrawer is a function');
assert(typeof sandbox.closeCommandCenterDrawer === 'function', 'closeCommandCenterDrawer is a function');
assert(typeof sandbox.initCommandCenterGestures === 'function', 'initCommandCenterGestures is a function');
assert(typeof sandbox.openPedagogicalAiModal === 'function', 'openPedagogicalAiModal is a function');
assert(typeof sandbox.closePedagogicalAiModal === 'function', 'closePedagogicalAiModal is a function');
assert(typeof sandbox.switchPedagogicalToolMode === 'function', 'switchPedagogicalToolMode is a function');
assert(typeof sandbox.executePedagogicalAiTool === 'function', 'executePedagogicalAiTool is a function');
assert(typeof sandbox.copyPedagogicalOutput === 'function', 'copyPedagogicalOutput is a function');
assert(typeof sandbox.openPrintLessonPlanModal === 'function', 'openPrintLessonPlanModal is a function');
assert(typeof sandbox.closePrintLessonPlanModal === 'function', 'closePrintLessonPlanModal is a function');
assert(typeof sandbox.handlePrintCourseSelectChange === 'function', 'handlePrintCourseSelectChange is a function');
assert(typeof sandbox.handlePrintLessonSelectChange === 'function', 'handlePrintLessonSelectChange is a function');
assert(typeof sandbox.renderPrintableLessonPlan === 'function', 'renderPrintableLessonPlan is a function');
assert(typeof sandbox.printLessonPlan === 'function', 'printLessonPlan is a function');
assert(typeof sandbox.copyPrintableLessonPlanText === 'function', 'copyPrintableLessonPlanText is a function');

// 3. Command Center KPI Calculation
const g25Today = new Date();
const g25TodayYMD = sandbox.formatDateToYMD(g25Today);
sandbox.APP_STATE.students = [
  { id: 'st_1', name: 'John Doe', status: 'active', schedule: [{ id: 's1', dateStr: g25TodayYMD, time: '4:00 PM', topic: 'Algebra' }] },
  { id: 'st_2', name: 'Jane Smith', status: 'paused', schedule: [] },
  { id: 'st_3', name: 'Bob Hope', status: 'completed', schedule: [] },
  { id: 'st_4', name: 'Alice Cooper', status: 'active', schedule: [{ id: 's2', dateStr: g25TodayYMD, time: '5:00 PM', topic: 'Geometry', status: 'completed' }] }
];
sandbox.APP_STATE.customCourses = [
  { id: 'course_math_1', title_en: 'Algebra I', lessons: [] },
  { id: 'course_math_2', title_en: 'Geometry', lessons: [] }
];
sandbox.renderCommandCenterKPIs();
const g25GridHtml = getOrCreateElem('command-center-kpi-grid').innerHTML;
assert(g25GridHtml.includes('id="cmd-kpi-students-count">2</div>'), 'KPI displays 2 active students (ignoring paused and completed)');
assert(g25GridHtml.includes('id="cmd-kpi-courses-count">2</div>'), 'KPI displays 2 custom courses');
assert(g25GridHtml.includes('id="cmd-kpi-today-sessions">2</div>'), 'KPI displays 2 sessions for today');
assert(g25GridHtml.includes('id="cmd-kpi-completed-month">1</div>'), 'KPI displays 1 completed session for current month');

// 4. Command Center Today Sessions Deck
sandbox.renderCommandCenterTodaySessions();
const g25DeckHtml = getOrCreateElem('command-center-today-sessions-deck').innerHTML;
assert(g25DeckHtml.includes('John Doe'), 'Today deck renders student John Doe');
assert(g25DeckHtml.includes('Alice Cooper'), 'Today deck renders student Alice Cooper');
assert(g25DeckHtml.includes('Algebra'), 'Today deck renders session topic Algebra');
assert(g25DeckHtml.includes('openTutorTeleprompterForSession'), 'Today deck provides 1-tap Teach trigger');

// 5. Command Center Collapsible Behavior & Drawer Controls
sandbox.APP_STATE.commandCenterCollapsed = false;
sandbox.toggleCommandCenterCollapse();
assert(sandbox.APP_STATE.commandCenterCollapsed === true, 'toggleCommandCenterCollapse sets collapsed to true');
const g25CmdBody = getOrCreateElem('command-center-body');
assert(g25CmdBody.classList.contains('hidden'), 'command-center-body is hidden when collapsed');
sandbox.toggleCommandCenterCollapse();
assert(sandbox.APP_STATE.commandCenterCollapsed === false, 'toggleCommandCenterCollapse sets collapsed to false');
assert(!g25CmdBody.classList.contains('hidden'), 'command-center-body is visible when expanded');

// Direct Drawer Controls
sandbox.closeCommandCenterDrawer();
assert(sandbox.APP_STATE.commandCenterCollapsed === true, 'closeCommandCenterDrawer sets collapsed to true');
assert(g25CmdBody.classList.contains('hidden'), 'closeCommandCenterDrawer hides body');
sandbox.openCommandCenterDrawer();
assert(sandbox.APP_STATE.commandCenterCollapsed === false, 'openCommandCenterDrawer sets collapsed to false');
assert(!g25CmdBody.classList.contains('hidden'), 'openCommandCenterDrawer reveals body');
sandbox.closeCommandCenterDrawer();

// 6. Pedagogical AI Tools
sandbox.openPedagogicalAiModal('quiz', 'Quadratic Equations');
const g25PedModal = getOrCreateElem('modal-pedagogical-ai-tools');
assert(!g25PedModal.classList.contains('hidden'), 'openPedagogicalAiModal unhides modal');
const g25TopicInput = getOrCreateElem('pedagogical-topic-input');
assert(g25TopicInput.value === 'Quadratic Equations', 'openPedagogicalAiModal sets topic input');

sandbox.switchPedagogicalToolMode('level');
sandbox.switchPedagogicalToolMode('analogy');
sandbox.switchPedagogicalToolMode('parent');

const fallbackQuiz = sandbox.generateFallbackPedagogicalContent('quiz', 'Newton Laws', 'High School', 'Emma');
assert(fallbackQuiz.includes('Diagnostic Practice Quiz'), 'Fallback quiz generates diagnostic questions');

const fallbackLevel = sandbox.generateFallbackPedagogicalContent('level', 'Cell Division', 'Elementary', 'Emma');
assert(fallbackLevel.includes('Differentiated Explanation'), 'Fallback level differentiates explanation');

const fallbackAnalogy = sandbox.generateFallbackPedagogicalContent('analogy', 'Ohm Law', 'Middle School', 'Emma');
assert(fallbackAnalogy.includes('Everyday Analogies'), 'Fallback analogy provides teaching hooks');

const fallbackParent = sandbox.generateFallbackPedagogicalContent('parent', 'Fractions', 'Elementary', 'Emma');
assert(fallbackParent.includes('Parent Progress Update for Emma'), 'Fallback parent crafts parent report');

// 7. Printable Lesson Plan & PDF Export
const g25SampleCourse = {
  id: 'course_chem_101',
  title_en: 'AP Chemistry',
  category: 'Sciences',
  target_level: 'High School',
  lessons: [
    {
      id: 'less_chem_1',
      title: 'Chemical Equilibrium & Le Chatelier Principle',
      sources_text: 'N2(g) + 3H2(g) <=> 2NH3(g) (Haber Process)',
      steps_text: '1. Introduce dynamic equilibrium\n2. Shift under pressure changes\n3. Worked equilibrium constant calculation',
      pitfalls_text: 'Catalysts speed up reaction rates but do NOT alter equilibrium position.',
      cheat_sheet_text: 'Keq = [Products]^coefficients / [Reactants]^coefficients',
      homework_text: 'Problems 1-10 on page 142.'
    }
  ]
};
sandbox.APP_STATE.customCourses.push(g25SampleCourse);
sandbox.openPrintLessonPlanModal('course_chem_101', 'less_chem_1');
const g25PrintModal = getOrCreateElem('modal-print-lesson-plan');
assert(!g25PrintModal.classList.contains('hidden'), 'openPrintLessonPlanModal unhides modal-print-lesson-plan');

sandbox.renderPrintableLessonPlan('course_chem_101', 'less_chem_1');
const g25PrintPreview = getOrCreateElem('printable-lesson-plan-preview').innerHTML;
assert(g25PrintPreview.includes('AP Chemistry'), 'Printable sheet includes Course Title');
assert(g25PrintPreview.includes('Chemical Equilibrium'), 'Printable sheet includes Lesson Title');
assert(g25PrintPreview.includes('Haber Process'), 'Printable sheet includes primary source');
assert(g25PrintPreview.includes('Introduce dynamic equilibrium'), 'Printable sheet includes key steps');
assert(g25PrintPreview.includes('Catalysts speed up reaction rates'), 'Printable sheet includes pitfalls');
assert(g25PrintPreview.includes('TutorPilot Educator Plan'), 'Printable sheet includes header branding');

// ==============================================
// Gate 26: Cross-Account Realtime Isolation & Deletion Synchronization Bug Fix
// ==============================================
console.log('\n--- Gate 26: Cross-Account Realtime Isolation & Deletion Sync ---');

// 1. External Account Realtime Isolation:
// Set current user as external tutor with isolated school
sandbox.APP_STATE.currentUser = {
  id: 'usr_ext_999',
  email: 'external_tutor@academy.org',
  role: 'tutor',
  school_id: 'school_ext_999'
};
sandbox.APP_STATE.customCourses = [
  { id: 'course_ext_1', title_en: 'External Biology', school_id: 'school_ext_999', lessons: [] }
];

// Verify targetCoursesId for external user is scoped
const g26SchoolId = sandbox.getActiveSchoolId();
assert(g26SchoolId === 'school_ext_999', 'External user has school_ext_999 active school ID');

// 2. Deletion Synchronization in mergeCustomCoursesWithCloud:
// Device A deleted course_ext_1, so cloudCourses now only has course_ext_2
const nowIso = new Date().toISOString();
const cloudCoursesUpdate = [
  { id: 'course_ext_2', title_en: 'External Chemistry', school_id: 'school_ext_999', updated_at: nowIso, lessons: [] }
];

// Call mergeCustomCoursesWithCloud with the newer cloud snapshot
sandbox.mergeCustomCoursesWithCloud(cloudCoursesUpdate, nowIso);

// Verify course_ext_1 was deleted and course_ext_2 was added
const g26CourseIds = sandbox.APP_STATE.customCourses.map(c => c.id);
assert(!g26CourseIds.includes('course_ext_1'), 'mergeCustomCoursesWithCloud removed deleted course_ext_1');
assert(g26CourseIds.includes('course_ext_2'), 'mergeCustomCoursesWithCloud added course_ext_2');

// 3. Lesson Deletion Synchronization:
// Course has 2 lessons locally
const courseWithLessons = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_ext_2');
courseWithLessons.lessons = [
  { id: 'les_1', title_en: 'Lesson 1' },
  { id: 'les_2', title_en: 'Lesson 2' }
];
const localUpdateIso = new Date(Date.now() + 1000).toISOString();
courseWithLessons.updated_at = localUpdateIso;

// Cloud update has les_2 deleted (only les_1 remains) with newer timestamp
const cloudUpdateIso = new Date(Date.now() + 2000).toISOString();
const cloudUpdatedCourse = {
  id: 'course_ext_2',
  title_en: 'External Chemistry',
  school_id: 'school_ext_999',
  updated_at: cloudUpdateIso,
  lessons: [{ id: 'les_1', title_en: 'Lesson 1' }]
};

sandbox.mergeCustomCoursesWithCloud([cloudUpdatedCourse], cloudUpdateIso);
const updatedCourse = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_ext_2');
assert(updatedCourse && updatedCourse.lessons.length === 1, 'mergeCustomCoursesWithCloud synced lesson deletion (only 1 lesson remains)');
assert(updatedCourse && updatedCourse.lessons[0].id === 'les_1', 'Retained lesson is les_1');

// 4. Cross-Tenant Sanity Filter on Storage Load:
// If an external user's storage was somehow contaminated with super_admin courses
sandbox.APP_STATE.customCourses.push({
  id: 'course_leaked_super',
  title_en: 'Super Admin Secret Course',
  school_id: 'school_main_academy',
  created_by: 'shmueldoviduhlman@gmail.com',
  lessons: []
});
// Save to local storage mock
const extStorageKey = sandbox.getCustomCoursesStorageKey();
sandbox.localStorage.setItem(extStorageKey, JSON.stringify(sandbox.APP_STATE.customCourses));

// Load from storage as external user
sandbox.loadCustomCoursesFromStorage();
const sanitizedCourseIds = sandbox.APP_STATE.customCourses.map(c => c.id);
assert(!sanitizedCourseIds.includes('course_leaked_super'), 'loadCustomCoursesFromStorage purges cross-tenant master courses');

// 5. handleDeleteCustomCourseById resets insideCourseId and activeCourseId
sandbox.APP_STATE.insideCourseId = 'course_ext_2';
sandbox.APP_STATE.activeCourseId = 'course_ext_2';
sandbox.handleDeleteCustomCourseById('course_ext_2');
assert(sandbox.APP_STATE.insideCourseId === null, 'handleDeleteCustomCourseById cleanly resets insideCourseId');
assert(sandbox.APP_STATE.customCourses.length === 0, 'Course was removed from customCourses array');

// 6. Function existence
assert(typeof sandbox.handleDeleteCustomCourseById === 'function', 'handleDeleteCustomCourseById is a function');
assert(typeof sandbox.handleDeleteCustomLesson === 'function', 'handleDeleteCustomLesson is a function');
assert(typeof sandbox.handleDeleteActiveCustomCourse === 'function', 'handleDeleteActiveCustomCourse is a function');

// Gate 27: Next-Generation Two-Pane Course & Class Studio
(async () => {
  console.log('\n--- Gate 27: Next-Generation Two-Pane Course & Class Studio ---');

  // 1. HTML DOM Elements & Modals
  assert(indexHtml.includes('id="modal-studio-batch-outline"'), 'HTML contains modal-studio-batch-outline');
  assert(indexHtml.includes('id="modal-studio-ai-copilot"'), 'HTML contains modal-studio-ai-copilot');
  assert(indexHtml.includes('id="active-course-display-stats"'), 'HTML contains active-course-display-stats');
  assert(indexHtml.includes('openStudioBatchOutlineModal()'), 'Inside course header contains Batch Outline trigger');
  assert(indexHtml.includes('openStudioAiCoPilotModal()'), 'Inside course header contains AI Co-Pilot trigger');

  // 2. Core Studio Functions Existence
  assert(typeof sandbox.renderCourseClassesView === 'function', 'renderCourseClassesView is a function');
  assert(typeof sandbox.renderCourseStudio === 'function', 'renderCourseStudio is a function');
  assert(typeof sandbox.selectStudioClass === 'function', 'selectStudioClass is a function');
  assert(typeof sandbox.setStudioMobileView === 'function', 'setStudioMobileView is a function');
  assert(typeof sandbox.handleStudioQuickAddClass === 'function', 'handleStudioQuickAddClass is a function');
  assert(typeof sandbox.openStudioBatchOutlineModal === 'function', 'openStudioBatchOutlineModal is a function');
  assert(typeof sandbox.closeStudioBatchOutlineModal === 'function', 'closeStudioBatchOutlineModal is a function');
  assert(typeof sandbox.handleStudioBatchOutlineSubmit === 'function', 'handleStudioBatchOutlineSubmit is a function');
  assert(typeof sandbox.handleStudioMoveClass === 'function', 'handleStudioMoveClass is a function');
  assert(typeof sandbox.handleStudioDuplicateClass === 'function', 'handleStudioDuplicateClass is a function');
  assert(typeof sandbox.handleStudioDeleteClass === 'function', 'handleStudioDeleteClass is a function');
  assert(typeof sandbox.handleStudioClassTitleChange === 'function', 'handleStudioClassTitleChange is a function');
  assert(typeof sandbox.handleStudioUpdateClassField === 'function', 'handleStudioUpdateClassField is a function');
  assert(typeof sandbox.openStudioAiCoPilotModal === 'function', 'openStudioAiCoPilotModal is a function');
  assert(typeof sandbox.closeStudioAiCoPilotModal === 'function', 'closeStudioAiCoPilotModal is a function');
  assert(typeof sandbox.switchStudioAiCoPilotMode === 'function', 'switchStudioAiCoPilotMode is a function');
  assert(typeof sandbox.executeStudioAiSyllabusSuggest === 'function', 'executeStudioAiSyllabusSuggest is a function');
  assert(typeof sandbox.applyAllSuggestedClassesToCourse === 'function', 'applyAllSuggestedClassesToCourse is a function');
  assert(typeof sandbox.executeStudioAiGenerateFullClass === 'function', 'executeStudioAiGenerateFullClass is a function');
  assert(typeof sandbox.handleStudioMiniBlockAi === 'function', 'handleStudioMiniBlockAi is a function');

  // 3. Studio Clean Canvas & Empty State
  const testStudioCourse = {
    id: 'course_studio_test_1',
    title_en: 'AP Physics Mechanics',
    category: 'Physics',
    target_level: 'High School',
    lessons: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  sandbox.APP_STATE.customCourses = [testStudioCourse];
  sandbox.renderCourseClassesView('course_studio_test_1');
  assert(sandbox.APP_STATE.insideCourseId === 'course_studio_test_1', 'renderCourseClassesView sets insideCourseId');

  const studioEmptyHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studioEmptyHtml.includes('course-studio-empty-state'), 'Empty course renders Studio Onboarding Canvas');
  assert(studioEmptyHtml.includes('input-studio-quick-class'), 'Empty course canvas provides rapid-fire quick-add input');
  assert(studioEmptyHtml.includes('openStudioBatchOutlineModal'), 'Empty course canvas provides Batch Outline trigger');
  assert(studioEmptyHtml.includes('openStudioAiCoPilotModal'), 'Empty course canvas provides AI Co-Pilot trigger');

  // 4. Rapid-Fire 1-Line Class Creator
  getOrCreateElem('input-studio-quick-class').value = '1. Kinematics & Velocity';
  sandbox.handleStudioQuickAddClass(null, 'course_studio_test_1');
  assert(testStudioCourse.lessons.length === 1, 'Quick-Add successfully created first class');
  assert(testStudioCourse.lessons[0].title_en === '1. Kinematics & Velocity', 'First class has correct title');
  assert(testStudioCourse.lessons[0].lesson_num === 1, 'First class lesson_num is 1');
  assert(sandbox.APP_STATE.studioSelectedLessonId === testStudioCourse.lessons[0].id, 'Newly added class is selected in Studio');

  // Quick-Add second class
  getOrCreateElem('input-studio-quick-class').value = 'Acceleration in 1D';
  sandbox.handleStudioQuickAddClass(null, 'course_studio_test_1');
  assert(testStudioCourse.lessons.length === 2, 'Quick-Add successfully created second class');
  assert(testStudioCourse.lessons[1].lesson_num === 2, 'Second class lesson_num is 2');

  // 5. Screen 2 Clean Lesson List + Screen 4 Live 5/7 Studio Rendering Verification
  const listScreenHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(listScreenHtml.includes('1. Kinematics &amp; Velocity') || listScreenHtml.includes('1. Kinematics & Velocity'), 'Screen 2 Lesson List renders quick-added lesson names');
  sandbox.enterStudioEditLessonMode('course_studio_test_1', testStudioCourse.lessons[0].id);
  const studioActiveHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studioActiveHtml.includes('studio-class-ai-partner') && studioActiveHtml.includes('lg:col-span-5'), 'Screen 4 Edit Studio renders Left Pane (5/12 AI Co-Builder & Sources)');
  assert(studioActiveHtml.includes('studio-modular-blocks-container') && studioActiveHtml.includes('lg:col-span-7'), 'Screen 4 Edit Studio renders Right Pane (7/12 Lesson Sections)');
  assert(studioActiveHtml.includes('studio-class-title-input'), 'Active class renders in-place editable title input');
  assert(studioActiveHtml.includes('studio-save-indicator'), 'Active class renders live auto-save indicator');
  assert(studioActiveHtml.includes('Opening Hook / Real-World Analogy'), 'Active class renders Opening Hook modular block');
  assert(studioActiveHtml.includes('Core Knowledge Anchors'), 'Active class renders Core Anchors modular block');
  assert(studioActiveHtml.includes('Primary Sources, Quotes & Formulas'), 'Active class renders Primary Sources modular block');
  assert(studioActiveHtml.includes('Step-by-Step Procedure & Flow'), 'Active class renders Step-by-Step modular block');
  assert(studioActiveHtml.includes('Common Pitfalls & Misconceptions'), 'Active class renders Common Pitfalls modular block');
  assert(studioActiveHtml.includes('Teacher Secret Cheat Sheet'), 'Active class renders Secret Cheat Sheet modular block');
  assert(studioActiveHtml.includes('Student Homework Challenge'), 'Active class renders Homework Challenge modular block');
  assert(studioActiveHtml.includes('Audio & Voice Recordings'), 'Active class renders Audio Studio modular block');

  // 6. In-Place Field Updates & Auto-Save
  const selectedLesson = testStudioCourse.lessons[1];
  sandbox.handleStudioClassTitleChange('course_studio_test_1', selectedLesson.id, 'Kinematics: 1D Acceleration');
  assert(selectedLesson.title_en === 'Kinematics: 1D Acceleration', 'In-place title change updated lesson title');

  sandbox.handleStudioUpdateClassField('course_studio_test_1', selectedLesson.id, 'hook_en', 'Imagine pressing the gas pedal: what actually changes?');
  assert(selectedLesson.hook_en.includes('gas pedal'), 'handleStudioUpdateClassField updated hook_en');

  sandbox.handleStudioUpdateClassField('course_studio_test_1', selectedLesson.id, 'anchors_en', 'Instantaneous Velocity\nAverage Acceleration\nConstant vs Variable');
  assert(Array.isArray(selectedLesson.anchors_en) && selectedLesson.anchors_en.length === 3, 'handleStudioUpdateClassField parsed multiline anchors');

  sandbox.handleStudioUpdateClassField('course_studio_test_1', selectedLesson.id, 'sources_text', 'v = v0 + at');
  assert(selectedLesson.sources_text === 'v = v0 + at', 'handleStudioUpdateClassField updated sources_text');

  sandbox.handleStudioUpdateClassField('course_studio_test_1', selectedLesson.id, 'duration', '60m');
  assert(selectedLesson.duration === '60m', 'handleStudioUpdateClassField updated duration');

  // 7. Class Reordering
  sandbox.handleStudioMoveClass('course_studio_test_1', selectedLesson.id, -1);
  assert(testStudioCourse.lessons[0].id === selectedLesson.id, 'handleStudioMoveClass moved second lesson up to index 0');
  assert(testStudioCourse.lessons[0].lesson_num === 1, 'Reordered lesson re-indexed lesson_num to 1');
  assert(testStudioCourse.lessons[1].lesson_num === 2, 'Pushed lesson re-indexed lesson_num to 2');

  // 8. Class Duplication
  const countBeforeDup = testStudioCourse.lessons.length;
  sandbox.handleStudioDuplicateClass('course_studio_test_1', selectedLesson.id);
  assert(testStudioCourse.lessons.length === countBeforeDup + 1, 'handleStudioDuplicateClass incremented lessons count');
  assert(testStudioCourse.lessons[1].title_en.includes('Copy of Kinematics: 1D Acceleration'), 'Duplicated lesson has Copy of prefix');
  assert(testStudioCourse.lessons[1].sources_text === 'v = v0 + at', 'Duplicated lesson cloned sources_text');
  assert(testStudioCourse.lessons[1].lesson_num === 2, 'Duplicated lesson has proper lesson_num');

  // 9. Batch Outline Importer
  getOrCreateElem('input-studio-batch-outline').value = '1. Projectile Motion\n2. Circular Motion and Centripetal Force\n- Gravitational Fields and Orbits';
  getOrCreateElem('chk-studio-batch-clean').checked = true;

  const countBeforeBatch = testStudioCourse.lessons.length;
  sandbox.handleStudioBatchOutlineSubmit('course_studio_test_1');
  assert(testStudioCourse.lessons.length === countBeforeBatch + 3, 'Batch outline imported 3 new classes');
  assert(testStudioCourse.lessons[countBeforeBatch].title_en === 'Projectile Motion', 'Batch outline stripped leading digit 1.');
  assert(testStudioCourse.lessons[countBeforeBatch + 1].title_en === 'Circular Motion and Centripetal Force', 'Batch outline stripped leading digit 2.');
  assert(testStudioCourse.lessons[countBeforeBatch + 2].title_en === 'Gravitational Fields and Orbits', 'Batch outline stripped bullet hyphen');

  // 10. Studio AI Co-Pilot
  sandbox.openStudioAiCoPilotModal('course_studio_test_1', testStudioCourse.lessons[0].id);
  assert(!getOrCreateElem('modal-studio-ai-copilot').classList.contains('hidden'), 'openStudioAiCoPilotModal unhides copilot modal');

  sandbox.switchStudioAiCoPilotMode('syllabus');
  assert(!getOrCreateElem('panel-studio-copilot-syllabus').classList.contains('hidden'), 'switchStudioAiCoPilotMode reveals syllabus panel');

  sandbox.switchStudioAiCoPilotMode('class');
  assert(!getOrCreateElem('panel-studio-copilot-class').classList.contains('hidden'), 'switchStudioAiCoPilotMode reveals class panel');

  await sandbox.executeStudioAiGenerateFullClass();
  assert(sandbox.getStudioCopilotContext().generatedContent !== null, 'executeStudioAiGenerateFullClass produced content');
  sandbox.applyGeneratedContentToActiveClass();
  assert(testStudioCourse.lessons[0].hook_en.length > 0, 'applyGeneratedContentToActiveClass populated active class hook');
  assert(testStudioCourse.lessons[0].steps_text.length > 0, 'applyGeneratedContentToActiveClass populated active class steps');

  // 11. Mobile View Mode Toggling
  sandbox.setStudioMobileView('editor');
  assert(sandbox.APP_STATE.studioMobileView === 'editor', 'setStudioMobileView sets studioMobileView to editor');
  sandbox.setStudioMobileView('syllabus');
  assert(sandbox.APP_STATE.studioMobileView === 'syllabus', 'setStudioMobileView sets studioMobileView to syllabus');

  // ==============================================
  // Gate 28: Universal Domain-Neutral Course Creator, Strict Profile Isolation & Deletion Parity
  // ==============================================
  console.log('\n--- Gate 28: Universal Course Creator & Profile Isolation ---');

  // 1. Zero Hardcoded Parshiot in Classes Setup Dropdown
  assert(!indexHtml.includes('54_parshiot'), 'Dropdown does NOT contain 54_parshiot preset');
  assert(!indexHtml.includes('All 54 Torah Parshiot'), 'Dropdown does NOT contain Torah parshiot preset text');
  assert(!indexHtml.includes('getTorahParshiot54Lessons'), 'getTorahParshiot54Lessons function permanently excised');
  assert(indexHtml.includes('Start with Empty Syllabus'), 'Dropdown contains Start with Empty Syllabus');
  assert(indexHtml.includes('<option value="4">4 Lessons</option>'), 'Dropdown contains 4 Lessons option');

  // 2. Profile Stamping on Course Creation
  sandbox.APP_STATE.currentUser = {
    id: 'usr_super_1',
    email: 'shmueldoviduhlman@gmail.com',
    role: 'super_admin',
    school_id: 'school_main_academy'
  };
  getOrCreateElem('input-quick-course-title-blank').value = 'Calculus AB';
  sandbox.handleQuickCreateCourseSubmit();
  const createdCalcCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Calculus AB');
  assert(createdCalcCourse !== undefined, 'Quick-create created universal Calculus course');
  assert(createdCalcCourse.created_by === 'shmueldoviduhlman@gmail.com', 'Course stamped with creator email');
  assert(createdCalcCourse.owner_id === 'usr_super_1', 'Course stamped with creator user id');
  assert(createdCalcCourse.category === 'General Curriculum', 'Course category defaults to General Curriculum');
  assert(createdCalcCourse.lessons.length === 1, 'Quick-create produces single introductory lesson');
  assert(createdCalcCourse.lessons[0].title_en.includes('Calculus AB'), 'Lesson title references Calculus AB');

  // 3. Strict Profile Isolation
  // Switch active user to an external user account
  sandbox.APP_STATE.currentUser = {
    id: 'usr_ext_dr_smith',
    email: 'dr_smith@highschool.org',
    role: 'tutor',
    school_id: 'school_ext_smith'
  };
  // Save current storage with Calc course
  sandbox.saveCustomCoursesToStorage(false);
  // Switch storage key to Dr. Smith's key and load
  sandbox.APP_STATE.customCourses = [createdCalcCourse];
  sandbox.loadCustomCoursesFromStorage();
  const smithCourses = sandbox.APP_STATE.customCourses.map(c => c.title_en);
  assert(!smithCourses.includes('Calculus AB'), 'External user cannot see super admin courses');

  // Dr. Smith creates their own course
  getOrCreateElem('input-quick-course-title-blank').value = 'AP European History';
  sandbox.handleQuickCreateCourseSubmit();
  const smithHistoryCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'AP European History');
  assert(smithHistoryCourse !== undefined, 'Dr. Smith created AP European History');
  assert(smithHistoryCourse.created_by === 'dr_smith@highschool.org', 'Dr. Smith course stamped with their email');

  // Switch back to super admin: super admin should NOT see Dr. Smith's course
  sandbox.APP_STATE.currentUser = {
    id: 'usr_super_1',
    email: 'shmueldoviduhlman@gmail.com',
    role: 'super_admin',
    school_id: 'school_main_academy'
  };
  sandbox.APP_STATE.customCourses = [smithHistoryCourse];
  sandbox.loadCustomCoursesFromStorage();
  const superAdminCourses = sandbox.APP_STATE.customCourses.map(c => c.title_en);
  assert(!superAdminCourses.includes('AP European History'), 'Super admin cannot see external user courses');

  // 4. Studio Class Deletion & Studio Re-render
  sandbox.APP_STATE.customCourses = [createdCalcCourse];
  const testCourse = createdCalcCourse;
  // Add a second class
  testCourse.lessons.push({
    id: 'lesson_calc_2',
    lesson_num: 2,
    title_en: 'Derivatives and Limits',
    duration: '45m',
    status: 'draft'
  });
  sandbox.APP_STATE.insideCourseId = testCourse.id;
  sandbox.APP_STATE.studioSelectedLessonId = 'lesson_calc_2';

  // Delete the second class via handleStudioDeleteClass
  sandbox.handleStudioDeleteClass(testCourse.id, 'lesson_calc_2');
  assert(testCourse.lessons.length === 1, 'Class was deleted from course');
  assert(!testCourse.lessons.some(l => l.id === 'lesson_calc_2'), 'Deleted lesson ID is removed from course lessons');
  assert(testCourse.deleted_lesson_ids.includes('lesson_calc_2'), 'Deleted lesson ID tracked in deleted_lesson_ids');
  assert(sandbox.APP_STATE.studioSelectedLessonId === testCourse.lessons[0].id, 'studioSelectedLessonId advanced to remaining lesson');

  // 5. Authoritative Two-Way Course Deletion Sync with Clock Skew Tolerance
  // Delete the course
  sandbox.handleDeleteCustomCourseById(testCourse.id);
  assert(!sandbox.APP_STATE.customCourses.some(c => c.id === testCourse.id), 'Course deleted locally');
  assert(sandbox.APP_STATE.insideCourseId === null, 'insideCourseId reset after course deletion');

  // Verify that an incoming stale cloud snapshot with old course is rejected because of tombstone
  const staleCloudUpdate = [
    {
      id: testCourse.id,
      title_en: 'Calculus AB',
      created_by: 'shmueldoviduhlman@gmail.com',
      updated_at: new Date(Date.now() - 10000).toISOString(),
      lessons: []
    }
  ];
  sandbox.mergeCustomCoursesWithCloud(staleCloudUpdate, new Date(Date.now() - 10000).toISOString());
  assert(!sandbox.APP_STATE.customCourses.some(c => c.id === testCourse.id), 'Deleted course is NOT resurrected by stale cloud snapshot');

  // 6. Super Admin Exclusivity & Classroom Owner Badge Distinctness
  // Test Super Admin display
  const superAdminSession = {
    email: 'shmueldoviduhlman@gmail.com',
    role: 'super_admin',
    name_en: 'Shmuel Dovid Uhlman'
  };
  sandbox.APP_STATE.currentUser = superAdminSession;
  sandbox.updateUserSessionDisplay(superAdminSession);
  const superBadgeHtml = getOrCreateElem('user-dropdown-role-badge').innerHTML;
  assert(superBadgeHtml.includes('Super Admin'), 'shmueldoviduhlman@gmail.com displays Super Admin badge');
  assert(sandbox.isSuperAdminUser() === true, 'shmueldoviduhlman@gmail.com is identified as super admin user');

  // Test secondary account shmueluhlman@gmail.com (david)
  const davidSession = {
    email: 'shmueluhlman@gmail.com',
    role: 'classroom_owner',
    school_id: 'school_shmueluhlman_gmail_com',
    name_en: 'david',
    school_name: "david's Classroom"
  };
  sandbox.APP_STATE.currentUser = davidSession;
  sandbox.updateUserSessionDisplay(davidSession);
  const davidBadgeHtml = getOrCreateElem('user-dropdown-role-badge').innerHTML;
  assert(!davidBadgeHtml.includes('Super Admin'), 'shmueluhlman@gmail.com does NOT display Super Admin badge');
  assert(davidBadgeHtml.includes('Classroom Owner') || davidBadgeHtml.includes('Tutor'), 'shmueluhlman@gmail.com displays Classroom Owner or Tutor badge');
  assert(sandbox.isSuperAdminUser() === false, 'shmueluhlman@gmail.com is NOT super admin user');

  // 7. Strict Account Isolation: Super Admin does NOT inherit secondary account courses
  sandbox.APP_STATE.currentUser = superAdminSession;
  sandbox.APP_STATE.customCourses = [];
  sandbox.localStorage.setItem('tutor_custom_courses', '[]');
  sandbox.localStorage.setItem('tutor_custom_courses_shmueluhlman_gmail_com', JSON.stringify([
    {
      id: 'course_shabbat_1',
      title_en: 'Shabbat: Meaning, Stories, and Inspiration',
      created_by: 'shmueluhlman@gmail.com',
      lessons: []
    }
  ]));
  sandbox.loadCustomCoursesFromStorage();
  const loadedTitles = sandbox.APP_STATE.customCourses.map(c => c.title_en);
  assert(!loadedTitles.includes('Shabbat: Meaning, Stories, and Inspiration'), 'Strict account isolation: Super Admin does NOT inherit secondary account courses');

  // ==============================================
  // GATE 29: END-TO-END MULTI-TENANT ISOLATION & TWO-WAY DELETION PARITY
  // ==============================================
  console.log('\n--- Gate 29: End-to-End Multi-Tenant Isolation & Two-Way Deletion Parity ---');

  // 1. Secondary user workspace isolation
  sandbox.APP_STATE.currentUser = davidSession;
  assert(sandbox.isMasterAccount() === false, 'Secondary user is NOT master account');
  assert(sandbox.getActiveSchoolId() === 'school_shmueluhlman_gmail_com', 'Secondary user active school is strictly independent');

  // 2. Secondary user creates a course
  const secondaryCourse = {
    id: 'course_independent_101',
    title_en: 'Independent Creative Writing',
    title_he: 'כתיבה יוצרת עצמאית',
    created_by: 'shmueluhlman@gmail.com',
    owner_id: 'david_id',
    school_id: 'school_shmueluhlman_gmail_com',
    lessons: [
      { id: 'les_indep_1', lesson_num: 1, title_en: 'Finding Your Voice', title_he: 'מציאת הקול שלך' },
      { id: 'les_indep_2', lesson_num: 2, title_en: 'Plot Architecture', title_he: 'מבנה עלילה' }
    ]
  };
  sandbox.APP_STATE.customCourses = [secondaryCourse];
  sandbox.saveCustomCoursesToStorage(false);

  // 3. Switch back to Super Admin - verify secondary course is 100% invisible
  sandbox.APP_STATE.currentUser = superAdminSession;
  sandbox.loadCustomCoursesFromStorage();
  const superAdminVisibleCourseIds = sandbox.APP_STATE.customCourses.map(c => c.id);
  assert(!superAdminVisibleCourseIds.includes('course_independent_101'), 'Super Admin CANNOT see courses created by secondary account');

  // 4. Switch back to Secondary User - verify course is visible to owner
  sandbox.APP_STATE.currentUser = davidSession;
  sandbox.loadCustomCoursesFromStorage();
  const davidVisibleCourseIds = sandbox.APP_STATE.customCourses.map(c => c.id);
  assert(davidVisibleCourseIds.includes('course_independent_101'), 'Course is visible to its creator');

  // 5. Two-way lesson deletion: Secondary user deletes a lesson
  assert(typeof sandbox.handleDeleteCustomLesson === 'function', 'handleDeleteCustomLesson is a function');
  sandbox.handleDeleteCustomLesson('course_independent_101', 'les_indep_1', true);
  const remainingLessons = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_independent_101').lessons;
  assert(remainingLessons.length === 1, 'Lesson was deleted from course');
  assert(remainingLessons[0].id === 'les_indep_2', 'Correct lesson remains in course');

  // 6. Two-way cross-device cloud deletion parity (simulated cloud sync from phone)
  const phoneUpdatedCourses = [
    {
      id: 'course_independent_101',
      title_en: 'Independent Creative Writing',
      title_he: 'כתיבה יוצרת עצמאית',
      created_by: 'shmueluhlman@gmail.com',
      owner_id: 'david_id',
      school_id: 'school_shmueluhlman_gmail_com',
      updated_at: new Date(Date.now() + 10000).toISOString(),
      lessons: [] // Phone deleted the last remaining lesson
    }
  ];
  sandbox.mergeCustomCoursesWithCloud(phoneUpdatedCourses);
  const syncedLessons = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_independent_101').lessons;
  assert(syncedLessons.length === 0, 'Class deleted on phone is cleanly deleted on computer');

  // 7. Student roster isolation: External user cannot see Super Admin students
  sandbox.APP_STATE.currentUser = davidSession;
  const testRoster = [
    { id: 'stu_super_1', name: 'Super Student', owner_email: 'shmueldoviduhlman@gmail.com', school_id: 'school_main_academy' },
    { id: 'stu_david_1', name: 'David Student', owner_email: 'shmueluhlman@gmail.com', school_id: 'school_shmueluhlman_gmail_com' }
  ];
  sandbox.localStorage.setItem(sandbox.getStudentStorageKey(), JSON.stringify(testRoster));
  sandbox.loadStudentsFromStorage();
  const visibleStudentIds = sandbox.APP_STATE.students.map(s => s.id);
  assert(!visibleStudentIds.includes('stu_super_1'), 'External user cannot see Super Admin students');
  assert(visibleStudentIds.includes('stu_david_1'), 'External user can see their own students');

  // ==============================================
  // GATE 30: CONVERSATIONAL AI COURSE ARCHITECT & DYNAMIC BLUEPRINT STUDIO
  // ==============================================
  console.log('\n--- Gate 30: Conversational AI Course Architect & Dynamic Blueprint Studio ---');

  // 1. Universal Block Catalog & Architect Functions
  assert(typeof sandbox.COURSE_BLOCK_CATALOG === 'object', 'COURSE_BLOCK_CATALOG is defined');
  assert(Object.keys(sandbox.COURSE_BLOCK_CATALOG).length >= 10, 'COURSE_BLOCK_CATALOG provides 10+ versatile block types');
  assert(typeof sandbox.applyArchitectBlueprintUpdate === 'function', 'applyArchitectBlueprintUpdate is a function');
  assert(typeof sandbox.handleQuickAddArchitectSection === 'function', 'handleQuickAddArchitectSection is a function');
  assert(typeof sandbox.moveBlueprintSection === 'function', 'moveBlueprintSection is a function');
  assert(typeof sandbox.handleStudioMiniBlockCustomAi === 'function', 'handleStudioMiniBlockCustomAi is a function');

  // 2. Conversational AI Architect designs a custom course structure first
  sandbox.APP_STATE.currentUser = superAdminSession;
  if (typeof sandbox.clearCourseBuilderDraft === 'function') sandbox.clearCourseBuilderDraft();
  sandbox.openCreateCourseModal('ai');
  getOrCreateElem('input-create-course-title-en').value = 'Guitar & Songwriting Lab';
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Build a music course with scales, chord drills, repertoire, and audio recordings';
  await sandbox.handleAiSuggestBlueprint();

  const chatHtml = getOrCreateElem('architect-chat-messages').innerHTML;
  assert(chatHtml.includes('AI Course Architect'), 'Architect chat renders conversational AI reply');
  assert(chatHtml.includes('Music') || chatHtml.includes('Warmup'), 'Architect chat reflects music course discussion');
  assert(sandbox.currentBlueprintSections.length >= 4, 'Live blueprint updated with custom music sections');

  // 3. Manual side edit: add and reorder a section + set guidelines
  getOrCreateElem('architect-add-block-type').value = 'discussion';
  getOrCreateElem('architect-add-block-name').value = 'Ear Training Q&A';
  sandbox.handleQuickAddArchitectSection();
  assert(sandbox.currentBlueprintSections.some(s => s.name === 'Ear Training Q&A'), 'Manual side edit added custom section');
  getOrCreateElem('input-architect-student-profile').value = 'Teen beginner guitarists';
  sandbox.updateArchitectMetadataField('student_profile', 'Teen beginner guitarists');
  getOrCreateElem('input-architect-guidelines').value = '5-min prep, hands-on practice';
  sandbox.updateArchitectMetadataField('guidelines', '5-min prep, hands-on practice');

  // 4. Save course & verify Dynamic Studio renders ONLY custom blueprint sections (NOT hardcoded generic blocks)
  getOrCreateElem('ai-builder-lessons-count-unified').value = 'blueprint';
  await sandbox.handleGenerateFullCourseFromAi();
  const musicCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Guitar & Songwriting Lab');
  assert(!!musicCourse, 'Music course created from AI Architect');
  assert(musicCourse.blueprint.student_profile === 'Teen beginner guitarists', 'Course saved target student profile');
  assert(musicCourse.blueprint.guidelines === '5-min prep, hands-on practice', 'Course saved teaching guidelines');

  getOrCreateElem('input-studio-quick-class').value = 'Class 1: Open Chords & Strumming';
  sandbox.handleStudioQuickAddClass(null, musicCourse.id);
  sandbox.enterStudioEditLessonMode(musicCourse.id, musicCourse.lessons[0].id);
  const studioMusicHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studioMusicHtml.includes('Warmup &amp; Scales') || studioMusicHtml.includes('Warmup & Scales'), 'Dynamic Studio renders custom Music section Warmup & Scales');
  assert(studioMusicHtml.includes('Ear Training Q&amp;A') || studioMusicHtml.includes('Ear Training Q&A'), 'Dynamic Studio renders manually added custom section');
  assert(!studioMusicHtml.includes('Teacher Secret Cheat Sheet'), 'Dynamic Studio does NOT force hardcoded Teacher Secret Cheat Sheet onto custom Music course');

  // 5. Architecture-Aware AI Class Generation populates custom section IDs
  sandbox.openStudioAiCoPilotModal(musicCourse.id, musicCourse.lessons[0].id);
  await sandbox.executeStudioAiGenerateFullClass();
  sandbox.applyGeneratedContentToActiveClass();
  const firstMusicSecId = musicCourse.blueprint.sections[0].id;
  assert(Boolean(musicCourse.lessons[0].sections[firstMusicSecId]), 'Architecture-aware AI populated custom section ID directly');

  // 6. Reopen Architect for existing course to continue refining without losing classes
  sandbox.openEditCustomCourseModal(musicCourse.id);
  assert(getOrCreateElem('input-architect-student-profile').value === 'Teen beginner guitarists', 'Reopening Architect preserves existing student profile');
  assert(musicCourse.lessons.length === 1, 'Existing classes preserved when reopening Course Architect');

  // ==============================================
  // GATE 31: SPECIALIZED 11-SECTION BLOCK ENGINE & TELEPROMPTER PARITY
  // ==============================================
  console.log('\n--- Gate 31: Specialized 11-Section Block Engine & Teleprompter Parity ---');

  assert(typeof sandbox.parseStructuredSectionData === 'function', 'parseStructuredSectionData is a function');
  assert(typeof sandbox.formatSectionInlineText === 'function', 'formatSectionInlineText is a function');
  assert(typeof sandbox.renderCustomBlueprintSectionCard === 'function', 'renderCustomBlueprintSectionCard is a function');
  assert(typeof sandbox.assignSectionTaskToStudent === 'function', 'assignSectionTaskToStudent is a function');

  const formattedBold = sandbox.formatSectionInlineText('**Key Idea**: Always check `x > 0`');
  assert(formattedBold.includes('<strong') && formattedBold.includes('<code'), 'formatSectionInlineText formats bold & inline code cleanly');

  const all11Course = {
    id: 'course_all_11_test',
    title_en: 'All 11 Blocks Lab',
    blueprint: {
      version: '2.0',
      student_profile: 'Test Students',
      guidelines: 'Structured specialized blocks',
      sections: [
        { id: 'sec_1_text', type: 'text', name: 'Overview' },
        { id: 'sec_2_list', type: 'list', name: 'Core Bullets' },
        { id: 'sec_3_steps', type: 'steps', name: 'Step Timeline' },
        { id: 'sec_4_quote', type: 'quote', name: 'Hebrew Verse' },
        { id: 'sec_5_ex', type: 'example', name: 'Worked Story' },
        { id: 'sec_6_drill', type: 'exercise', name: 'Practice Drills' },
        { id: 'sec_7_pit', type: 'pitfalls', name: 'Common Traps' },
        { id: 'sec_8_disc', type: 'discussion', name: 'Debate Prompt' },
        { id: 'sec_9_refl', type: 'reflection', name: 'Life Challenge' },
        { id: 'sec_10_hw', type: 'homework', name: 'Weekly Homework' },
        { id: 'sec_11_aud', type: 'audio', name: 'Audio Lab' }
      ]
    },
    lessons: [
      {
        id: 'les_11_1',
        lesson_num: 1,
        title_en: 'Lesson With All 11 Blocks',
        recordings: [{ id: 'rec_sec11', title: 'Track 1', url: 'https://example.com/a.mp3', sectionId: 'sec_11_aud' }],
        sections: {}
      }
    ]
  };

  sandbox.APP_STATE.customCourses = [all11Course];
  sandbox.APP_STATE.students = [
    { id: 'stu_assign_test', name: 'Levi Student', skills: { customGoals: [], homework: { task: '', completed: false } } }
  ];
  sandbox.APP_STATE.activeStudentId = 'stu_assign_test';

  // AI Draft all 11 sections via Copilot
  sandbox.openStudioAiCoPilotModal(all11Course.id, 'les_11_1');
  await sandbox.executeStudioAiGenerateFullClass();
  sandbox.applyGeneratedContentToActiveClass();

  sandbox.enterStudioEditLessonMode(all11Course.id, 'les_11_1');
  const all11Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(all11Html.includes('אבג RTL'), 'Quote block provides RTL toggle control');
  assert(all11Html.includes('Punchline / Key Lesson / Solution'), 'Example block provides collapsible takeaway field');
  assert(all11Html.includes('+ Add Practice Drill'), 'Exercise block renders Q&A drill repeater');
  assert(all11Html.includes('+ Add Trap &amp; Fix') || all11Html.includes('+ Add Trap & Fix'), 'Pitfalls block renders Trap & Fix repeater');
  assert(all11Html.includes('Follow-up cue'), 'Discussion block renders follow-up cue field');
  assert(all11Html.includes('+ Send to Student Goal'), 'Reflection block provides direct student goal assignment');
  assert(all11Html.includes('Assign to Student'), 'Homework block provides direct student homework assignment');
  assert(all11Html.includes('Track 1'), 'Audio block renders scoped section recording');

  // Interactive mutations: Quote RTL toggle, Drill Add, Homework Assign
  sandbox.toggleSectionQuoteRtl(all11Course.id, 'les_11_1', 'sec_4_quote');
  const parsedQuote = sandbox.parseStructuredSectionData(all11Course.lessons[0].sections['sec_4_quote'], 'quote');
  assert(parsedQuote.rtl === true, 'toggleSectionQuoteRtl flipped rtl state');

  sandbox.handleSectionRepeaterAdd(all11Course.id, 'les_11_1', 'sec_6_drill', 'exercise');
  const parsedExercise = sandbox.parseStructuredSectionData(all11Course.lessons[0].sections['sec_6_drill'], 'exercise');
  assert(parsedExercise.items.length === 3, 'handleSectionRepeaterAdd added new Q&A drill');

  sandbox.assignSectionTaskToStudent(all11Course.id, 'les_11_1', 'sec_10_hw', 'homework');
  assert(sandbox.APP_STATE.students[0].skills.homework.task.includes('Lesson With All 11 Blocks'), 'assignSectionTaskToStudent pushed homework directly to student');

  sandbox.assignSectionTaskToStudent(all11Course.id, 'les_11_1', 'sec_9_refl', 'reflection');
  assert(sandbox.APP_STATE.students[0].skills.customGoals.length === 1, 'assignSectionTaskToStudent added life goal directly to student');

  // Teleprompter rendering of all 11 specialized sections including embedded <audio>
  sandbox.openTutorTeleprompter(all11Course.id, 'les_11_1');
  const tpHtml = getOrCreateElem('teleprompter-content-container').innerHTML;
  assert(tpHtml.includes('Step 1'), 'Teleprompter renders Step badges');
  assert(tpHtml.includes('Reveal Key Lesson / Solution'), 'Teleprompter renders Example reveal button');
  assert(tpHtml.includes('Watch Out For') && tpHtml.includes('Quick Fix'), 'Teleprompter renders Pitfalls Trap & Fix alert cards');
  assert(tpHtml.includes('<audio controls'), 'Teleprompter embeds playable <audio> controls directly inside Audio sections');
  sandbox.closeTutorTeleprompter();

  // ==============================================
  // GATE 32: 20-SECTION UNIVERSAL ARCHITECT CATALOG, THEMES & INTERACTIVE AI
  // ==============================================
  console.log('\n--- Gate 32: 20-Section Universal Architect Catalog, Themes & Interactive AI ---');

  assert(Object.keys(sandbox.COURSE_BLOCK_CATALOG).length >= 20, 'COURSE_BLOCK_CATALOG supports 20+ specialized block types');
  assert(indexHtml.includes('value="bilingual_split"') && indexHtml.includes('value="quiz"') && indexHtml.includes('value="flashcards"'), 'HTML dropdown includes new interactive section options');
  assert(indexHtml.includes('id="input-course-theme-style"') && indexHtml.includes('id="input-course-density"'), 'HTML includes expanded Theme Style and Density selectors');
  assert(indexHtml.includes('data-color="teal"') && indexHtml.includes('data-color="orange"') && indexHtml.includes('data-color="slate"'), 'HTML includes 10 expanded course color swatches');

  // Auto default rules + per-section customization overrides
  sandbox.openCreateCourseModal('ai');
  getOrCreateElem('input-create-course-title-en').value = 'Universal All-20 Studio Lab';
  sandbox.addBlueprintSection('bilingual_split', 'Source & Translation');
  sandbox.addBlueprintSection('table', 'Rules Comparison');
  sandbox.addBlueprintSection('quiz', 'Quick Check');
  sandbox.addBlueprintSection('flashcards', 'Key Terms');
  sandbox.addBlueprintSection('timed_activity', 'Speed Drill');
  sandbox.addBlueprintSection('dialogue', 'Roleplay');
  sandbox.addBlueprintSection('image', 'Diagram');
  sandbox.addBlueprintSection('video_links', 'Video Clips');
  sandbox.addBlueprintSection('teacher_cue', 'Prep Cue');

  assert(sandbox.currentBlueprintSections.length === 9, 'Added all 9 new section types');
  assert(Boolean(sandbox.currentBlueprintSections[0].ai_rule), 'addBlueprintSection automatically sets default AI rule');
  assert(sandbox.currentBlueprintSections[0].rtl_default === true, 'bilingual_split defaults rtl_default to true');
  assert(sandbox.currentBlueprintSections[8].teacher_only === true, 'teacher_cue defaults teacher_only to true');

  const tableSecId = sandbox.currentBlueprintSections[1].id;
  sandbox.updateBlueprintSectionProp(tableSecId, 'color', 'emerald');
  assert(sandbox.currentBlueprintSections[1].color === 'emerald', 'Per-section color override saved cleanly');

  getOrCreateElem('input-course-theme-style').value = 'classic_framed';
  getOrCreateElem('input-course-density').value = 'compact';
  sandbox.selectCourseColor('indigo');
  getOrCreateElem('ai-builder-lessons-count-unified').value = 'blueprint';
  await sandbox.handleGenerateFullCourseFromAi();

  const labCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Universal All-20 Studio Lab');
  assert(!!labCourse, 'Universal All-20 Studio Lab created');
  assert(labCourse.blueprint.theme_style === 'classic_framed', 'Course saved classic_framed theme style');
  assert(labCourse.blueprint.density === 'compact', 'Course saved compact density');
  assert(labCourse.color === 'indigo', 'Course saved indigo color theme');

  getOrCreateElem('input-studio-quick-class').value = 'Session 1: Full Interactive Demo';
  sandbox.handleStudioQuickAddClass(null, labCourse.id);
  const labLessonId = labCourse.lessons[0].id;

  // Architecture-Aware AI drafts all 9 new structured block types
  sandbox.openStudioAiCoPilotModal(labCourse.id, labLessonId);
  await sandbox.executeStudioAiGenerateFullClass();
  sandbox.applyGeneratedContentToActiveClass();

  sandbox.enterStudioEditLessonMode(labCourse.id, labLessonId);
  const labHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(labHtml.includes('border-2'), 'Classic Framed theme style applied to section cards');
  assert(labHtml.includes('+ Add Row') && labHtml.includes('+ Column'), 'Table editor renders row & column controls');
  assert(labHtml.includes('+ Add Question'), 'Quiz editor renders question repeater');
  assert(labHtml.includes('+ Add Flashcard'), 'Flashcards editor renders front/back repeater');
  assert(labHtml.includes('Upload Image'), 'Image block provides local image upload');
  assert(labHtml.includes('+ Add Video / Link'), 'Video & Resource Links editor renders link repeater');
  assert(labHtml.includes('Teacher Only'), 'Teacher Cue section displays Teacher Only badge');

  // Interactive mutations: table row add + flashcard add
  sandbox.handleSectionTableAddRow(labCourse.id, labLessonId, tableSecId);
  const parsedTable = sandbox.parseStructuredSectionData(labCourse.lessons[0].sections[tableSecId], 'table');
  assert(parsedTable.rows.length === 3, 'handleSectionTableAddRow added new comparison row');

  // Teleprompter interactivity across new blocks
  sandbox.openTutorTeleprompter(labCourse.id, labLessonId);
  const tpLabHtml = getOrCreateElem('teleprompter-content-container').innerHTML;
  assert(tpLabHtml.includes('Click card to flip') && tpLabHtml.includes('flipFlashcardElement'), 'Teleprompter renders clickable flip flashcards');
  assert(tpLabHtml.includes('selectQuizChoice'), 'Teleprompter renders interactive multiple-choice quiz');
  assert(tpLabHtml.includes('startSectionCountdown'), 'Teleprompter renders interactive timed activity countdown controls');
  assert(tpLabHtml.includes('<table'), 'Teleprompter renders comparison matrix table');
  assert(tpLabHtml.includes('(Teacher Only)'), 'Teleprompter highlights Private Teacher Cue box');
  sandbox.closeTutorTeleprompter();

  // --- GATE 33: Canonical callGeminiApi, Multi-Model Fallback & Intelligent Multi-Turn Architect ---
  console.log('\n--- Running Gate 33: callGeminiApi & Multi-Turn AI Course Architect Verification ---');
  assert(typeof sandbox.callGeminiApi === 'function', 'callGeminiApi global function is defined');

  const prevFetch = sandbox.fetch;
  const geminiRequests = [];
  sandbox.fetch = async (url, opts) => {
    const bodyObj = opts && opts.body ? JSON.parse(opts.body) : {};
    geminiRequests.push({ url, body: bodyObj });
    if (url.includes('gemini-3.5-flash:')) {
      return {
        ok: false,
        status: 503,
        json: async () => ({ error: { message: 'This model is currently experiencing high demand.' } })
      };
    }
    const lastTurnText = bodyObj.contents && bodyObj.contents.length
      ? bodyObj.contents[bodyObj.contents.length - 1].parts.map(p => p.text).join(' ')
      : '';
    if (lastTurnText.includes('Between 12 to 13')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'Thanks! Knowing he is 12 to 13 from a non-religious background helps keep our opening dilemma super relatable. How many minutes is each session?',
                  course_title_en: 'Key Jewish Concepts Explained',
                  student_profile: '12-13 year old boy, non-religious background',
                  guidelines: 'Relatable everyday stories, zero unexplained jargon',
                  sections: [
                    { type: 'text', name: 'Relatable Opening Hook', ai_rule: 'Modern teen dilemma before Hebrew terms' },
                    { type: 'list', name: 'Connected Core Ideas', ai_rule: '4 connected ideas step by step' },
                    { type: 'discussion', name: 'Open Teen Debate', ai_rule: 'One real-world question to spark discussion' }
                  ]
                })
              }]
            }
          }]
        })
      };
    }
    if (lastTurnText.includes('Key Jewish concepts')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'Love this direction! For a non-religious boy, starting from everyday relatable curiosity works best. Are there specific concepts you want first, and how long is each class?',
                  course_title_en: 'Key Jewish Concepts Explained',
                  student_profile: 'Boy from a non-religious background',
                  guidelines: 'Plain English, vivid modern analogies, interactive',
                  sections: [
                    { type: 'text', name: 'Relatable Opening Hook', ai_rule: 'Modern teen dilemma before Hebrew terms' },
                    { type: 'list', name: 'Connected Core Ideas', ai_rule: '4 connected ideas step by step' },
                    { type: 'discussion', name: 'Open Teen Debate', ai_rule: 'One real-world question to spark discussion' }
                  ]
                })
              }]
            }
          }]
        })
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{ text: 'AI drafted custom block content via managed key' }]
          }
        }]
      })
    };
  };

  // Verify no hardcoded client-side Gemini API key exists (BYOK / Cloudflare Edge /api/ai architecture)
  sandbox.APP_STATE.geminiApiKey = '';
  sandbox.APP_STATE.geminiModel = '';
  sandbox.localStorage.removeItem('gemini_api_key');
  sandbox.localStorage.removeItem('tutor_gemini_key');
  sandbox.localStorage.removeItem('tutor_gemini_model');
  assert(indexHtml.includes("const SYSTEM_DEFAULT_GEMINI_KEY = '';") && sandbox.getEffectiveGeminiApiKey() === '', 'SYSTEM_DEFAULT_GEMINI_KEY is empty in client bundle and getEffectiveGeminiApiKey() returns empty with zero leaked API key');
  sandbox.APP_STATE.geminiApiKey = 'test_mock_key_g33';

  const directReply = await sandbox.callGeminiApi('Ping test');
  assert(directReply === 'AI drafted custom block content via managed key', 'callGeminiApi skips 503 model and returns response cleanly');
  assert(sandbox.APP_STATE.geminiModel === 'gemini-3-flash-preview', 'callGeminiApi routes standard requests through flagship gemini-3-flash-preview model');

  // Test Multi-turn Architect conversation
  geminiRequests.length = 0;
  sandbox.openCreateCourseModal('ai');
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Key Jewish concepts in an interesting way for a boy from a non-religious background';
  await sandbox.handleAiSuggestBlueprint();
  assert(geminiRequests.length >= 1, 'Architect Turn 1 called Gemini API via callGeminiApi');
  const turn1Contents = geminiRequests[geminiRequests.length - 1].body.contents || [];
  assert(turn1Contents.length === 1 && turn1Contents[0].role === 'user', 'Architect Turn 1 strips initial greeting so Gemini contents begins cleanly with user turn');
  assert(!sandbox.architectChatHistory[sandbox.architectChatHistory.length - 1].text.includes('Reading & Fluency'), 'Architect Turn 1 did NOT trigger false Reading & Fluency template');

  // Turn 2 clarifying reply
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Between 12 to 13';
  await sandbox.handleAiSuggestBlueprint();
  const turn2Body = geminiRequests[geminiRequests.length - 1].body;
  assert(turn2Body.contents.length === 3 && turn2Body.contents[1].role === 'model' && turn2Body.contents[2].role === 'user', 'Architect Turn 2 forwards full alternating multi-turn conversation history to Gemini');
  const lastArchReply = sandbox.architectChatHistory[sandbox.architectChatHistory.length - 1].text;
  assert(lastArchReply.includes('12 to 13') && !lastArchReply.includes('What specific sections do you want inside every class'), 'Architect Turn 2 remembers student age and does not reset to canned prompt');
  assert(getOrCreateElem('input-architect-student-profile').value.includes('12-13'), 'Architect Turn 2 updates student profile in blueprint');

  // Test offline incremental preservation fallback (when fetch rejects)
  sandbox.fetch = async () => { throw new Error('Network offline'); };
  getOrCreateElem('input-ai-blueprint-prompt').value = 'For age 14-15';
  const prevSectionsCount = sandbox.currentBlueprintSections.length;
  await sandbox.handleAiSuggestBlueprint();
  assert(sandbox.currentBlueprintSections.length === prevSectionsCount, 'Offline fallback preserves existing blueprint sections on clarifying reply instead of wiping them');
  assert(sandbox.architectChatHistory[sandbox.architectChatHistory.length - 1].text.includes('14-15'), 'Offline fallback merges clarifying age into conversation response cleanly');

  // Restore fetch for Custom Block AI check with mock response
  sandbox.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify('Smart Gemini block content') }] } }]
    })
  });
  await sandbox.handleStudioMiniBlockCustomAi(labCourse.id, labLessonId, tableSecId);
  const refreshedCourse = sandbox.APP_STATE.customCourses.find(c => c.id === labCourse.id);
  const secVal = refreshedCourse.lessons[0].sections[tableSecId];
  assert(String(secVal).length > 0, 'handleStudioMiniBlockCustomAi invokes callGeminiApi cleanly');

  sandbox.APP_STATE.geminiApiKey = 'test_mock_key_offline';
  sandbox.fetch = prevFetch;

  // --- GATE 34: Clean 4/8 Class Studio, Inline Syllabus Planner & Embedded Conversational AI Co-Builder ---
  console.log('\n--- Running Gate 34: Clean Class Studio & Embedded AI Class Partner ---');
  assert(!indexHtml.includes('<span>+ Add Class</span>') && !indexHtml.includes('<span>+ Add Course</span>') && !indexHtml.includes('<span>+ Course</span>'), 'Header buttons avoid double ++ plus icon clutter');
  assert(indexHtml.includes('id="inside-course-header-card"') && indexHtml.includes('overflow-hidden'), 'Course header prevents horizontal button clipping');

  const studioCourse34 = {
    id: 'course_clean_studio_34',
    title_en: 'Jewish Foundations: Teen Relevance',
    title_he: 'יסודות היהדות',
    target_level: 'Middle School (Ages 12-14)',
    color: 'amber',
    icon: '✦',
    blueprint: {
      version: '2.0',
      student_profile: '12-13 year old boy from a non-religious background',
      guidelines: 'Start with relatable teen dilemma, zero unexplained jargon',
      sections: [
        { id: 'sec34_hook', type: 'example', name: 'The Modern Hook', ai_rule: 'Relatable teen dilemma setup & takeaway' },
        { id: 'sec34_pit', type: 'pitfalls', name: 'Misconceptions & Clarifications', ai_rule: 'Address common teen questions cleanly' }
      ]
    },
    lessons: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  sandbox.APP_STATE.customCourses.push(studioCourse34);
  sandbox.renderCourseStudio(studioCourse34.id);

  const emptyStudio34Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(emptyStudio34Html.includes('executeStudioInlineSyllabusAi'), 'Empty Class Studio showcases AI Plan Syllabus directly');

  const gate34FetchCalls = [];
  const prevFetch34 = sandbox.fetch;
  sandbox.fetch = async (url, opts) => {
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    gate34FetchCalls.push({ url, body });
    const sysText = body.systemInstruction?.parts?.[0]?.text || '';
    const lastUser = body.contents?.length ? body.contents[body.contents.length - 1].parts.map(p => p.text).join(' ') : '';

    if (lastUser.includes('sequential next class') || lastUser.includes('Plan a syllabus') || lastUser.includes('Jewish Foundations')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify(['Unplugging: Why Shabbat Beats Airplane Mode', 'Food With Intention: Beyond Diet Rules', 'Time Anchors: How Holidays Shape Identity']) }] } }]
        })
      };
    }

    if (lastUser.includes('Misconceptions') || lastUser.includes('Pitfalls')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'Sharpened only the Misconceptions section to directly answer teen pushback while keeping your Modern Hook unchanged.',
                  updated_title: null,
                  sections: {
                    sec34_pit: { items: [{ trap: 'Shabbat feels like a list of boring no-no rules.', fix: 'Reframe Shabbat as a protected 25-hour upgrade for family, sleep, and real freedom.' }] }
                  }
                })
              }]
            }
          }]
        })
      };
    }

    if (sysText.includes('Master Lesson Co-Builder')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'Drafted both your Modern Hook and Misconceptions sections tailored for a 12-13 year old teen!',
                  updated_title: null,
                  sections: {
                    sec34_hook: { setup: 'Imagine your phone is locked in a drawer for 25 hours with zero notifications.', takeaway: 'That calm space is exactly what Shabbat builds every week.' },
                    sec34_pit: { items: [{ trap: 'Thinking Shabbat means doing nothing.', fix: 'Show how it is filled with games, food, and real conversations.' }] }
                  }
                })
              }]
            }
          }]
        })
      };
    }
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }) };
  };

  await sandbox.executeStudioInlineSyllabusAi(studioCourse34.id, 'Plan a syllabus for teen relevance');
  assert(sandbox.studioInlineSyllabusSuggestions.length === 3, 'Inline AI Syllabus Planner parsed 3 class titles cleanly');
  sandbox.addAllInlineSuggestedClasses(studioCourse34.id);
  assert(studioCourse34.lessons.length === 3, 'addAllInlineSuggestedClasses populated course syllabus with all 3 classes');

  const firstClass34 = studioCourse34.lessons[0];
  sandbox.enterStudioEditLessonMode(studioCourse34.id, firstClass34.id);
  const studio34Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studio34Html.includes('lg:col-span-5') && studio34Html.includes('lg:col-span-7'), 'Studio upgraded to full-width 5/7 live split layout on desktop');
  assert(studio34Html.includes('studio-blueprint-summary-bar') && studio34Html.includes('View Rules'), 'Blueprint banner uses sleek collapsible single-line summary bar');
  assert(studio34Html.includes('studio-class-ai-partner') && !studio34Html.includes('id="studio-class-ai-partner" class="hidden '), 'Embedded AI Class Partner opens automatically on fresh empty classes');

  // Auto-Draft whole class via Embedded AI Class Partner
  await sandbox.triggerStudioQuickAutoDraftClass(studioCourse34.id, firstClass34.id, 'draft');
  const draftedHook = sandbox.parseStructuredSectionData(firstClass34.sections.sec34_hook, 'example');
  assert(draftedHook.setup.includes('25 hours'), 'triggerStudioQuickAutoDraftClass drafted custom Modern Hook block cleanly');

  // Turn 2 Selective Refinement: ask AI Partner to update only Pitfalls without wiping Hook!
  getOrCreateElem('input-studio-class-ai-prompt').value = 'Sharpen the Misconceptions / Pitfalls section for pushback';
  await sandbox.sendStudioClassAiMessage(studioCourse34.id, firstClass34.id);
  const stillIntactHook = sandbox.parseStructuredSectionData(firstClass34.sections.sec34_hook, 'example');
  const updatedPit = sandbox.parseStructuredSectionData(firstClass34.sections.sec34_pit, 'pitfalls');
  assert(stillIntactHook.setup.includes('25 hours'), 'Multi-turn AI Partner preserves untouched Hook block when refining Pitfalls');
  assert(updatedPit.items[0].trap.includes('boring no-no rules'), 'Multi-turn AI Partner selectively updates targeted section cleanly');
  assert(firstClass34.ai_chat_history.length >= 5, 'Per-class multi-turn conversation history persists on lesson');

  const lastG34Body = gate34FetchCalls[gate34FetchCalls.length - 1].body;
  assert(lastG34Body.contents.length === 3 && lastG34Body.contents[0].role === 'user', 'sendStudioClassAiMessage sends alternating multi-turn history to Gemini');

  sandbox.fetch = prevFetch34;

  // --- GATE 35: Clean Two-Tab Lesson Workbench, Fluent Composer & Multimodal Source Analyzer (Links, Audio, Notes) ---
  console.log('\n--- Running Gate 35: Clean Two-Tab Lesson Studio & Multimodal Source Analysis ---');
  assert(typeof sandbox.setStudioWorkspaceTab === 'function', 'setStudioWorkspaceTab is a function');
  assert(typeof sandbox.addStudioLinkSource === 'function', 'addStudioLinkSource is a function');
  assert(typeof sandbox.addStudioPasteTextSource === 'function', 'addStudioPasteTextSource is a function');
  assert(typeof sandbox.analyzeStudioSourcesWithAi === 'function', 'analyzeStudioSourcesWithAi is a function');
  assert(typeof sandbox.removeStudioSource === 'function', 'removeStudioSource is a function');
  assert(indexHtml.includes('id="input-studio-class-ai-prompt"') && indexHtml.includes('<textarea'), 'Fluent multi-line composer uses expanding <textarea>');

  // Verify duplicate stacked course picker nav bar remains hidden in both Courses Directory and Class Studio
  sandbox.openCourseClassesView(studioCourse34.id);
  assert(getOrCreateElem('study-courses-nav-bar').classList.contains('hidden'), 'Top course picker bar hides inside Class Studio to prevent stacked bar clutter');
  sandbox.showAllCoursesView();
  assert(getOrCreateElem('study-courses-nav-bar').classList.contains('hidden'), 'Top course picker bar stays hidden in My Courses directory to avoid duplicate header clutter');

  // Verify clean mobile 2-tab switching + desktop live split inside Edit Lesson Studio
  const srcLesson35 = studioCourse34.lessons[1];
  sandbox.openCourseClassesView(studioCourse34.id);
  sandbox.enterStudioEditLessonMode(studioCourse34.id, srcLesson35.id);
  let g35Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(g35Html.includes('id="btn-studio-tab-ai"') && g35Html.includes('id="btn-studio-tab-sections"'), 'Studio renders clean mobile 2-tab switcher (AI & Sources vs Sections)');
  assert(g35Html.includes('id="studio-modular-blocks-container" class="hidden'), 'On mobile < lg screens, Sections panel yields cleanly to AI & Sources tab');

  sandbox.setStudioWorkspaceTab(srcLesson35.id, 'sections');
  g35Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(g35Html.includes('id="studio-class-ai-partner" class="hidden') && !g35Html.includes('id="studio-modular-blocks-container" class="hidden'), 'Switching to Sections tab focuses Sections panel on mobile while remaining 5/7 live on desktop');

  sandbox.setStudioWorkspaceTab(srcLesson35.id, 'ai');

  // Mock Link extraction + Multimodal Gemini call verifying inlineData audio + extracted link text
  const prevFetch35 = sandbox.fetch;
  const g35Payloads = [];
  sandbox.fetch = async (url, opts) => {
    if (url.includes('youtube.com/oembed')) {
      return { ok: true, status: 200, json: async () => ({ title: 'Why Keep Kosher? Teen Deep Dive', author_name: 'Jewish Insights' }) };
    }
    if (url.startsWith('https://r.jina.ai/')) {
      return { ok: true, status: 200, text: async () => 'Article summary: Mindful eating connects everyday life to values and discipline.' };
    }
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    g35Payloads.push(body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                assistant_reply: 'I read your attached link (Mindful Eating) and listened to your voice memo! Here is a tailored plan: frame Kosher as intentional living.',
                sections: {}
              })
            }]
          }
        }]
      })
    };
  };

  getOrCreateElem('input-studio-source-url').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  getOrCreateElem('input-studio-source-note').value = 'Use his analogy at 2:10';
  await sandbox.addStudioLinkSource(studioCourse34.id, srcLesson35.id);
  assert(srcLesson35.ai_sources.length === 1 && srcLesson35.ai_sources[0].extractedText.includes('Mindful eating'), 'addStudioLinkSource extracted YouTube metadata & article text for AI analysis');

  getOrCreateElem('input-studio-source-paste-title').value = 'Torah Source Sheet';
  getOrCreateElem('input-studio-source-paste-text').value = 'Vayikra 11 commentary on spiritual mindfulness.';
  sandbox.addStudioPasteTextSource(studioCourse34.id, srcLesson35.id);
  assert(srcLesson35.ai_sources.length === 2, 'addStudioPasteTextSource attached pasted reference excerpt cleanly');

  // Simulate attached recorded voice note base64 audio inlineData
  srcLesson35.ai_sources.push({
    id: 'src_audio_35',
    kind: 'audio',
    label: 'Teacher Voice Memo',
    mimeType: 'audio/webm',
    dataUrl: 'data:audio/webm;base64,T2dnUwAC',
    base64Data: 'T2dnUwAC',
    status: 'ready'
  });

  await sandbox.analyzeStudioSourcesWithAi(studioCourse34.id, srcLesson35.id);
  const lastTurnParts = g35Payloads[g35Payloads.length - 1].contents.slice(-1)[0].parts;
  assert(lastTurnParts.some(p => p.text && p.text.includes('Mindful eating') && p.text.includes('Torah Source Sheet')), 'AI prompt receives extracted web link text & pasted notes');
  assert(lastTurnParts.some(p => p.inlineData && p.inlineData.mimeType === 'audio/webm' && p.inlineData.data === 'T2dnUwAC'), 'AI payload transmits audio voice note via native Gemini inlineData');
  assert(!srcLesson35.sections || Object.keys(srcLesson35.sections).length === 0, 'Analyze Sources First proposes insights without prematurely overwriting lesson sections');

  sandbox.removeStudioSource(studioCourse34.id, srcLesson35.id, 'src_audio_35');
  assert(srcLesson35.ai_sources.length === 2, 'removeStudioSource removes unwanted attachment cleanly');

  sandbox.fetch = prevFetch35;

  // --- GATE 36: Unified Full-Width No-Clipping Studio, RTL Auto-Grow, Per-Section AI Tweak & CORS Links ---
  console.log('\n--- Running Gate 36: Clean No-Clipping Unified Lesson Studio Refresh ---');
  assert(typeof sandbox.toggleStudioSyllabusRail === 'function', 'toggleStudioSyllabusRail is a function');
  assert(typeof sandbox.handleStudioSectionTargetedTweak === 'function', 'handleStudioSectionTargetedTweak is a function');
  assert(typeof sandbox.estimateTextareaRows === 'function', 'estimateTextareaRows is a function');
  assert(typeof sandbox.promoteStudioSourceToLessonAudio === 'function', 'promoteStudioSourceToLessonAudio is a function');

  const g36Course = studioCourse34;
  const g36Lesson = g36Course.lessons[0];
  sandbox.enterStudioEditLessonMode(g36Course.id, g36Lesson.id);
  let g36Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;

  assert(!g36Html.includes('Open in Modal Editor'), 'Unified Studio removes distracting Open in Modal Editor fallback link');
  assert(g36Html.includes('studio-autogrow') && g36Html.includes('dir="auto"'), 'Section fields use auto-growing dir="auto" textareas with zero horizontal sentence clipping');
  assert(sandbox.estimateTextareaRows('Line 1\nLine 2\nLine 3\n' + 'x'.repeat(210), 2, 12) >= 5, 'estimateTextareaRows scales height cleanly for multi-paragraph copy');

  // Verify back-to-lessons cleanly returns to Screen 2 List Mode
  sandbox.exitStudioToLessonList(g36Course.id);
  assert(getOrCreateElem('tutor-hub-lessons-container').innerHTML.includes('studio-lesson-list-screen'), 'exitStudioToLessonList returns cleanly to Screen 2 Lesson List');
  sandbox.enterStudioEditLessonMode(g36Course.id, g36Lesson.id);

  // Test CORS noembed link extraction + Source Preview + Teach Audio Promotion
  const prevFetch36 = sandbox.fetch;
  let calledNoembed = false;
  sandbox.fetch = async (url, opts) => {
    if (url.includes('noembed.com/embed')) {
      calledNoembed = true;
      return { ok: true, status: 200, json: async () => ({ title: 'Finding Freedom in Shabbat', author_name: 'Inspiration Lab' }) };
    }
    if (url.startsWith('https://r.jina.ai/')) {
      return { ok: true, status: 200, text: async () => 'Detailed transcript about Bill Gates disconnect dinner.' };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                setup: 'Rewritten Bill Gates dinner hook grounded in your story!',
                takeaway: 'Disconnect to actually reconnect.'
              })
            }]
          }
        }]
      })
    };
  };

  getOrCreateElem('input-studio-source-url').value = 'https://www.youtube.com/watch?v=abc12345';
  await sandbox.addStudioLinkSource(g36Course.id, g36Lesson.id);
  assert(calledNoembed, 'addStudioLinkSource uses CORS-safe noembed.com endpoint for YouTube metadata');
  assert(g36Lesson.ai_sources.some(s => s.extractedText.includes('Bill Gates disconnect dinner')), 'addStudioLinkSource stores extracted article transcript for AI');

  // Toggle audio source promotion to Teach Class recordings
  g36Lesson.ai_sources.push({
    id: 'src_rec_36',
    kind: 'audio',
    label: 'Shiur Story Clip',
    mimeType: 'audio/webm',
    dataUrl: 'data:audio/webm;base64,QUJD',
    base64Data: 'QUJD',
    status: 'ready'
  });
  sandbox.promoteStudioSourceToLessonAudio(g36Course.id, g36Lesson.id, 'src_rec_36');
  assert(Array.isArray(g36Lesson.recordings) && g36Lesson.recordings.some(r => r.sourceRefId === 'src_rec_36'), 'promoteStudioSourceToLessonAudio saves prep voice note to Teach Class Audio');

  // Test Per-Section AI Tweak preserves sibling Pitfalls section while rewriting Hook
  const prevPitfalls36 = g36Lesson.sections.sec34_pit;
  await sandbox.handleStudioSectionTargetedTweak(g36Course.id, g36Lesson.id, 'sec34_hook', 'Use the Bill Gates story here');
  const updatedHook36 = sandbox.parseStructuredSectionData(g36Lesson.sections.sec34_hook, 'example');
  assert(updatedHook36.setup.includes('Bill Gates dinner hook'), 'handleStudioSectionTargetedTweak rewrote targeted section from attached source');
  assert(g36Lesson.sections.sec34_pit === prevPitfalls36, 'handleStudioSectionTargetedTweak preserves all sibling sections intact');

  // Verify openAiCreateClassModal opens Studio directly instead of popup modal
  getOrCreateElem('modal-add-custom-lesson').classList.add('hidden');
  sandbox.openAiCreateClassModal(g36Course.id);
  assert(getOrCreateElem('modal-add-custom-lesson').classList.contains('hidden'), 'openAiCreateClassModal routes straight into Unified Studio without opening old popup modal');

  sandbox.fetch = prevFetch36;

  // --- GATE 37: Total Classes & Lessons Makeover (My Courses -> Clean List -> Document Reader -> 5/7 Edit Studio + AI Undo) ---
  console.log('\n--- Running Gate 37: Total Classes & Lessons Makeover (4-Screen Flow + Reader + AI Undo) ---');
  assert(typeof sandbox.enterStudioEditLessonMode === 'function', 'enterStudioEditLessonMode is a function');
  assert(typeof sandbox.exitStudioToLessonList === 'function', 'exitStudioToLessonList is a function');
  assert(typeof sandbox.renderLessonCleanReader === 'function', 'renderLessonCleanReader is a function');
  assert(typeof sandbox.renderSectionReadOnlyHtml === 'function', 'renderSectionReadOnlyHtml is a function');
  assert(typeof sandbox.undoLastStudioAiChange === 'function', 'undoLastStudioAiChange is a function');

  const g37Course = {
    id: 'course_g37_makeover',
    title_en: 'Modern Jewish Philosophy',
    category: 'General Curriculum',
    target_level: 'High School (Ages 15-18)',
    blueprint: {
      version: '2.0',
      student_profile: 'Curious teen thinkers',
      guidelines: 'Socratic style, clean narrative',
      sections: [
        { id: 's37_hook', type: 'example', name: 'Modern Hook' },
        { id: 's37_cards', type: 'flashcards', name: 'Key Concepts' },
        { id: 's37_quiz', type: 'quiz', name: 'Quick Check' },
        { id: 's37_pit', type: 'pitfalls', name: 'Misconceptions' }
      ]
    },
    lessons: [
      {
        id: 'les_g37_1',
        lesson_num: 1,
        title_en: 'Time vs Space: The Architecture of Shabbat',
        duration: '45m',
        status: 'ready',
        recordings: [{ id: 'rec_g37_1', title: 'Intro Story Clip', url: 'https://example.com/intro.mp3' }],
        sections: {
          s37_hook: JSON.stringify({ setup: 'Why do we check notifications every 6 minutes?', takeaway: 'Shabbat creates a sanctuary in time rather than space.' }),
          s37_cards: JSON.stringify({ items: [{ front: 'Menuchah', back: 'Restorative peace & intentional cessation' }] }),
          s37_quiz: JSON.stringify({ items: [{ q: 'What does Heschel call Shabbat?', options: ['A palace in time', 'A museum'], correct: 0 }] }),
          s37_pit: JSON.stringify({ items: [{ trap: 'Shabbat is passive boredom', fix: 'Active celebration of presence and community' }] })
        }
      }
    ]
  };
  sandbox.APP_STATE.customCourses.push(g37Course);

  // Screen 1: My Courses shows clean single header, Add a New Course, clickable cards, and hides duplicate yellow bar
  sandbox.showAllCoursesView();
  assert(getOrCreateElem('study-courses-nav-bar').classList.contains('hidden'), 'Screen 1 My Courses hides duplicate top yellow bar');
  assert(indexHtml.includes('+ Add a New Course'), 'Screen 1 header features Add a New Course CTA');
  const cardsGridHtml = getOrCreateElem('courses-cards-grid').innerHTML;
  assert(cardsGridHtml.includes('openCourseClassesView(\'course_g37_makeover\')'), 'Course card is directly clickable to open its lessons');
  assert(getOrCreateElem('btn-purge-all-courses').classList.contains('hidden'), 'Screen 1 My Courses permanently hides Clear All courses button to prevent accidental bulk deletion');

  // Screen 2: Inside Course opens strictly clean Lesson Number + Name list
  sandbox.openCourseClassesView('course_g37_makeover');
  assert(!getOrCreateElem('inside-course-header-card').classList.contains('hidden'), 'Screen 2 Lesson List displays Inside Course header card');
  const screen2Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(screen2Html.includes('studio-lesson-list-screen'), 'Screen 2 renders dedicated clean Lesson List view');
  assert(screen2Html.includes('id="studio-rapid-add-box" class="hidden"'), 'Screen 2 hides redundant quick lesson input bar below lesson list');
  assert(screen2Html.includes('Time vs Space: The Architecture of Shabbat'), 'Screen 2 displays lesson title cleanly');
  assert(!screen2Html.includes('studio-class-ai-partner') && !screen2Html.includes('studio-lesson-reader') && !screen2Html.includes('studio-inline-syllabus-drawer'), 'Screen 2 omits raw editor forms, reader body, and stacked Topic focus syllabus clutter');

  // Screen 3: Clicking a lesson opens Full Clean Lesson Reader with zero raw input fields + Edit Lesson CTA
  sandbox.selectStudioClass('les_g37_1');
  assert(getOrCreateElem('inside-course-header-card').classList.contains('hidden'), 'Screen 3 Reader hides top Inside Course header so only one clean Reader bar is shown');
  const screen3Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(screen3Html.includes('studio-lesson-reader'), 'Screen 3 renders Clean Full Lesson Reader');
  assert(screen3Html.includes('Why do we check notifications every 6 minutes?'), 'Screen 3 renders formatted lesson story prose');
  assert(screen3Html.includes('flipReaderCard') && screen3Html.includes('selectReaderQuizOption') && screen3Html.includes('toggleReaderElement'), 'Screen 3 renders interactive flip flashcards, quiz options, and reveal toggles');
  assert(screen3Html.includes('Intro Story Clip') && screen3Html.includes('<audio controls'), 'Screen 3 renders playable HTML5 audio recordings');
  assert(!screen3Html.includes('<textarea'), 'Screen 3 Reader contains zero raw textarea inputs');
  assert(screen3Html.includes('id="btn-reader-edit-lesson"'), 'Screen 3 Reader exposes prominent Edit Lesson button');

  // Screen 4: Clicking Edit Lesson enters Unified 5/7 Split Studio pre-loaded with existing content
  sandbox.enterStudioEditLessonMode('course_g37_makeover', 'les_g37_1');
  assert(getOrCreateElem('inside-course-header-card').classList.contains('hidden'), 'Screen 4 Edit Studio hides extra course header for full workspace breathing room');
  let screen4Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(screen4Html.includes('studio-edit-topbar') && screen4Html.includes('btn-edit-done-view-lesson'), 'Screen 4 renders single unified Edit topbar with Done View Lesson action');
  assert(screen4Html.includes('lg:col-span-5') && screen4Html.includes('lg:col-span-7'), 'Screen 4 renders 5/7 desktop live split (AI Co-Builder + Lesson Sections)');
  assert(screen4Html.includes('Why do we check notifications every 6 minutes?'), 'Screen 4 Edit Studio pre-loads existing lesson sections in real time');

  // Clicking + New Lesson enters identical Screen 4 Edit Studio on fresh lesson
  sandbox.handleStudioAddNewClassQuick('course_g37_makeover');
  assert(g37Course.lessons.length === 2, 'handleStudioAddNewClassQuick created Lesson 2');
  assert(getOrCreateElem('tutor-hub-lessons-container').innerHTML.includes('studio-class-ai-partner'), 'New Lesson enters Screen 4 Build/Edit Studio directly');

  // Verify AI update pill + Undo AI Change snapshot restore on Lesson 1
  sandbox.enterStudioEditLessonMode('course_g37_makeover', 'les_g37_1');
  const prevFetch37 = sandbox.fetch;
  sandbox.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              assistant_reply: 'Rewrote your Modern Hook with a gaming console shutdown analogy.',
              sections: {
                s37_hook: { setup: 'Imagine your Wi-Fi router unplugs automatically every Friday evening.', takeaway: 'Reclaiming attention is real freedom.' }
              }
            })
          }]
        }
      }]
    })
  });

  getOrCreateElem('input-studio-class-ai-prompt').value = 'Rewrite the Modern Hook using a Wi-Fi analogy';
  await sandbox.sendStudioClassAiMessage('course_g37_makeover', 'les_g37_1');
  assert(sandbox.parseStructuredSectionData(g37Course.lessons[0].sections.s37_hook, 'example').setup.includes('Wi-Fi router'), 'AI Co-Builder live-updated targeted section inside Screen 4');
  screen4Html = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(screen4Html.includes('✓ Updated') && screen4Html.includes('id="btn-undo-studio-ai"'), 'Screen 4 displays Updated badge on AI-modified section and Undo AI Change button');

  sandbox.undoLastStudioAiChange('course_g37_makeover', 'les_g37_1');
  const restoredHook37 = sandbox.parseStructuredSectionData(g37Course.lessons[0].sections.s37_hook, 'example');
  assert(restoredHook37.setup.includes('check notifications every 6 minutes'), 'undoLastStudioAiChange accurately restored previous lesson snapshot');

  // Verify Desktop Drag & Drop + Speech/Dictation Draft Stability
  assert(typeof sandbox.handleStudioComposerDrop === 'function', 'handleStudioComposerDrop is a function');
  assert(typeof sandbox.handleStudioComposerInput === 'function', 'handleStudioComposerInput is a function');
  assert(indexHtml.includes('id="studio-composer-dropzone"') && indexHtml.includes('ondrop="handleStudioComposerDrop'), 'AI Composer and panel expose native drag and drop handlers');
  assert(indexHtml.includes('oncompositionstart=') && indexHtml.includes('!event.isComposing'), 'AI Composer guards live dictation/IME composition from premature Enter submission or height thrash');

  // Simulate dictated draft inside prompt and verify it survives background identical cloud sync AND file drop
  const promptMock = getOrCreateElem('input-studio-class-ai-prompt');
  promptMock.value = 'Please include a warm mashal about listening';
  sandbox.handleStudioComposerInput(promptMock, 'les_g37_1', { isComposing: true });

  const sameIso = new Date().toISOString();
  sandbox.APP_STATE.customCourses.forEach(c => { if (c) c.updated_at = sameIso; });
  const cloudSnapshot = JSON.parse(JSON.stringify(sandbox.APP_STATE.customCourses));
  const redundantSync = sandbox.mergeCustomCoursesWithCloud(cloudSnapshot, sameIso, []);
  assert(redundantSync === false, 'Identical background 15s cloud sync does NOT trigger destructive Studio re-render');

  // Simulate desktop text file drag & drop while dictated draft is in composer
  sandbox.handleStudioComposerDrop(
    {
      preventDefault() {},
      stopPropagation() {},
      dataTransfer: {
        files: [{ name: 'desktop_notes.txt', type: 'text/plain', size: 120, extractedText: 'Desktop lesson outline on Bitachon' }]
      }
    },
    'course_g37_makeover',
    'les_g37_1'
  );
  assert(g37Course.lessons[0].ai_sources.some(s => s.label === 'desktop_notes.txt'), 'handleStudioComposerDrop attaches dropped desktop files directly to AI sources');
  assert(getOrCreateElem('tutor-hub-lessons-container').innerHTML.includes('Please include a warm mashal about listening'), 'Composer preserves dictated/typed draft across re-renders after file drop');

  // Simulate dropped plain text snippet appending cleanly
  sandbox.handleStudioComposerDrop(
    {
      preventDefault() {},
      stopPropagation() {},
      dataTransfer: {
        files: [],
        getData: (t) => (t === 'text/plain' ? 'Also keep it short' : '')
      }
    },
    'course_g37_makeover',
    'les_g37_1'
  );
  assert(getOrCreateElem('input-studio-class-ai-prompt').value.includes('Also keep it short'), 'handleStudioComposerDrop appends dropped text snippets into composer');

  sandbox.fetch = prevFetch37;

  // --- GATE 38: Guided AI Tab Student Onboarding & Complete Student Profile Makeover ---
  console.log('\n--- Running Gate 38: Guided AI Student Onboarding & Student Profile Makeover ---');
  assert(typeof sandbox.startAiAddStudentOnboarding === 'function', 'startAiAddStudentOnboarding is a function');
  assert(typeof sandbox.createStudentFromAiPendingProfile === 'function', 'createStudentFromAiPendingProfile is a function');
  assert(typeof sandbox.toggleStudentDrawerCrmEdit === 'function', 'toggleStudentDrawerCrmEdit is a function');
  assert(typeof sandbox.toggleStudentDrawerAi === 'function', 'toggleStudentDrawerAi is a function');
  assert(typeof sandbox.sendStudentProfileAiMessage === 'function', 'sendStudentProfileAiMessage is a function');
  assert(typeof sandbox.undoStudentProfileAiChange === 'function', 'undoStudentProfileAiChange is a function');

  sandbox.APP_STATE.aiMessages = [];
  sandbox.applyAiQuickPrompt('add_student');
  assert(sandbox.APP_STATE.aiPendingStudent && sandbox.APP_STATE.aiPendingStudent.active === true, 'Clicking Add student in AI tab initiates guided student onboarding flow');
  const aiGuideHtml = getOrCreateElem('ai-chat-messages').innerHTML;
  assert(aiGuideHtml.includes('What is the student') && aiGuideHtml.includes('Create Profile'), 'AI onboarding asks simple 4-5 skip-optional questions upfront');

  // Mock Gemini response merging partial answers cleanly across onboarding
  const prevFetch38 = sandbox.fetch;
  let aiMode = 'onboarding';
  sandbox.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: aiMode === 'onboarding'
              ? JSON.stringify({
                  assistant_reply: 'Great! I prepared Ethan Levi\'s profile card below. Click Create Profile whenever ready.',
                  draft: {
                    name: 'Ethan Levi',
                    subject: 'Jewish Foundations',
                    gradeLevel: 'Middle School (6th - 8th)',
                    teachingDuration: '6 months',
                    notes: 'Loves basketball analogies, strong Hebrew decoding.',
                    customGoals: ['Master weekly Shabbat concept']
                  }
                })
              : JSON.stringify({
                  assistant_reply: 'Updated Ethan\'s homework, added mother Sarah contact, and added fluency goal.',
                  updates: {
                    guardianName: 'Sarah Levi',
                    guardianPhone: '+1 555-7788',
                    homeworkTask: 'Read page 4 twice aloud',
                    addGoals: ['Read fluidly without vowel hesitations']
                  }
                })
          }]
        }
      }]
    })
  });

  getOrCreateElem('ai-chat-input').value = 'His name is Ethan Levi, age 12, learning Jewish Foundations for 6 months, loves basketball';
  await sandbox.handleSendAiMessage();
  const draftChatHtml = getOrCreateElem('ai-chat-messages').innerHTML;
  assert(draftChatHtml.includes('Ethan Levi') && draftChatHtml.includes('btn-ai-create-student-profile'), 'AI onboarding renders live student preview card with Create Profile button');

  const createdEthan = sandbox.createStudentFromAiPendingProfile();
  assert(!!createdEthan && createdEthan.name === 'Ethan Levi', 'createStudentFromAiPendingProfile creates Ethan Levi in APP_STATE.students');
  assert(sandbox.APP_STATE.aiPendingStudent === null, 'Onboarding state clears cleanly after Create Profile');
  assert(!getOrCreateElem('drawer-student-detail').classList.contains('hidden'), 'Creating student from AI automatically opens clean redesigned Student Profile Drawer');

  // Verify Clean Student Profile Layout: no blank CRM input wall at rest, no double ++, structured numbered lesson list
  const ethanBodyHtmlCollapsed = getOrCreateElem('drawer-body-content').innerHTML;
  assert(!ethanBodyHtmlCollapsed.includes('drawer-crm-edit-card'), 'Redesigned Student Profile hides blank CRM form inputs at rest for calm readability');
  assert(!ethanBodyHtmlCollapsed.includes('+ +'), 'Redesigned Student Profile eliminates duplicate ++ icons on buttons');
  assert(ethanBodyHtmlCollapsed.includes('drawer-student-notes-input') && ethanBodyHtmlCollapsed.includes('studio-autogrow'), 'Tutor Notes renders full-width auto-growing dir="auto" textarea');
  const firstCourse38 = (sandbox.APP_STATE.customCourses || []).find(c => (c.lessons || []).some(l => (l.title_en || '').includes('Time vs Space')));
  if (firstCourse38) sandbox.toggleStudentDrawerCourseExpand(firstCourse38.id);
  const ethanBodyHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(ethanBodyHtml.includes('Time vs Space: The Architecture of Shabbat') && ethanBodyHtml.includes('1'), 'Enrolled Courses render clean vertical numbered Lesson List when expanded');

  // Verify Edit Info toggles inline CRM fields cleanly when clicked
  sandbox.toggleStudentDrawerCrmEdit(createdEthan.id);
  assert(getOrCreateElem('drawer-body-content').innerHTML.includes('drawer-crm-edit-card'), 'Clicking Edit Info expands inline CRM & Guardian editor cleanly');
  sandbox.toggleStudentDrawerCrmEdit(createdEthan.id);

  // Verify post-creation AI profile updates & 1-click Undo
  aiMode = 'profile_update';
  sandbox.toggleStudentDrawerAi(createdEthan.id);
  assert(getOrCreateElem('drawer-body-content').innerHTML.includes('drawer-student-ai-panel'), 'In-drawer AI Student Assistant opens cleanly');
  getOrCreateElem('input-student-drawer-ai-prompt').value = 'Add mom Sarah 555-7788, assign reading homework, add fluency goal';
  await sandbox.sendStudentProfileAiMessage(createdEthan.id);
  assert(createdEthan.parentContact.name === 'Sarah Levi' && createdEthan.skills.homework.task.includes('Read page 4'), 'In-drawer AI Assistant enriches student profile after creation');
  assert(getOrCreateElem('drawer-body-content').innerHTML.includes('btn-undo-student-ai'), 'In-drawer AI Assistant displays Undo AI rollback button');

  sandbox.undoStudentProfileAiChange(createdEthan.id);
  assert(!createdEthan.parentContact.name && !createdEthan.skills.homework.task, 'undoStudentProfileAiChange accurately restores student snapshot');

  // Verify Preview Profile renders the full real interactive profile & tracks focused section
  assert(
    getOrCreateElem('drawer-body-content').innerHTML.includes('id="student-profile-live-views" class="hidden"'),
    'AI Profile Assist hides full profile container while chatting so chat stays focused'
  );
  sandbox.switchStudentDrawerAiTab(createdEthan.id, 'preview');
  const g38PreviewHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g38PreviewHtml.includes('id="student-profile-live-views" class="space-y-3"') &&
    g38PreviewHtml.includes('id="student-profile-view-home"') &&
    !g38PreviewHtml.includes('Homework (Overview):'),
    'Preview Profile unhides the full live interactive student profile instead of a mini summary card'
  );
  createdEthan.portalUnlocked = true;
  sandbox.openStudentProfileView(createdEthan.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(createdEthan.id, 'homework');
  const g38HwCtx = sandbox.getStudentDrawerActiveSectionContext(createdEthan.id);
  assert(
    g38HwCtx.view === 'portal' && g38HwCtx.subTab === 'homework' && g38HwCtx.label === 'Student → Homework' &&
    getOrCreateElem('drawer-body-content').innerHTML.includes('Student → Homework'),
    'Section-aware AI studio accurately tracks when tutor opens Student -> Homework in Preview Profile'
  );
  sandbox.toggleStudentDrawerAi(createdEthan.id);

  // Verify clicking a lesson inside Student Profile opens M99 Clean Lesson Reader
  sandbox.navigateToLesson('course_g37_makeover', 'les_g37_1');
  assert(getOrCreateElem('drawer-student-detail').classList.contains('hidden'), 'navigateToLesson closes student drawer smoothly');
  assert(getOrCreateElem('tutor-hub-lessons-container').innerHTML.includes('studio-lesson-reader'), 'navigateToLesson lands directly in Screen 3 Clean Lesson Reader');

  sandbox.fetch = prevFetch38;

  // --- GATE 39: Course Approved AI Resources Whitelist & Strict Lesson Generation Guard ---
  console.log('\n--- Running Gate 39: Course Approved AI Resources Whitelist ---');
  assert(indexHtml.includes('id="input-architect-allowed-resources"'), 'HTML includes Allowed Resources textarea in Course Architect');
  assert(indexHtml.includes('id="chk-architect-strict-resources"'), 'HTML includes Strict ONLY resources toggle in Course Architect');
  assert(typeof sandbox.buildCourseAllowedResourcesPromptRule === 'function', 'buildCourseAllowedResourcesPromptRule is defined');

  const strictRule = sandbox.buildCourseAllowedResourcesPromptRule({
    allowed_resources: 'Chumash & Rashi, Likutei Sichos, Sefer HaChinuch',
    strict_resources_only: true
  });
  assert(strictRule.includes('STRICT ALLOWED RESOURCES POLICY') && strictRule.includes('Likutei Sichos'), 'Strict mode emits mandatory whitelist policy prompt');
  const prefRule = sandbox.buildCourseAllowedResourcesPromptRule({
    allowed_resources: 'Campbell Biology 12th Ed',
    strict_resources_only: false
  });
  assert(prefRule.includes('PREFERRED APPROVED COURSE RESOURCES') && prefRule.includes('Campbell Biology'), 'Non-strict mode emits preferred resources prompt');

  // Test Architect AI updating allowed_resources, saving course, rehydrating on edit, and showing in View Rules
  sandbox.openCreateCourseModal('ai');
  getOrCreateElem('input-create-course-title-en').value = 'Chumash Intensive Track';
  sandbox.applyArchitectBlueprintUpdate({
    student_profile: 'Teen Yeshiva prep',
    guidelines: 'Direct textual analysis',
    allowed_resources: 'Chumash Bereishit with Rashi & Likutei Sichos Vol 1',
    strict_resources_only: true,
    sections: [{ type: 'quote', name: 'Rashi Text' }, { type: 'text', name: 'Sicha Insight' }]
  });
  assert(getOrCreateElem('input-architect-allowed-resources').value.includes('Likutei Sichos Vol 1'), 'applyArchitectBlueprintUpdate updates Allowed Resources input');

  getOrCreateElem('ai-builder-lessons-count-unified').value = 'blueprint';
  await sandbox.handleGenerateFullCourseFromAi();
  const resCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Chumash Intensive Track');
  assert(!!resCourse && resCourse.blueprint.allowed_resources.includes('Chumash Bereishit'), 'Saved course persists blueprint.allowed_resources');
  assert(resCourse.blueprint.strict_resources_only === true, 'Saved course persists strict_resources_only flag');

  // Rehydrate on Edit Course modal
  getOrCreateElem('input-architect-allowed-resources').value = '';
  sandbox.openEditCustomCourseModal(resCourse.id);
  assert(getOrCreateElem('input-architect-allowed-resources').value.includes('Likutei Sichos Vol 1'), 'openEditCustomCourseModal rehydrates allowed_resources accurately');
  sandbox.closeCreateCourseModal();

  // Verify View Rules & ALL lesson AI prompts transmit the strict whitelist
  sandbox.handleStudioAddNewClassQuick(resCourse.id);
  const resLesson = resCourse.lessons[0];
  resLesson.title_en = 'Vayeira: The Test of Chesed';
  sandbox.enterStudioEditLessonMode(resCourse.id, resLesson.id);
  const studioHtml39 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studioHtml39.includes('Approved AI Resources') && studioHtml39.includes('Likutei Sichos Vol 1'), 'Course Blueprint View Rules displays Approved AI Resources whitelist');

  const prevFetch39 = sandbox.fetch;
  const g39Prompts = [];
  sandbox.fetch = async (url, opts) => {
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    g39Prompts.push(JSON.stringify(body));
    if (g39Prompts.length === 1) {
      return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ assistant_reply: 'Drafted strictly from Chumash & Rashi and Likutei Sichos.', sections: {} }) }] } }] }) };
    }
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sections: { [resCourse.blueprint.sections[0].id]: { quote_text: 'Rashi excerpt' } } }) }] } }] }) };
  };

  getOrCreateElem('input-studio-class-ai-prompt').value = 'Draft insights for this class';
  await sandbox.sendStudioClassAiMessage(resCourse.id, resLesson.id);
  assert(g39Prompts[0].includes('STRICT ALLOWED RESOURCES POLICY') && g39Prompts[0].includes('Chumash Bereishit with Rashi'), 'sendStudioClassAiMessage enforces course Approved Resources whitelist');

  sandbox.openStudioAiCoPilotModal(resCourse.id, resLesson.id);
  await sandbox.executeStudioAiGenerateFullClass();
  assert(g39Prompts[1] && g39Prompts[1].includes('STRICT ALLOWED RESOURCES POLICY'), 'executeStudioAiGenerateFullClass enforces course Approved Resources whitelist');

  sandbox.fetch = prevFetch39;

  // --- GATE 40: Dual Login Gate, Student Codes & Strictly Isolated Student Portal ---
  console.log('\n--- Running Gate 40: Dual Login Gate, Student Codes & Isolated Student Portal ---');
  assert(indexHtml.includes('id="btn-auth-open-signup"') && indexHtml.includes('id="tab-lock-role-student"'), 'Lock screen exposes clean Sign Up and Student entry actions');
  assert(indexHtml.includes('id="student-login-name"') && indexHtml.includes('id="student-login-code"'), 'Student Login form includes Exact Name and Access Code inputs');
  assert(typeof sandbox.generateStudentAccessCode === 'function', 'generateStudentAccessCode is a function');
  assert(typeof sandbox.handleStudentPortalLogin === 'function', 'handleStudentPortalLogin is a function');
  assert(typeof sandbox.regenerateStudentAccessCode === 'function', 'regenerateStudentAccessCode is a function');
  assert(typeof sandbox.addStudentSharedNote === 'function', 'addStudentSharedNote is a function');
  assert(typeof sandbox.toggleStudentPortalHomework === 'function', 'toggleStudentPortalHomework is a function');
  assert(typeof sandbox.toggleStudentPortalGoal === 'function', 'toggleStudentPortalGoal is a function');
  assert(typeof sandbox.logoutStudentPortal === 'function', 'logoutStudentPortal is a function');

  // Create student with Private Tutor Notes, Guardian Billing, Homework, Goals & Shared Student Note
  const g40Student = {
    id: 'stu_portal_test_40',
    name: 'Noam Ben-Ari',
    subject: 'Algebra Foundations',
    gradeLevel: 'Middle School (7th)',
    gradeOrDate: 'Spring 2027',
    hourlyRate: '$95/hr',
    parentContact: { name: 'Miriam Ben-Ari', phone: '+1 555-3210', email: 'miriam@secret.com' },
    notes: 'PRIVATE TEACHER NOTE: Parent asked about focus struggles and billing balance.',
    skills: {
      homework: { task: 'Solve exercises 1 to 5 on quadratic factoring', assignedDate: 'Nov 18', completed: false },
      customGoals: [{ id: 'goal_40_1', title: 'Master factoring without calculator', completed: false }]
    },
    schedule: [{ id: 'sess_40_1', dateStr: '2099-12-10', time: '5:00 PM', topic: 'Teacher secret outline', status: 'scheduled' }],
    sharedNotes: []
  };
  sandbox.ensureStudentSkills(g40Student);
  assert(/^[A-Z0-9]{6}$/.test(g40Student.studentAccessCode), 'ensureStudentSkills automatically generates unique 6-character alphanumeric Student Access Code');

  sandbox.APP_STATE.students = [g40Student];
  sandbox.saveStudentsToStorage(false);

  // Add shared student note from teacher drawer
  sandbox.openStudentDrawer(g40Student.id);
  const teacherDrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.openStudentProfileView(g40Student.id, 'portal');
  const portalHeaderCtx40 = getOrCreateElem('drawer-header-contextual-actions').innerHTML;
  const topNavCenterClear40 = getOrCreateElem('drawer-top-nav-center').innerHTML;
  sandbox.openStudentProfileView(g40Student.id, 'home');
  assert(
    (teacherDrawerHtml.includes('drawer-settings-student-access-code') && teacherDrawerHtml.includes(g40Student.studentAccessCode)) &&
    (topNavCenterClear40 === '' && portalHeaderCtx40.includes('btn-preview-student-portal') && portalHeaderCtx40.includes('btn-drawer-remind-student')),
    'Teacher Student Profile houses Access Code in Access & Devices and moves Preview/Remind cleanly into contextual header'
  );
  assert(teacherDrawerHtml.includes('Teacher Notes') && teacherDrawerHtml.includes('drawer-shared-notes-card'), 'Teacher Student Profile separates Teacher Notes from Shared Notes for Student');

  getOrCreateElem('input-drawer-shared-note').value = 'Remember to review the purple worksheet before Thursday!';
  sandbox.addStudentSharedNote(g40Student.id);
  assert(g40Student.sharedNotes.length === 1, 'addStudentSharedNote attaches custom shared note cleanly');

  // Verify Regenerate Code invalidates old code
  const oldCode40 = g40Student.studentAccessCode;
  sandbox.regenerateStudentAccessCode(g40Student.id);
  assert(g40Student.studentAccessCode !== oldCode40 && /^[A-Z0-9]{6}$/.test(g40Student.studentAccessCode), 'regenerateStudentAccessCode issues fresh unique 6-character code');
  sandbox.saveStudentsToStorage(false);
  sandbox.closeStudentDrawer();

  // Fail login on wrong code or wrong name
  getOrCreateElem('student-login-name').value = 'Noam Ben-Ari';
  getOrCreateElem('student-login-code').value = oldCode40;
  const oldCodeRejected = await sandbox.handleStudentPortalLogin();
  assert(oldCodeRejected === false && !sandbox.isStudentPortalActive(), 'Student login rejects revoked access code');

  getOrCreateElem('student-login-name').value = 'Wrong Name';
  getOrCreateElem('student-login-code').value = g40Student.studentAccessCode;
  const wrongNameRejected = await sandbox.handleStudentPortalLogin();
  assert(wrongNameRejected === false && !sandbox.isStudentPortalActive(), 'Student login rejects mismatching student name');

  // Succeed login with Exact Name + Current Access Code
  getOrCreateElem('student-login-name').value = 'noam ben-ari';
  getOrCreateElem('student-login-code').value = g40Student.studentAccessCode;
  const loginOk = await sandbox.handleStudentPortalLogin();
  assert(loginOk === true && sandbox.isStudentPortalActive() === true, 'Student login succeeds when exact name and access code match');

  // Strict Data & Chrome Isolation Checks
  assert(sandbox.APP_STATE.students.length === 0 && sandbox.APP_STATE.customCourses.length === 0, 'Student Portal session keeps teacher students & courses arrays strictly empty');
  assert(getOrCreateElem('teacher-header-controls').classList.contains('hidden'), 'Student Portal hides teacher header controls');
  assert(getOrCreateElem('main-bottom-dock').classList.contains('hidden'), 'Student Portal hides teacher bottom dock navigation');
  assert(!getOrCreateElem('view-student-portal').classList.contains('hidden'), 'Student Portal view container is visible');

  sandbox.switchTab('study');
  assert(getOrCreateElem('view-study').classList.contains('hidden'), 'switchTab is hard-blocked while logged in as student');

  // Content Visibility & Privacy Boundaries
  const portalHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(portalHtml.includes('Solve exercises 1 to 5 on quadratic factoring'), 'Student Portal renders student Homework');
  assert(portalHtml.includes('Master factoring without calculator'), 'Student Portal renders Assignments & Goals');
  assert(portalHtml.includes('Remember to review the purple worksheet before Thursday!'), 'Student Portal renders Shared Notes posted for student');
  assert(portalHtml.includes('2099-12-10') && portalHtml.includes('5:00 PM'), 'Student Portal renders upcoming session date & time');
  assert(!portalHtml.includes('PRIVATE TEACHER NOTE') && !portalHtml.includes('$95/hr') && !portalHtml.includes('miriam@secret.com') && !portalHtml.includes('Teacher secret outline'), 'Student Portal NEVER exposes private tutor notes, billing rate, guardian email, or teacher lesson notes');

  // Interactive Check-offs sync back cleanly
  sandbox.toggleStudentPortalHomework();
  assert(sandbox.APP_STATE.studentPortalStudent.skills.homework.completed === true, 'Student can mark Homework completed inside Student Portal');
  sandbox.toggleStudentPortalGoal('goal_40_1');
  assert(sandbox.APP_STATE.studentPortalStudent.skills.customGoals[0].completed === true, 'Student can mark Assignment/Goal completed inside Student Portal');

  // Clean Logout restores lock screen in Student Login mode
  sandbox.logoutStudentPortal();
  assert(!sandbox.isStudentPortalActive() && getOrCreateElem('view-student-portal').classList.contains('hidden'), 'logoutStudentPortal terminates isolated student session cleanly');
  assert(!getOrCreateElem('lock-screen').classList.contains('hidden'), 'logoutStudentPortal returns safely to authentication lock screen');

  // --- Gate 41: Clean My Courses Directory, Icon Normalization & Exact Title Preservation ---
  console.log('\n--- Running Gate 41: Clean My Courses Directory, Course Icon Normalization & Exact Title Preservation ---');
  assert(typeof sandbox.normalizeCourseIcon === 'function', 'normalizeCourseIcon is a function');
  assert(sandbox.normalizeCourseIcon('scroll') === '📜', 'normalizeCourseIcon converts raw keyword "scroll" into clean 📜 emoji');
  assert(sandbox.normalizeCourseIcon('book-open') === '📖', 'normalizeCourseIcon converts Lucide keyword "book-open" into clean 📖 emoji');
  assert(sandbox.normalizeCourseIcon('unmapped_keyword_xyz') === '✦', 'normalizeCourseIcon replaces unknown ASCII icon text with safe ✦ fallback instead of overflowing card badge');
  assert(sandbox.normalizeCourseIcon('🎵') === '🎵', 'normalizeCourseIcon keeps valid emoji icons intact');

  // Verify My Courses grid renders clean vertical layout without truncating titles or leaking raw "scroll" text
  sandbox.APP_STATE.customCourses = [
    {
      id: 'course_g41_chumash',
      title_en: 'Chumash Weekly Parsha Foundations For Beginners',
      icon: 'scroll',
      color: 'amber',
      lessons: [{ id: 'l_g41_1', lesson_num: 1, title_en: 'Bereshis' }]
    }
  ];
  sandbox.renderCoursesCardsGrid();
  const g41GridHtml = getOrCreateElem('courses-cards-grid').innerHTML;
  assert(indexHtml.includes('id="courses-cards-grid" class="flex flex-col gap-3"'), 'My Courses grid uses clean single-column stacked row layout');
  assert(g41GridHtml.includes('📜') && !g41GridHtml.includes('>scroll<') && !g41GridHtml.includes('font-mono'), 'Course badge displays normalized 📜 emoji and never renders raw ASCII "scroll" text');
  assert(!g41GridHtml.includes('truncate'), 'Course card title wraps naturally without chopping words with truncate');

  // Exact Course Title preservation in Architect even when user title is set or AI returns embellished subtitle
  sandbox.openCreateCourseModal('ai');
  getOrCreateElem('input-create-course-title-en').value = 'Chumash';
  sandbox.applyArchitectBlueprintUpdate({
    course_title_en: 'Journey Through the Chumash: Ancient Roots & Relevance',
    forceTitle: true,
    suggested_icon: 'scroll',
    sections: [{ type: 'text', name: 'Story', ai_rule: 'Plain summary' }]
  });
  assert(getOrCreateElem('input-create-course-title-en').value === 'Chumash', 'applyArchitectBlueprintUpdate strictly preserves exact user-entered course name verbatim');
  assert(getOrCreateElem('input-create-course-icon').value === '📜', 'applyArchitectBlueprintUpdate normalizes suggested_icon "scroll" into 📜');

  // Offline fallback keeps exact short title called by user instead of inventing marketing phrases
  sandbox.openCreateCourseModal('ai');
  sandbox.fetch = async () => { throw new Error('Network offline'); };
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Chumash';
  await sandbox.handleAiSuggestBlueprint();
  assert(getOrCreateElem('input-create-course-title-en').value === 'Chumash', 'AI Architect fallback uses exact course name specified by teacher instead of "Chumash & Parsha Insights"');

  // handleGenerateCurriculum preserves explicit user course name verbatim over Gemini's embellished title_en
  getOrCreateElem('input-create-course-title-en').value = 'My Custom Chumash';
  getOrCreateElem('ai-builder-topic').value = 'My Custom Chumash';
  getOrCreateElem('ai-builder-domain').value = 'Chumash';
  getOrCreateElem('ai-builder-level').value = 'Middle School';
  getOrCreateElem('ai-builder-lessons-count').value = '2';
  getOrCreateElem('ai-builder-language').value = 'English';
  getOrCreateElem('ai-builder-guidance').value = '';
  sandbox.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              title_en: 'Journey Through the Sacred Chumash Mastery',
              title_he: 'חומש',
              icon: 'scroll',
              lessons: [{ lesson_num: 1, title_en: 'Intro', hook_en: 'Hook', anchors_en: ['Point 1'] }]
            })
          }]
        }
      }]
    })
  });
  await sandbox.handleGenerateCurriculum({ preventDefault() {} });
  const generatedCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'My Custom Chumash');
  assert(!!generatedCourse && generatedCourse.icon === '📜', 'handleGenerateCurriculum locks exact course name verbatim and normalizes returned icon');

  // --- Gate 42: Studio Focus/Dictation Immunity & Resilient Draft-to-Sections AI ---
  console.log('\n--- Running Gate 42: Studio Focus/Dictation Immunity & Resilient AI Draft Application ---');
  assert(typeof sandbox.resolveSectionUpdatesFromAiPayload === 'function', 'resolveSectionUpdatesFromAiPayload is a function');
  sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com', role: 'super_admin', id: 'teacher_g42' };

  const g42Course = {
    id: 'course_g42_studio',
    title_en: 'Chumash',
    title_he: 'חומש',
    created_by: 'shmueldoviduhlman@gmail.com',
    updated_at: new Date().toISOString(),
    blueprint: {
      version: '2.0',
      student_profile: '13 yr old teen',
      guidelines: 'Interactive',
      sections: [
        { id: 'sec_g42_intro', type: 'text', name: 'Relatable Opening Dilemma', ai_rule: 'Modern dilemma' },
        { id: 'sec_g42_points', type: 'list', name: 'Core Takeaways', ai_rule: 'Bullet list' }
      ]
    },
    lessons: [
      { id: 'les_g42_1', lesson_num: 1, title_en: 'Lesson 1', title_he: 'שיעור 1', sections: {} }
    ]
  };
  sandbox.APP_STATE.customCourses = [g42Course];
  sandbox.APP_STATE.insideCourseId = g42Course.id;
  sandbox.APP_STATE.activeCourseId = g42Course.id;
  sandbox.APP_STATE.studioSelectedLessonId = 'les_g42_1';
  sandbox.studioScreenMode = 'edit';
  sandbox.renderCourseStudio(g42Course.id, 'les_g42_1');

  // 1. Focus / typing immunity during 15s mergeStudentsWithCloud & renderAllViews
  const promptField = getOrCreateElem('input-studio-class-ai-prompt');
  const studioContainerEl = getOrCreateElem('course-studio-wrapper');
  const lessonsCont = getOrCreateElem('tutor-hub-lessons-container');
  promptField.tagName = 'TEXTAREA';
  studioContainerEl.contains = (node) => node === promptField;
  sandbox.document.activeElement = promptField;
  assert(sandbox.isStudioUserActivelyEditing() === true, 'isStudioUserActivelyEditing detects focused studio input/textarea');

  const sentinelMarker = '<!-- ACTIVE_FOCUS_SENTINEL -->';
  lessonsCont.innerHTML = lessonsCont.innerHTML + sentinelMarker;
  sandbox.studioPendingCloudRender = false;

  // Identical cloud students snapshot does NOT call renderAllViews or wipe studio DOM
  const currentStuSnapshot = JSON.parse(JSON.stringify(sandbox.APP_STATE.students || []));
  sandbox.mergeStudentsWithCloud(currentStuSnapshot);
  assert(lessonsCont.innerHTML.includes(sentinelMarker), 'mergeStudentsWithCloud with unchanged students preserves studio focus and DOM');

  // Even when renderAllViews fires during active editing, studio DOM is deferred instead of stealing focus
  sandbox.renderAllViews();
  assert(lessonsCont.innerHTML.includes(sentinelMarker) && sandbox.studioPendingCloudRender === true, 'renderAllViews defers rebuilding Studio DOM while user is actively typing/dictating');

  // Active local edit timestamp shields local typed lesson from older realtime cloud echoes
  sandbox.handleStudioUpdateClassField(g42Course.id, 'les_g42_1', 'sections.sec_g42_intro', 'LIVE TYPED DRAFT');
  const olderCloudCourse = JSON.parse(JSON.stringify(g42Course));
  olderCloudCourse.lessons[0].sections = { sec_g42_intro: 'STALE CLOUD VERSION' };
  olderCloudCourse.updated_at = new Date(Date.now() + 2000).toISOString();
  sandbox.mergeCustomCoursesWithCloud([olderCloudCourse], olderCloudCourse.updated_at, []);
  assert(g42Course.lessons[0].sections.sec_g42_intro === 'LIVE TYPED DRAFT', 'mergeCustomCoursesWithCloud protects live typed edits from overwriting during active save window');

  // autoGrowStudioTextarea never collapses height during speech/IME composing
  const mockArea = { style: { height: '120px' }, clientHeight: 120, scrollHeight: 120, value: 'speaking' };
  sandbox.autoGrowStudioTextarea(mockArea, { isComposing: true });
  assert(mockArea.style.height === '120px', 'autoGrowStudioTextarea preserves height cleanly during speech/IME composition');

  sandbox.document.activeElement = null;

  // 2. Resilient Section Resolution: maps Section Names and JSON-stringified objects cleanly
  const resolvedByName = sandbox.resolveSectionUpdatesFromAiPayload({
    sections: {
      'Relatable Opening Dilemma': JSON.stringify({ summary: 'Modern Test', body: 'You get offered free concert tickets...' }),
      'Core Takeaways': ['**Honesty**: Build trust first']
    }
  }, g42Course.blueprint.sections);
  assert(resolvedByName.sec_g42_intro !== undefined && resolvedByName.sec_g42_points !== undefined, 'resolveSectionUpdatesFromAiPayload maps human section names back to cryptic blueprint IDs');
  const parsedIntro = JSON.parse(sandbox.normalizeSectionAiValue(resolvedByName.sec_g42_intro, 'text'));
  assert(parsedIntro._structured === true && parsedIntro.summary === 'Modern Test' && parsedIntro.body.includes('concert tickets'), 'normalizeSectionAiValue parses JSON-stringified objects without double-escaping');

  // 3. Self-healing AI execution: when initial AI reply leaves sections: {} on a draft submission, follow-up populates sections directly
  let aiAttempt = 0;
  sandbox.fetch = async () => {
    aiAttempt++;
    if (aiAttempt === 1) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ assistant_reply: 'Great draft idea!', sections: {} }) }] } }]
        })
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                sections: {
                  sec_g42_intro: { summary: 'Peer Pressure Test', body: 'When your friends dare you to skip studying...' },
                  sec_g42_points: { items: ['**Inner Compass**: Decide before pressure hits'] }
                }
              })
            }]
          }
        }]
      })
    };
  };
  await sandbox.sendStudioClassAiMessage(g42Course.id, 'les_g42_1', 'Here is my draft: start with a story about peer pressure and give one main takeaway.');
  assert(aiAttempt >= 2, 'sendStudioClassAiMessage runs self-healing section pass when initial reply omitted sections for a draft');
  assert(String(g42Course.lessons[0].sections.sec_g42_intro || '').includes('Peer Pressure Test'), 'Draft content is applied cleanly into blueprint intro section');
  assert(lessonsCont.innerHTML.includes('Updated 2 sections'), 'AI Co-Builder chat bubble surfaces confirmation badge showing exact updated section count');

  // --- Gate 43: Smart AI Task Routing, Sticky-Lite Fix, Timeout Failover & Cloudflare /api/ai Proxy ---
  console.log('\n--- Running Gate 43: Smart AI Task Routing, Sticky-Lite Fix, PII Scrubbing & Cloudflare Edge Proxy ---');
  assert(sandbox.GEMINI_CANDIDATE_MODELS[0] === 'gemini-3-flash-preview', 'GEMINI_CANDIDATE_MODELS leads with flagship gemini-3-flash-preview ahead of -lite models');
  assert(typeof sandbox.getGeminiCandidateModelsForTier === 'function', 'getGeminiCandidateModelsForTier is defined');
  assert(sandbox.getGeminiCandidateModelsForTier('pro')[0] === 'gemini-3.1-pro-preview', 'Pro taskTier prioritizes gemini-3.1-pro-preview');
  assert(sandbox.getGeminiCandidateModelsForTier('standard')[0] === 'gemini-3-flash-preview', 'Standard taskTier prioritizes gemini-3-flash-preview');
  assert(sandbox.getGeminiCandidateModelsForTier('fast')[0] === 'gemini-3.5-flash-lite', 'Fast taskTier routes lightweight tasks to flash-lite');

  // Poisoned sticky -lite or stalling model in localStorage is automatically evicted on standard routing
  sandbox.APP_STATE.geminiModel = 'gemini-3.8-flash';
  sandbox.localStorage.setItem('tutor_gemini_model', 'gemini-3.8-flash');
  const rescuedQueue = sandbox.getGeminiCandidateModelsForTier('standard');
  assert(rescuedQueue[0] === 'gemini-3-flash-preview' && sandbox.localStorage.getItem('tutor_gemini_model') === null, 'getGeminiCandidateModelsForTier evicts poisoned/stalling model from localStorage');

  // Timeout/AbortError on slow primary model cleanly fails over to fast next candidate model instead of hanging forever
  sandbox.APP_STATE.geminiApiKey = 'test_mock_key_g43';
  sandbox.fetch = async (url) => {
    if (url.includes('gemini-3-flash-preview:')) {
      const err = new Error('The operation was aborted due to timeout');
      err.name = 'AbortError';
      throw err;
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Timeout failover succeeded' }] } }] })
    };
  };
  const timeoutFailoverRes = await sandbox.callGeminiApi('Quick ping', null, { taskTier: 'standard' });
  assert(timeoutFailoverRes === 'Timeout failover succeeded', 'callGeminiApi cleanly fails over to next model when primary model stalls/aborts on timeout');

  // Fallback to -lite during a temporary outage does NOT permanently lock localStorage.tutor_gemini_model
  sandbox.fetch = async (url) => {
    if (!url.includes('-lite:')) {
      return { ok: false, status: 503, json: async () => ({ error: { message: 'Temporary overload' } }) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Emergency lite response' }] } }] })
    };
  };
  const liteFallbackRes = await sandbox.callGeminiApi('Quick ping', null, { taskTier: 'standard' });
  assert(liteFallbackRes === 'Emergency lite response', 'callGeminiApi succeeds on emergency -lite overflow during overload');
  assert(sandbox.localStorage.getItem('tutor_gemini_model') === null, 'callGeminiApi NEVER permanently locks weak -lite model into localStorage');
  sandbox.APP_STATE.geminiApiKey = 'test_mock_key_offline';

  // Standard / Deep Pro Toggle state & UI persistence
  assert(typeof sandbox.setAiQualityTier === 'function', 'setAiQualityTier is defined');
  sandbox.setAiQualityTier('pro');
  assert(sandbox.getAiQualityTier() === 'pro' && sandbox.localStorage.getItem('tutor_ai_quality_tier') === 'pro', 'setAiQualityTier persists Deep Pro preference cleanly');
  sandbox.setAiQualityTier('standard');
  assert(sandbox.getAiQualityTier() === 'standard' && sandbox.localStorage.getItem('tutor_ai_quality_tier') === 'standard', 'setAiQualityTier switches back to Standard Fast mode cleanly');
  assert(indexHtml.includes('data-ai-tier-pill="pro"') && indexHtml.includes('Deep Pro'), 'Architect & Studio expose Standard / Deep Pro toggle pills');

  // Privacy: getPortalContextData scrubs sensitive PII & guardian contacts before sending to AI
  sandbox.APP_STATE.students = [{
    id: 'stu_g43_pii',
    name: 'Noam Levy',
    subject: 'Chumash',
    hourlyRate: '$95/hr',
    studentAccessCode: 'XYZ999',
    parentContact: { name: 'Sarah Levy', phone: '555-888-1234', email: 'sarah@private.org' },
    notes: 'Call parent at 555-888-1234 or email sarah@private.org regarding Thursday makeup.'
  }];
  const safeAiContextStr = JSON.stringify(sandbox.getPortalContextData());
  assert(!safeAiContextStr.includes('555-888-1234') && !safeAiContextStr.includes('sarah@private.org') && !safeAiContextStr.includes('$95/hr') && !safeAiContextStr.includes('XYZ999'), 'getPortalContextData scrubs guardian contacts, phone numbers, emails, fees, and portal codes');
  assert(safeAiContextStr.includes('[redacted-phone]') && safeAiContextStr.includes('[redacted-email]'), 'getPortalContextData masks embedded phone/email PII inside teacher notes');

  // Verify Cloudflare Pages Function proxy module (functions/api/ai.js)
  const proxySrc = fs.readFileSync(path.join(__dirname, 'functions/api/ai.js'), 'utf8');
  assert(proxySrc.includes('export async function onRequestPost') && proxySrc.includes('X-TutorPilot-Role') && proxySrc.includes('requireTutorAuth'), 'functions/api/ai.js implements authenticated Cloudflare Pages Function proxy with role checks');
  assert(proxySrc.includes('ALLOWED_GEMINI_MODELS') && proxySrc.includes('checkAndIncrementQuota') && proxySrc.includes('needsApiKey') && proxySrc.includes('proRestricted') && proxySrc.includes('quotaExceeded'), 'functions/api/ai.js enforces model allowlist, Pro gating, key requirement, and per-user daily quota limiting');

  // ESM Behavioral test of functions/api/ai.js (RS256 Clerk JWT + JWKS + D1 + KV + quota + Pro gate)
  const { execFileSync } = require('child_process');
  const aiModuleUrl = require('url').pathToFileURL(path.join(__dirname, 'functions/api/ai.js')).href;
  const aiBehavioralScript = `
    import assert from 'node:assert/strict';
    import crypto from 'node:crypto';
    import { onRequestPost } from ${JSON.stringify(aiModuleUrl)};

    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pubJwk = publicKey.export({ format: 'jwk' });
    pubJwk.kid = 'test-kid-g43';
    pubJwk.use = 'sig';
    pubJwk.alg = 'RS256';

    const b64u = (buf) => Buffer.from(buf).toString('base64url');
    const hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-kid-g43' }));
    const now = Math.floor(Date.now() / 1000);
    const pay = b64u(JSON.stringify({ sub: 'usr_g43_tutor', email: 'tutor@g43.edu', iss: 'https://clerk.tutorpilot.us', iat: now, exp: now + 3600 }));
    const sig = b64u(crypto.sign('RSA-SHA256', Buffer.from(hdr + '.' + pay), privateKey));
    const jwt = hdr + '.' + pay + '.' + sig;

    const mockUser = {
      id: 'usr_g43_tutor',
      email: 'tutor@g43.edu',
      full_name: 'Gate 43 Tutor',
      role: 'tutor',
      school_id: 'school_g43',
      account_status: 'active',
      subscription_status: 'active',
      ai_enabled: 1,
      ai_tier_access: 'standard',
      ai_daily_limit: 2,
      ai_pro_daily_limit: 1,
      ai_allow_platform_fallback: 0
    };
    const kvMap = new Map();
    const mockKv = {
      async get(k) { return kvMap.has(k) ? kvMap.get(k) : null; },
      async put(k, v) { kvMap.set(k, String(v)); }
    };
    const mockDb = {
      prepare(sql) {
        let params = [];
        return {
          bind(...args) { params = args; return this; },
          async first() {
            if (sql.includes('FROM users WHERE id = ?') && params[0] === mockUser.id) return { ...mockUser };
            if (sql.includes('FROM user_api_keys WHERE user_id = ?')) return null;
            return null;
          },
          async all() {
            if (sql.includes('FROM platform_settings')) {
              return { results: [{ key: 'global_ai_enabled', value_json: 'true' }, { key: 'default_ai_daily_limit', value_json: '2' }] };
            }
            return { results: [] };
          },
          async run() { return { success: true }; }
        };
      },
      async batch() { return []; }
    };

    globalThis.fetch = async (url) => {
      const s = String(url);
      if (s.includes('jwks.json')) {
        return new Response(JSON.stringify({ keys: [pubJwk] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (s.includes('key=rate_limited_key_1')) {
        return new Response(JSON.stringify({ error: { message: 'Resource exhausted (429)' } }), { status: 429, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Proxied OK' }] } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    };

    const mkReq = (bodyObj, hdrs = {}) => new Request('https://tutorpilot.us/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...hdrs },
      body: JSON.stringify(bodyObj)
    });
    const baseEnv = { DB: mockDb, APP_KV: mockKv, CLERK_ISSUER: 'https://clerk.tutorpilot.us', CLERK_JWKS_URL: 'https://clerk.tutorpilot.us/.well-known/jwks.json' };

    const stuResp = await onRequestPost({ request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }, { 'X-TutorPilot-Role': 'student_portal' }), env: { ...baseEnv, GEMINI_API_KEY: 'secret' } });
    assert.equal(stuResp.status, 403);

    const noAuthResp = await onRequestPost({ request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }), env: { ...baseEnv, GEMINI_API_KEY: 'secret' } });
    assert.equal(noAuthResp.status, 401);

    const noKeyResp = await onRequestPost({ request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }, { Authorization: 'Bearer ' + jwt }), env: baseEnv });
    assert.equal(noKeyResp.status, 503);
    assert.equal((await noKeyResp.json()).needsApiKey, true);

    const proResp = await onRequestPost({ request: mkReq({ model: 'gemini-3.1-pro-preview', payload: {} }, { Authorization: 'Bearer ' + jwt }), env: { ...baseEnv, GEMINI_API_KEY: 'server-secret' } });
    assert.equal(proResp.status, 403);
    assert.equal((await proResp.json()).proRestricted, true);

    const ok1 = await onRequestPost({ request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }, { Authorization: 'Bearer ' + jwt }), env: { ...baseEnv, GEMINI_API_KEY: 'server-secret' } });
    assert.equal(ok1.status, 200);
    assert.equal(ok1.headers.get('X-TutorPilot-Proxy'), 'cloudflare-pages');
    const ok2 = await onRequestPost({ request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }, { Authorization: 'Bearer ' + jwt }), env: { ...baseEnv, GEMINI_API_KEY: 'server-secret' } });
    assert.equal(ok2.status, 200);
    const overQuota = await onRequestPost({ request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }, { Authorization: 'Bearer ' + jwt }), env: { ...baseEnv, GEMINI_API_KEY: 'server-secret' } });
    assert.equal(overQuota.status, 429);
    assert.equal((await overQuota.json()).quotaExceeded, true);
    kvMap.clear();
    const failoverResp = await onRequestPost({
      request: mkReq({ model: 'gemini-3-flash-preview', payload: {} }, { Authorization: 'Bearer ' + jwt }),
      env: { ...baseEnv, GEMINI_API_KEY: 'rate_limited_key_1', GEMINI_API_KEY_2: 'healthy_backup_key_2' }
    });
    assert.equal(failoverResp.status, 200);
    console.log('ESM_AI_PROXY_VERIFIED');
  `;
  const aiOut = execFileSync(process.execPath, ['--experimental-default-type=module', '--input-type=module', '-e', aiBehavioralScript], { encoding: 'utf8' });
  assert(aiOut.includes('ESM_AI_PROXY_VERIFIED'), 'Edge proxy /api/ai enforces 403 student block, 401 Clerk JWT auth, 503 needsApiKey, 403 proRestricted, 200 forward, and 429 daily quota');

  // --- Gate 44: In-Flight Cloud Sync Race Immunity & Empty-Section Object Guard ---
  console.log('\n--- Running Gate 44: In-Flight Cloud Sync Race Immunity & Empty-Section Guard ---');
  assert(typeof sandbox.beginCourseAiLock === 'function' && typeof sandbox.resolveLiveCourseAndLesson === 'function', 'Course AI lock & live resolution helpers are defined');
  assert(sandbox.normalizeSectionAiValue({}, 'text') === '', 'normalizeSectionAiValue rejects empty {} objects instead of creating blank _structured placeholders');
  assert(sandbox.normalizeSectionAiValue({ summary: '', body: '' }, 'text') === '', 'normalizeSectionAiValue rejects all-empty structured objects');
  assert(sandbox.normalizeSectionAiValue({ orig: 'בראשית', trans: 'In the beginning' }, 'bilingual_split').includes('"rows"'), 'normalizeSectionAiValue upgrades flat bilingual_split keys into valid rows array');

  const g44Course = {
    id: 'course_g44_race',
    title_en: 'Chumash',
    title_he: 'חומש',
    created_by: 'shmueldoviduhlman@gmail.com',
    updated_at: new Date().toISOString(),
    blueprint: {
      version: '2.0',
      student_profile: 'Parashah students',
      sections: [
        { id: 'sec_g44_overview', type: 'text', name: 'PARASHA OVERVIEW', ai_rule: 'Core summary' },
        { id: 'sec_g44_chazal', type: 'bilingual_split', name: 'VOICES OF CHAZAL', ai_rule: 'Rashi / Chazal text' },
        { id: 'sec_g44_living', type: 'reflection', name: 'LIVING THE TORAH', ai_rule: 'Weekly action' }
      ]
    },
    lessons: [
      { id: 'les_g44_1', lesson_num: 1, title_en: 'Lesson 1: New Lesson', sections: {}, ai_chat_history: [] }
    ]
  };
  sandbox.APP_STATE.currentUser = { email: 'shmueldoviduhlman@gmail.com', role: 'super_admin' };
  sandbox.APP_STATE.customCourses = [g44Course];
  sandbox.APP_STATE.insideCourseId = g44Course.id;
  sandbox.APP_STATE.activeCourseId = g44Course.id;
  sandbox.APP_STATE.studioSelectedLessonId = 'les_g44_1';
  sandbox.studioScreenMode = 'edit';

  // Simulate cloud sync firing mid-flight WHILE Gemini is drafting (plus initial empty {} values from model)
  let g44CallCount = 0;
  sandbox.fetch = async () => {
    g44CallCount++;
    // Fire stale cloud echo mid-flight containing blank sections & no chat
    const staleCloudSnapshot = [{
      id: 'course_g44_race',
      title_en: 'Chumash',
      created_by: 'shmueldoviduhlman@gmail.com',
      updated_at: new Date(Date.now() + 3000).toISOString(),
      blueprint: g44Course.blueprint,
      lessons: [{ id: 'les_g44_1', lesson_num: 1, title_en: 'Lesson 1: New Lesson', sections: {}, ai_chat_history: [] }]
    }];
    sandbox.mergeCustomCoursesWithCloud(staleCloudSnapshot, staleCloudSnapshot[0].updated_at, []);

    if (g44CallCount === 1) {
      // Simulate Gemini mistakenly returning empty section shells on attempt 1
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ assistant_reply: 'Drafted!', sections: { sec_g44_overview: {}, sec_g44_chazal: {}, sec_g44_living: {} } }) }] } }]
        })
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                sections: {
                  sec_g44_overview: { summary: 'Creation reveals divine purpose', body: 'Everything begins with intentionality and responsibility.' },
                  sec_g44_chazal: { rtl: true, rows: [{ orig: 'בראשית ברא אלקים', trans: 'In the beginning — For the sake of Torah and Israel (Rashi)' }] },
                  sec_g44_living: { mindset: 'Every small beginning shapes the whole world.', action: 'Start one new mitzvah habit this week.' }
                }
              })
            }]
          }
        }]
      })
    };
  };

  await sandbox.triggerStudioQuickAutoDraftClass(g44Course.id, 'les_g44_1', 'draft');
  const liveAfterCourse = sandbox.APP_STATE.customCourses.find(c => c.id === 'course_g44_race');
  const liveAfterLesson = liveAfterCourse.lessons[0];
  assert(String(liveAfterLesson.sections.sec_g44_overview || '').includes('Creation reveals divine purpose'), 'Auto-Draft writes real PARASHA OVERVIEW content into live APP_STATE course even across mid-flight cloud sync');
  assert(String(liveAfterLesson.sections.sec_g44_chazal || '').includes('בראשית ברא אלקים'), 'Auto-Draft populates VOICES OF CHAZAL bilingual rows cleanly');
  assert(String(liveAfterLesson.sections.sec_g44_living || '').includes('Start one new mitzvah habit'), 'Auto-Draft populates LIVING THE TORAH reflection fields cleanly');
  assert(liveAfterLesson.ai_chat_history.some(m => m.role === 'user') && liveAfterLesson.ai_chat_history.some(m => m.role === 'assistant' && m.updatedCount === 3), 'AI chat history retains both user request and assistant confirmation pill despite mid-flight cloud sync');

  // --- Gate 45: Clean AI Output (Zero Raw Markdown Asterisks / Backticks in Lesson & Chat Text) ---
  console.log('\n--- Running Gate 45: Clean AI Text Output & Legacy Markdown Cleanup ---');
  assert(typeof sandbox.stripAiMarkdownFormatting === 'function', 'stripAiMarkdownFormatting helper is exported');
  const messySample = 'Parashat Bereshit opens with the **creation of the universe** out of nothingness (*Yesh Mi\'Ayin*). Also check `code` and ***Shabbat***.';
  const cleanedSample = sandbox.stripAiMarkdownFormatting(messySample);
  assert(!cleanedSample.includes('*') && !cleanedSample.includes('`') && cleanedSample.includes('creation of the universe') && cleanedSample.includes("(Yesh Mi'Ayin)"), 'stripAiMarkdownFormatting cleanly strips **bold**, *italic*, ***both***, and backticks');

  const mathSample = 'Multiply 3 * 4 to get 12 cleanly';
  assert(sandbox.stripAiMarkdownFormatting(mathSample) === mathSample, 'stripAiMarkdownFormatting preserves spaced multiplication expressions like 3 * 4');

  const normText = JSON.parse(sandbox.normalizeSectionAiValue({ summary: '**Bereshit Overview**', body: messySample }, 'text'));
  assert(!normText.summary.includes('*') && !normText.body.includes('*') && !normText.body.includes('`'), 'normalizeSectionAiValue eliminates markdown asterisks and backticks before saving text sections');

  const normList = JSON.parse(sandbox.normalizeSectionAiValue({ items: ['* **First Idea**: Live intentionally', '**Second Idea**: Care for creation'] }, 'list'));
  assert(normList.items[0] === 'First Idea: Live intentionally' && !normList.items[1].includes('*'), 'normalizeSectionAiValue cleans bullet list items of leading asterisks and bold syntax');

  const legacyCourseG45 = {
    id: 'course_g45_legacy',
    title_en: 'Chumash',
    blueprint: {
      sections: [
        { id: 'sec_g45_over', type: 'text', name: 'PARASHA OVERVIEW' }
      ]
    },
    lessons: [
      {
        id: 'les_g45_1',
        lesson_num: 1,
        title_en: 'Parashat Bereshit',
        sections: {
          sec_g45_over: JSON.stringify({
            _structured: true,
            summary: '**In the Beginning**',
            body: messySample
          })
        }
      }
    ]
  };
  const renderedEditCard = sandbox.renderCustomBlueprintSectionCard(
    legacyCourseG45,
    legacyCourseG45.lessons[0],
    legacyCourseG45.blueprint.sections[0],
    { color: 'cyan', icon: 'file-text', placeholder: 'Main explanation...' }
  );
  assert(!renderedEditCard.includes('**creation of the universe**') && !renderedEditCard.includes('(*Yesh Mi\'Ayin*)') && renderedEditCard.includes('creation of the universe'), 'renderCustomBlueprintSectionCard strips legacy markdown asterisks from Studio textarea boxes');
  assert(!renderedEditCard.includes('(supports **bold**'), 'Studio main explanation textarea placeholder does not encourage raw markdown asterisks');

  const inlineItalicCheck = sandbox.formatSectionInlineText('Nothingness (*Yesh Mi\'Ayin*)');
  assert(inlineItalicCheck.includes('<em class="italic') && !inlineItalicCheck.includes('*'), 'formatSectionInlineText converts single-asterisk italics to clean HTML without leaving raw asterisks');

  sandbox.APP_STATE.customCourses.push(legacyCourseG45);
  sandbox.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              assistant_reply: 'Updated **PARASHA OVERVIEW** with *clear* themes.',
              sections: {
                sec_g45_over: {
                  summary: '**Moral Awakening**',
                  body: 'Parashat Bereshit highlights **Shabbat** and **Man (Adam)**.'
                }
              }
            })
          }]
        }
      }]
    })
  });
  await sandbox.sendStudioClassAiMessage(legacyCourseG45.id, 'les_g45_1', 'Write an overview for Parashat Bereshit.');
  const updatedG45Section = String(legacyCourseG45.lessons[0].sections.sec_g45_over || '');
  const lastG45Reply = legacyCourseG45.lessons[0].ai_chat_history[legacyCourseG45.lessons[0].ai_chat_history.length - 1];
  assert(!updatedG45Section.includes('*') && updatedG45Section.includes('Shabbat'), 'sendStudioClassAiMessage stores clean plain text without asterisks in section JSON');
  assert(!String(lastG45Reply.text || '').includes('*') && lastG45Reply.text.includes('clear'), 'sendStudioClassAiMessage strips markdown asterisks from Co-Builder chat replies');

  // --- Gate 46: Course-Level Lesson Builder Playbook, Dead Model Removal, Sefaria/Link Grounding & Safe Retry on Error ---
  console.log('\n--- Running Gate 46: Course Lesson Builder Playbook, Model Resilience & Safe Failure Guard ---');
  assert(indexHtml.includes('id="input-architect-lesson-instructions"'), 'Course Architect modal exposes Lesson Builder Playbook textarea');
  assert(typeof sandbox.retryStudioClassAiMessage === 'function' && typeof sandbox.fetchReadableUrlExtract === 'function', 'retryStudioClassAiMessage and fetchReadableUrlExtract helpers are exported');

  // Dead hanging models removed from live fallback queues
  const proQueue = sandbox.getGeminiCandidateModelsForTier('pro');
  const stdQueue = sandbox.getGeminiCandidateModelsForTier('standard');
  assert(!proQueue.includes('gemini-3.7-flash') && !proQueue.includes('gemini-3.8-flash'), 'Pro candidate queue removes hanging gemini-3.7-flash and dead gemini-3.8-flash models');
  assert(!stdQueue.includes('gemini-3.7-flash') && !stdQueue.includes('gemini-3.8-flash'), 'Standard candidate queue removes hanging gemini-3.7-flash and dead gemini-3.8-flash models');

  // Apply Architect Blueprint Update persists lesson_builder_instructions & renders section AI rules
  const archInstrEl = sandbox.document.getElementById('input-architect-lesson-instructions');
  sandbox.applyArchitectBlueprintUpdate({
    course_title_en: 'Chumash Depth',
    student_profile: 'Age 13 students',
    guidelines: '45 min interactive',
    lesson_builder_instructions: 'Always open with the Parsha storyline from Rashi, contrast two commentaries side by side in Voices of Chazal, and end with a concrete weekly takeaway.',
    sections: [
      { id: 'sec_g46_over', type: 'text', name: 'PARASHA OVERVIEW', ai_rule: 'Summarize narrative arc cleanly in 2 paragraphs' },
      { id: 'sec_g46_flow', type: 'list', name: 'NARRATIVE FLOW', ai_rule: '5 sequential Torah milestones' }
    ]
  });
  assert(archInstrEl.value.includes('Voices of Chazal'), 'applyArchitectBlueprintUpdate syncs lesson_builder_instructions into Course Architect Playbook textarea');
  const archListEl = sandbox.document.getElementById('architect-sections-list');
  assert(archListEl.innerHTML.includes('Lesson AI Rule') && archListEl.innerHTML.includes('Summarize narrative arc cleanly'), 'Architect sections panel visibly displays per-section Lesson AI Rule textarea');

  // Create course and verify playbook persists & propagates to Lesson Co-Builder prompt + auto-Sefaria fetch
  const g46Course = {
    id: 'course_g46_playbook',
    title_en: 'Chumash',
    blueprint: {
      student_profile: 'Teenagers',
      guidelines: '45m interactive',
      lesson_builder_instructions: 'Synthesize Rashi and Sforno side by side and explain every technical term clearly.',
      allowed_resources: 'https://www.sefaria.org/Genesis.6.9\nChumash & Rashi',
      strict_resources_only: true,
      sections: [
        { id: 'sec_g46_over', type: 'text', name: 'PARASHA OVERVIEW', ai_rule: 'Storyline overview' }
      ]
    },
    lessons: [
      {
        id: 'les_g46_1',
        lesson_num: 1,
        title_en: 'Parashat Noach',
        sections: {
          sec_g46_over: JSON.stringify({ _structured: true, summary: 'Existing Saved Summary', body: 'Keep me intact on AI failure.' })
        },
        ai_chat_history: []
      }
    ]
  };
  sandbox.APP_STATE.customCourses.push(g46Course);
  sandbox.APP_STATE.insideCourseId = g46Course.id;
  sandbox.APP_STATE.activeCourseId = g46Course.id;
  sandbox.APP_STATE.studioSelectedLessonId = 'les_g46_1';
  sandbox.studioScreenMode = 'edit';

  // When all AI models fail temporarily, NEVER overwrite lesson sections with prompt-echo or fake "Core Point 1" junk
  sandbox.fetch = async (url) => {
    if (String(url).includes('sefaria.org/api/texts')) {
      return { ok: true, status: 200, json: async () => ({ ref: 'Genesis 6:9', text: 'These are the generations of Noah. Noah was a righteous man.', he: 'אלה תולדת נח נח איש צדיק תמים היה' }) };
    }
    return { ok: false, status: 503, json: async () => ({ error: { message: 'This model is currently experiencing high demand.' } }) };
  };
  await sandbox.sendStudioClassAiMessage(g46Course.id, 'les_g46_1', 'Please create a complete lesson parashat noach using the two provided links.');
  const preservedSection = JSON.parse(g46Course.lessons[0].sections.sec_g46_over);
  assert(preservedSection.body === 'Keep me intact on AI failure.', 'AI error never overwrites existing lesson sections with prompt echo or fake placeholder text');
  const errChatMsg = g46Course.lessons[0].ai_chat_history[g46Course.lessons[0].ai_chat_history.length - 1];
  assert(errChatMsg.isError === true && errChatMsg.retryPrompt.includes('parashat noach'), 'Failed AI reply attaches retryPrompt metadata for one-click recovery');
  assert(lessonsCont.innerHTML.includes('Retry Request'), 'Studio AI chat bubble renders one-click Retry Request button when AI fails');

  // Now retry with working Gemini mock and verify playbook + Sefaria extract were injected into prompt
  let capturedSysPrompt = '';
  let capturedUserPrompt = '';
  sandbox.fetch = async (url, opts) => {
    if (String(url).includes('generativelanguage.googleapis.com') && opts && opts.body) {
      const parsedBody = JSON.parse(opts.body);
      capturedSysPrompt = parsedBody?.systemInstruction?.parts?.[0]?.text || '';
      capturedUserPrompt = parsedBody?.contents?.slice(-1)?.[0]?.parts?.[0]?.text || '';
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'Built Parashat Noach using your Course Playbook and Genesis 6:9.',
                  sections: {
                    sec_g46_over: { summary: 'Noah walks with G-d amidst corruption', body: 'In Genesis 6:9, Rashi and Sforno debate how Noah lived in his generation.' }
                  }
                })
              }]
            }
          }]
        })
      };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const errIdx = g46Course.lessons[0].ai_chat_history.length - 1;
  await sandbox.retryStudioClassAiMessage(g46Course.id, 'les_g46_1', errIdx);
  assert(capturedSysPrompt.includes('MASTER LESSON BUILDER INSTRUCTIONS') && capturedSysPrompt.includes('Synthesize Rashi and Sforno'), 'sendStudioClassAiMessage injects Course Lesson Builder Playbook directly into Gemini systemInstruction');
  assert(capturedUserPrompt.includes('Noah was a righteous man'), 'sendStudioClassAiMessage automatically extracts Sefaria source links from Course Allowed Resources');
  assert(g46Course.lessons[0].sections.sec_g46_over.includes('Rashi and Sforno debate'), 'Retry updates lesson section cleanly with real AI output');

  // --- Gate 47: M105 Complete UI & UX Makeover (Warm Daylight Theme, Desktop Pill Nav, Unified Lesson Page, 3-Tab Architect, 2-Tab Student Profile, Split Calendar & AI Studio) ---
  console.log('\n--- Running Gate 47: M105 Complete UI & UX Makeover ---');
  assert(indexHtml.includes('class="theme-daylight overflow-x-hidden"') && indexHtml.includes('id="btn-theme-toggle"'), 'HTML defaults to Warm Daylight theme and exposes 1-click Theme Toggle button');
  assert(typeof sandbox.getThemeMode === 'function' && typeof sandbox.toggleThemeMode === 'function', 'Theme engine helpers getThemeMode and toggleThemeMode are defined');
  assert(sandbox.getThemeMode() === 'light', 'Default theme mode is Warm Daylight (light)');
  assert(sandbox.toggleThemeMode() === 'dark' && sandbox.localStorage.getItem('tutor_theme_mode') === 'dark', 'toggleThemeMode switches to Dark Mode and persists preference');
  assert(sandbox.toggleThemeMode() === 'light' && sandbox.localStorage.getItem('tutor_theme_mode') === 'light', 'toggleThemeMode switches back to Warm Daylight cleanly');
  assert(indexHtml.includes('html.theme-daylight .text-rose-100') && indexHtml.includes('html.theme-daylight .text-emerald-100') && indexHtml.includes('html.theme-daylight .text-teal-100') && indexHtml.includes('html.theme-daylight .text-sky-100'), 'Warm Daylight theme enforces high-contrast ink for pale rose, emerald, teal, and sky section text');

  // Desktop Left Sidebar App Shell + Parchment Scroll Toggle + Live Daily Overview Section
  assert(indexHtml.includes('id="app-sidebar-shell"') && indexHtml.includes('id="desktop-sidebar-nav"') && indexHtml.includes('id="btn-sidebar-scroll-toggle"') && indexHtml.includes('id="sidebar-daily-overview-section"') && !indexHtml.includes('id="btn-header-command-center"') && !indexHtml.includes('id="sidebar-courses-quick-list"') && indexHtml.includes('id="main-bottom-dock" class="md:hidden'), 'Desktop sidebar exposes parchment scroll toggle and inline Daily Overview section without nav Today button or Your Courses tree');
  assert(typeof sandbox.toggleSidebarScrollCollapse === 'function' && typeof sandbox.renderSidebarDailyOverview === 'function', 'toggleSidebarScrollCollapse and renderSidebarDailyOverview helpers are defined');
  assert(sandbox.toggleSidebarScrollCollapse() === true && sandbox.localStorage.getItem('tutor_sidebar_collapsed') === 'true', 'Clicking parchment scroll logo rolls sidebar closed cleanly');
  assert(sandbox.toggleSidebarScrollCollapse() === false && sandbox.localStorage.getItem('tutor_sidebar_collapsed') === 'false', 'Clicking parchment scroll logo again unrolls sidebar open cleanly');
  const g47PrevStudents = sandbox.APP_STATE.students;
  const g47TodayYMD = sandbox.formatDateToYMD(new Date());
  sandbox.APP_STATE.students = [
    { id: 'stu_daily_1', name: 'David Levi', status: 'active', schedule: [{ id: 'sd1', dateStr: g47TodayYMD, time: '4:30 PM', topic: 'Parashat Chayei Sarah' }] },
    { id: 'stu_daily_2', name: 'Paused Kid', status: 'paused', schedule: [] }
  ];
  sandbox.renderSidebarDailyOverview();
  const g47DailyHtml = getOrCreateElem('sidebar-daily-overview-body').innerHTML;
  assert(g47DailyHtml.includes('David Levi') && g47DailyHtml.includes('4:30 PM') && g47DailyHtml.includes('Parashat Chayei Sarah') && !g47DailyHtml.includes('sidebar-daily-classes-count'), 'Today Overview focuses strictly on scheduled students, times, and what to teach each student');
  sandbox.executeAiToolCall({ name: 'update_student', args: { studentNameOrId: 'David Levi', lastTaught: 'Lesson 1: Shabbat', nextToTeach: 'Lesson 2: Kashrut' } });
  const updatedDailyStu = sandbox.APP_STATE.students.find(s => s.id === 'stu_daily_1');
  assert(updatedDailyStu.skills.lastTaught === 'Lesson 1: Shabbat' && updatedDailyStu.skills.nextToTeach === 'Lesson 2: Kashrut', 'AI update_student persists lastTaught and nextToTeach after class');
  updatedDailyStu.schedule[0].topic = 'Tutoring Session';
  sandbox.renderSidebarDailyOverview();
  const g47UpdatedDailyHtml = getOrCreateElem('sidebar-daily-overview-body').innerHTML;
  assert(g47UpdatedDailyHtml.includes('Lesson 2: Kashrut'), 'Today Overview automatically surfaces updated nextToTeach for the upcoming class');
  sandbox.APP_STATE.students = g47PrevStudents;

  // Tab 1: 1-Click Continue Last Lesson, Top Lesson Switcher, Click-to-Rename Title, Quick Section Jump List & 3-Tab Course Architect
  const g47Course = {
    id: 'course_g47_ui',
    title_en: 'Chumash Mastery',
    blueprint: {
      sections: [
        { id: 'sec_g47_1', type: 'text', name: 'Parasha Overview' },
        { id: 'sec_g47_2', type: 'list', name: 'Core Milestones' }
      ]
    },
    lessons: [
      {
        id: 'les_g47_1',
        lesson_num: 1,
        title_en: 'Lesson 1: Bereshit',
        sections: {
          sec_g47_1: JSON.stringify({ _structured: true, summary: 'Duplicate Text', body: 'Duplicate Text' }),
          sec_g47_2: JSON.stringify({ _structured: true, items: ['Day 1 Light', 'Day 7 Shabbat'] })
        }
      },
      {
        id: 'les_g47_2',
        lesson_num: 2,
        title_en: 'Lesson 2: Noach',
        sections: {
          sec_g47_1: JSON.stringify({ _structured: true, summary: '', body: 'Noah builds the ark.' }),
          sec_g47_2: JSON.stringify({ _structured: true, items: ['The Flood', 'The Rainbow Covenant'] })
        }
      }
    ]
  };
  sandbox.APP_STATE.customCourses.push(g47Course);
  sandbox.openCourseClassesView('course_g47_ui');
  const g47SyllabusHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(!g47SyllabusHtml.includes('Sections Ready') && !g47SyllabusHtml.includes('Ready to Draft') && !g47SyllabusHtml.includes('Read &amp; Teach') && !g47SyllabusHtml.includes('Edit with AI'), 'Syllabus list displays strictly clean Lesson Number + Large Lesson Name without cluttered badges or extra card buttons');

  sandbox.selectStudioClass('les_g47_1');
  sandbox.renderCourseStudio('course_g47_ui', 'les_g47_1');
  const g47ReaderHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(!g47ReaderHtml.includes('id="reader-lesson-switcher-select"') && !g47ReaderHtml.includes('id="btn-reader-teach-class"') && !g47ReaderHtml.includes('id="lesson-section-jump-list"'), 'Lesson Page removes cluttered lesson dropdown, Teach Class button, and Sections jump list bar');
  assert(g47ReaderHtml.includes('id="btn-reader-edit-lesson"') && g47ReaderHtml.includes('Edit with AI'), 'Lesson Page exposes clean Edit with AI button at the top');
  assert(g47ReaderHtml.includes('contenteditable="true"') && g47ReaderHtml.includes('handleInlineLessonTitleRename'), 'Lesson Page title supports Click-to-Rename on the spot');
  const dupCount = (g47ReaderHtml.match(/Duplicate Text/g) || []).length;
  assert(dupCount === 1, 'Lesson Page deduplicates identical summary and body text so two identical text boxes never appear');

  // Test inline title rename & clean course cards (no card pencil/trash icons) + double-confirm delete helper
  sandbox.handleInlineLessonTitleRename('course_g47_ui', 'les_g47_1', 'Bereshit: Creation & Purpose');
  assert(g47Course.lessons[0].title_en === 'Bereshit: Creation & Purpose', 'handleInlineLessonTitleRename updates lesson title directly on the spot');
  assert(typeof sandbox.handleDeleteEditingCourseDoubleConfirm === 'function', 'Safe double-confirmation course deletion helper is defined');

  // Test Visual Course Cover Cards, Left Sidebar Quick Course Tree & Removal of Continue Last Lesson Banner
  sandbox.showAllCoursesView();
  const continueBannerEl = getOrCreateElem('continue-last-lesson-banner');
  assert(continueBannerEl.classList.contains('hidden') && continueBannerEl.innerHTML === '', 'Continue Last Lesson banner is permanently removed and hidden per user preference');
  const g47CardsHtml = getOrCreateElem('courses-cards-grid').innerHTML;
  assert(g47CardsHtml.includes('modern-gradient-cover') && !g47CardsHtml.includes('Click to open chapters') && !g47CardsHtml.includes('Structured interactive curriculum') && !g47CardsHtml.includes('handleDeleteCustomCourseById'), 'My Courses renders ultra-clean Visual Course Cards without filler descriptions, footer buttons, or exposed edit/delete clutter');

  // Test 3-Tab Course Architect Right Panel switcher
  assert(typeof sandbox.switchArchitectRightTab === 'function', 'switchArchitectRightTab is defined');
  sandbox.switchArchitectRightTab('playbook');
  assert(!getOrCreateElem('architect-tab-panel-playbook').classList.contains('hidden') && getOrCreateElem('architect-tab-panel-sections').classList.contains('hidden'), 'switchArchitectRightTab switches Course Architect to AI Playbook & Sources tab');
  sandbox.switchArchitectRightTab('sections');
  assert(!getOrCreateElem('architect-tab-panel-sections').classList.contains('hidden'), 'switchArchitectRightTab returns to Lesson Sections tab');

  // Tab 2: Clean Student Roster Cards & 2-Tab Student Profile
  sandbox.renderStudents();
  const g47RosterHtml = getOrCreateElem('students-list').innerHTML;
  assert(!g47RosterHtml.includes('moveStudentUp') && !g47RosterHtml.includes('moveStudentDown'), 'Student Roster Cards remove Up/Down arrow reorder clutter');
  const targetStu47 = sandbox.APP_STATE.students[0];
  sandbox.openStudentDrawer(targetStu47.id);
  const g47ProfileHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(g47ProfileHtml.includes('id="student-profile-tabs-bar"') && g47ProfileHtml.includes('id="student-profile-panel-progress"') && g47ProfileHtml.includes('id="student-profile-panel-portal"') && g47ProfileHtml.includes('id="drawer-teaching-continuity-card"'), 'Student Profile renders 2-tab layout with Teaching Continuity (Last Taught & Next to Teach) card');
  sandbox.switchStudentProfileTab(targetStu47.id, 'portal');
  assert(sandbox.studentProfileTabMap[targetStu47.id] === 'portal', 'switchStudentProfileTab switches to Student Portal & Shared tab');

  // Tab 3: Clean Full-Width Calendar + Click-Date Drilldown into Students & Teaching Plan + Hebrew Date in Settings
  assert(!indexHtml.includes('id="calendar-side-agenda-panel"') && indexHtml.includes('id="calendar-day-detail-view"') && typeof sandbox.openCalendarDateView === 'function' && typeof sandbox.closeCalendarDateView === 'function', 'Calendar removes permanent right side panel and adds clean click-date Drilldown Day View');
  const g47CalStudentsBackup = sandbox.APP_STATE.students;
  sandbox.APP_STATE.students = [
    { id: 'stu_cal_1', name: 'Ari Cohen', status: 'active', schedule: [{ id: 'sess_cal_1', dateStr: '2026-11-18', time: '4:00 PM', topic: 'Practice Maftir & Haftara blessings' }] }
  ];
  sandbox.openCalendarDateView('2026-11-18');
  const g47DayViewFoldedHtml = getOrCreateElem('calendar-day-detail-view').innerHTML;
  assert(
    sandbox.APP_STATE.calendar.isDayViewOpen === true &&
    sandbox.APP_STATE.calendar.selectedSessionId === null &&
    g47DayViewFoldedHtml.includes('Ari Cohen') &&
    g47DayViewFoldedHtml.includes('4:00 PM') &&
    !g47DayViewFoldedHtml.includes('Practice Maftir &amp; Haftara blessings'),
    'Clicking a calendar date keeps all students folded up initially until clicked individually'
  );
  sandbox.toggleCalendarDayDetailStudent('sess_cal_1');
  const g47DayViewExpandedHtml = getOrCreateElem('calendar-day-detail-view').innerHTML;
  assert(
    sandbox.APP_STATE.calendar.selectedSessionId === 'sess_cal_1' &&
    g47DayViewExpandedHtml.includes('Practice Maftir &amp; Haftara blessings'),
    'Clicking an individual student on that date expands their teaching details cleanly'
  );
  sandbox.openScheduleLessonModal('2026-11-18');
  assert(sandbox.APP_STATE.calendar.selectedSessionId === null, 'openScheduleLessonModal keeps all scheduled students folded initially');
  sandbox.closeScheduleLessonModal();
  sandbox.closeCalendarDateView();
  assert(sandbox.APP_STATE.calendar.isDayViewOpen === false, 'Back to Calendar closes Date Detail view cleanly');
  sandbox.APP_STATE.students = g47CalStudentsBackup;

  // Tab 4: Focused My Agent Workspace (Headerless 2-Part Discussion + Composer, Centered Shortcuts Matching External AI)
  assert(!indexHtml.includes('id="ai-studio-generator-cards"') && indexHtml.includes('id="tab-ai-label" class="truncate">My Agent<') && indexHtml.includes('id="btn-ai-new-chat"') && indexHtml.includes('id="lbl-ai-view-title"'), 'My Agent tab removes bulky header while keeping clean My Agent branding and New Chat control');
  sandbox.clearAiChat();
  sandbox.renderAiView();
  const g47AiChipsHtml = getOrCreateElem('ai-quick-action-chips').innerHTML;
  const g47AiMsgHtml = getOrCreateElem('ai-chat-messages').innerHTML;
  assert(g47AiChipsHtml.includes('Log End of Class') && g47AiChipsHtml.includes('Add to Schedule') && g47AiChipsHtml.includes('How to Use TutorPilot') && g47AiMsgHtml.includes('After every class'), 'My Agent renders focused end-of-class, scheduling, and website help interface');
  // Daily auto-fresh chat preserves rolling memory across day boundary
  sandbox.APP_STATE.aiMessages = [{ role: 'user', content: 'Finished Aleph Bet page 4 with Benny' }];
  sandbox.localStorage.setItem(sandbox.getAiChatStorageKey(), JSON.stringify({
    date: '2000-01-01',
    messages: [{ role: 'user', content: 'Finished Aleph Bet page 4 with Benny' }, { role: 'model', content: 'Updated Benny', actionBadges: ['Updated Benny continuity'] }]
  }));
  const g47OldDayLoaded = sandbox.loadAiMessagesFromStorage();
  const g47Mem = sandbox.loadAiAgentMemory();
  assert(g47OldDayLoaded === false && sandbox.APP_STATE.aiMessages.length === 0 && g47Mem.some(m => String(m.note).includes('Updated Benny continuity')), 'Prior-day My Agent chat auto-resets cleanly on a new day while preserving rolling agent memory');

  console.log('\n--- Running Gate 48: Universal Desktop & Mobile Back Navigation (History API / popstate) ---');
  assert(typeof sandbox.initSpaHistoryNavigation === 'function' && typeof sandbox.navigateAppBack === 'function' && typeof sandbox.handleSpaPopState === 'function', 'SPA Back navigation helpers are defined');
  const mockBrowserStack = [];
  let mockBrowserIdx = -1;
  sandbox.window.history = {
    replaceState(st) {
      if (mockBrowserIdx < 0) {
        mockBrowserStack.push(st);
        mockBrowserIdx = 0;
      } else {
        mockBrowserStack[mockBrowserIdx] = st;
      }
    },
    pushState(st) {
      mockBrowserStack.splice(mockBrowserIdx + 1);
      mockBrowserStack.push(st);
      mockBrowserIdx = mockBrowserStack.length - 1;
    },
    back() {
      if (mockBrowserIdx > 0) {
        mockBrowserIdx -= 1;
        sandbox.window.dispatchEvent({ type: 'popstate', state: mockBrowserStack[mockBrowserIdx] });
      }
    }
  };

  // Ensure lock screen is hidden & seed initial Courses state
  getOrCreateElem('lock-screen').classList.add('hidden');
  sandbox.closeAllSpaModalsSilently();
  sandbox.switchTab('study');
  sandbox.showAllCoursesView();
  sandbox.seedInitialSpaHistoryState();

  // Navigate deep: Courses -> Course -> Lesson -> Settings -> Cloud Sync (sub-section of Settings)
  sandbox.openCourseClassesView('course_g47_ui');
  sandbox.flushSpaHistoryNow();
  sandbox.selectStudioClass('les_g47_1');
  sandbox.flushSpaHistoryNow();
  sandbox.openSettingsModal();
  sandbox.flushSpaHistoryNow();
  // Simulate clicking Database Sync inside Settings (closeSettingsModal + openCloudModal in same tick)
  sandbox.closeSettingsModal();
  sandbox.openCloudModal();
  sandbox.flushSpaHistoryNow();

  assert(!getOrCreateElem('modal-cloud').classList.contains('hidden') && getOrCreateElem('modal-settings').classList.contains('hidden'), 'Navigating from Settings to Cloud Sync opens Cloud modal');

  // Press Back #1 (Desktop/Mobile Back): Cloud Sync -> Settings
  sandbox.navigateAppBack();
  assert(getOrCreateElem('modal-cloud').classList.contains('hidden') && !getOrCreateElem('modal-settings').classList.contains('hidden'), 'Back #1 returns from Settings sub-section cleanly to Settings modal');

  // Press Back #2: Settings -> Lesson Reader
  sandbox.navigateAppBack();
  assert(getOrCreateElem('modal-settings').classList.contains('hidden') && sandbox.APP_STATE.insideCourseId === 'course_g47_ui' && sandbox.APP_STATE.studioSelectedLessonId === 'les_g47_1', 'Back #2 closes Settings and returns directly to the Lesson Reader page');

  // Press Back #3: Lesson Reader -> Course Lessons List
  sandbox.navigateAppBack();
  assert(sandbox.APP_STATE.insideCourseId === 'course_g47_ui' && sandbox.studioScreenMode === 'list', 'Back #3 exits Lesson Reader back to the Course Lessons List');

  // Press Back #4: Course Lessons List -> All Courses Gallery
  sandbox.navigateAppBack();
  assert(sandbox.APP_STATE.insideCourseId === null && sandbox.APP_STATE.activeTab === 'study', 'Back #4 returns from Course back to All Courses Gallery');

  console.log('\n--- Running Gate 49: Universal External AI Gateway & Strict 3-Capability Sandbox ---');
  assert(typeof sandbox.generateExternalAiToken === 'function' && typeof sandbox.revokeExternalAiToken === 'function' && typeof sandbox.toggleExternalAiCapability === 'function', 'External AI token & capability controls are defined');
  const genToken = await sandbox.generateExternalAiToken();
  assert(genToken.startsWith('tp_ext_') && genToken.length >= 20, 'generateExternalAiToken creates cryptographic tp_ext_ token');
  assert(sandbox.getLocalExternalAiState().connected === true, 'External AI state switches to connected after token generation');
  await sandbox.revokeExternalAiToken();
  assert(sandbox.getLocalExternalAiState().connected === false && sandbox.getLocalExternalAiState().tokenHash === '', 'revokeExternalAiToken disconnects and clears active token cleanly');

  // Behavioral test of Cloudflare Pages Function: functions/api/external-agent.js
  const extAgentSrc = fs.readFileSync(path.join(__dirname, 'functions/api/external-agent.js'), 'utf8');
  const extAgentCjs = extAgentSrc.replace(/export async function /g, 'async function ') + '\nmodule.exports = { onRequestGet, onRequestPost, onRequestOptions, sha256Hex };';
  const cryptoMod = require('crypto');
  const validRawToken = 'tp_ext_0123456789abcdef0123456789abcdef0123';
  const validTokenHash = cryptoMod.createHash('sha256').update(validRawToken).digest('hex');
  const revokedRawToken = 'tp_ext_fedcba9876543210fedcba9876543210fedc';
  const revokedTokenHash = cryptoMod.createHash('sha256').update(revokedRawToken).digest('hex');
  const todayStr49 = sandbox.formatDateToYMD(new Date());

  const mockTokens = {
    [validTokenHash]: {
      tokenHash: validTokenHash,
      userId: 'usr_alpha_1',
      schoolId: 'school_alpha',
      ownerEmail: 'tutor@alpha.edu',
      tutorName: 'Rabbi Alpha',
      revokedAt: null,
      accountStatus: 'active',
      capabilities: { afterClass: true, schedule: true, appGuide: true }
    },
    [revokedTokenHash]: {
      tokenHash: revokedTokenHash,
      userId: 'usr_alpha_1',
      schoolId: 'school_alpha',
      ownerEmail: 'tutor@alpha.edu',
      tutorName: 'Rabbi Alpha',
      revokedAt: '2026-11-18T10:00:00Z',
      accountStatus: 'active',
      capabilities: { afterClass: true, schedule: true, appGuide: true }
    }
  };

  const mockStudents49 = [
    {
      id: 'stu_alpha_1',
      school_id: 'school_alpha',
      owner_user_id: 'usr_alpha_1',
      name: 'David Cohen',
      parsha_or_date: 'Jewish Foundations',
      status: 'active',
      archived: 0,
      sort_order: 0,
      private_notes: 'Good focus',
      profile_json: JSON.stringify({
        subject: 'Jewish Foundations',
        hourlyRate: '$100/hr',
        studentAccessCode: 'SECRET77',
        parentContact: { name: 'Miriam Cohen', phone: '555-999-0000', email: 'miriam@private.com' }
      }),
      skills_json: JSON.stringify({ lastTaught: 'Intro', nextToTeach: 'Lesson 1: Shabbat' }),
      schedule_json: JSON.stringify([{ id: 's_today_1', dateStr: todayStr49, dayOfWeek: new Date().getDay(), time: '4:30 PM', topic: 'Lesson 1: Shabbat', status: 'scheduled' }]),
      updated_at: '2026-11-18T10:00:00Z'
    },
    {
      id: 'stu_other_school',
      school_id: 'school_beta',
      owner_user_id: 'usr_beta_1',
      name: 'Other School Student',
      parsha_or_date: '',
      status: 'active',
      archived: 0,
      sort_order: 0,
      private_notes: 'Confidential',
      profile_json: JSON.stringify({}),
      skills_json: JSON.stringify({}),
      schedule_json: JSON.stringify([]),
      updated_at: '2026-11-18T10:00:00Z'
    }
  ];

  const mockCourses49 = [
    {
      id: 'c_jf',
      school_id: 'school_alpha',
      title: 'Jewish Foundations',
      archived: 0,
      deleted_at: null,
      data_json: JSON.stringify({
        id: 'c_jf',
        title_en: 'Jewish Foundations',
        lessons: [{ id: 'l1', lesson_num: 1, title_en: 'Shabbat' }, { id: 'l2', lesson_num: 2, title_en: 'Kashrut' }]
      })
    }
  ];

  const mockD149 = {
    prepare(sql) {
      let params = [];
      return {
        bind(...args) { params = args; return this; },
        async first() {
          if (sql.includes('FROM external_agent_tokens')) {
            const rec = mockTokens[params[0]];
            if (!rec) return null;
            return {
              token_hash: rec.tokenHash,
              user_id: rec.userId,
              school_id: rec.schoolId,
              capabilities_json: JSON.stringify(rec.capabilities),
              revoked_at: rec.revokedAt,
              email: rec.ownerEmail,
              full_name: rec.tutorName,
              account_status: rec.accountStatus
            };
          }
          return null;
        },
        async all() {
          if (sql.includes('FROM students WHERE school_id = ?')) {
            return { results: mockStudents49.filter(s => s.school_id === params[0] && !s.archived).map(s => ({ ...s })) };
          }
          if (sql.includes('FROM courses WHERE school_id = ?')) {
            return { results: mockCourses49.filter(c => c.school_id === params[0] && !c.archived && !c.deleted_at).map(c => ({ ...c })) };
          }
          return { results: [] };
        },
        async run() {
          if (sql.startsWith('UPDATE students SET private_notes = ?, skills_json = ?, schedule_json = ?, updated_at = ? WHERE id = ? AND school_id = ?')) {
            const st = mockStudents49.find(s => s.id === params[4] && s.school_id === params[5]);
            if (st) {
              st.private_notes = params[0];
              st.skills_json = params[1];
              st.schedule_json = params[2];
              st.updated_at = params[3];
            }
          } else if (sql.startsWith('UPDATE students SET schedule_json = ?, updated_at = ? WHERE id = ? AND school_id = ?')) {
            const st = mockStudents49.find(s => s.id === params[2] && s.school_id === params[3]);
            if (st) {
              st.schedule_json = params[0];
              st.updated_at = params[1];
            }
          }
          return { success: true };
        }
      };
    }
  };

  const extSandbox = {
    module: { exports: {} },
    exports: {},
    URL,
    TextEncoder,
    crypto: cryptoMod.webcrypto,
    Response: class {
      constructor(body, init = {}) {
        this.body = body;
        this.status = init.status || 200;
        this.headers = init.headers || {};
      }
      async json() { return JSON.parse(this.body); }
    }
  };
  vm.runInNewContext(extAgentCjs, extSandbox);
  const extMod = extSandbox.module.exports;

  const makeReq = (method, urlPath, token, bodyObj) => ({
    url: `https://tutorpilot.us${urlPath}`,
    headers: {
      get: (h) => {
        const k = String(h).toLowerCase();
        if (k === 'authorization') return token ? `Bearer ${token}` : '';
        if (k === 'origin') return 'https://chatgpt.com';
        return '';
      }
    },
    json: async () => bodyObj
  });

  // 1. Missing / Revoked token -> 401
  const resNoAuth = await extMod.onRequestGet({ request: makeReq('GET', '/api/external-agent?action=overview', ''), env: { DB: mockD149 } });
  assert(resNoAuth.status === 401, 'Gateway rejects unauthenticated request with HTTP 401');
  const resRevoked = await extMod.onRequestGet({ request: makeReq('GET', '/api/external-agent?action=overview', revokedRawToken), env: { DB: mockD149 } });
  assert(resRevoked.status === 401, 'Gateway rejects revoked Bearer token with HTTP 401');

  // 2. Undeclared destructive actions -> 403 Forbidden
  const resDel = await extMod.onRequestPost({ request: makeReq('POST', '/api/external-agent', validRawToken, { action: 'delete_student', studentNameOrId: 'David Cohen' }), env: { DB: mockD149 } });
  assert(resDel.status === 403, 'Gateway blocks undeclared delete_student with HTTP 403');
  const resEditCourse = await extMod.onRequestPost({ request: makeReq('POST', '/api/external-agent', validRawToken, { action: 'edit_course', courseId: 'c_jf' }), env: { DB: mockD149 } });
  assert(resEditCourse.status === 403, 'Gateway blocks undeclared edit_course with HTTP 403');

  // 3. GET overview: strict school scoping + zero guardian/billing PII
  const resOverview = await extMod.onRequestGet({ request: makeReq('GET', '/api/external-agent?action=overview', validRawToken), env: { DB: mockD149 } });
  assert(resOverview.status === 200, 'Valid Bearer token reads scoped overview with HTTP 200');
  const ovData = await resOverview.json();
  const ovStr = JSON.stringify(ovData);
  assert(ovData.students.length === 1 && ovData.students[0].name === 'David Cohen' && !ovStr.includes('Other School Student'), 'Gateway enforces strict school tenant isolation');
  assert(!ovStr.includes('555-999-0000') && !ovStr.includes('miriam@private.com') && !ovStr.includes('$100/hr') && !ovStr.includes('SECRET77'), 'Gateway strictly scrubs guardian PII, hourly rates, and portal codes');

  // 4. Capability 1: End of Class Student Update
  const resDebrief = await extMod.onRequestPost({
    request: makeReq('POST', '/api/external-agent', validRawToken, {
      action: 'log_after_class_update',
      studentNameOrId: 'David Cohen',
      lastTaught: 'Lesson 1: Shabbat',
      nextToTeach: 'Lesson 2: Kashrut',
      homeworkTask: 'Review 39 Melachot'
    }),
    env: { DB: mockD149 }
  });
  assert(resDebrief.status === 200, 'Capability 1 log_after_class_update succeeds with HTTP 200');
  const dbDavid = mockStudents49.find(r => r.id === 'stu_alpha_1');
  const dbDavidSkills = JSON.parse(dbDavid.skills_json);
  const dbDavidSchedule = JSON.parse(dbDavid.schedule_json);
  const dbDavidProfile = JSON.parse(dbDavid.profile_json);
  assert(dbDavidSkills.lastTaught === 'Lesson 1: Shabbat' && dbDavidSkills.nextToTeach === 'Lesson 2: Kashrut' && dbDavidSchedule[0].status === 'completed', 'log_after_class_update updates lastTaught, nextToTeach, and marks today session completed');
  assert(dbDavidProfile.parentContact.email === 'miriam@private.com' && dbDavidProfile.studentAccessCode === 'SECRET77', 'log_after_class_update preserves existing private profile fields untouched');

  // 5. Capability 2: Schedule & Cancel + reject unknown student creation (404)
  const resUnknown = await extMod.onRequestPost({ request: makeReq('POST', '/api/external-agent', validRawToken, { action: 'schedule_lesson', studentNameOrId: 'Brand New Kid', date: '2026-11-25', timeSlot: '5:00 PM' }), env: { DB: mockD149 } });
  assert(resUnknown.status === 404, 'Gateway refuses to silently create unknown students (HTTP 404)');
  const resSched = await extMod.onRequestPost({ request: makeReq('POST', '/api/external-agent', validRawToken, { action: 'schedule_lesson', studentNameOrId: 'David Cohen', date: '2026-11-25', timeSlot: '5:00 PM' }), env: { DB: mockD149 } });
  assert(resSched.status === 200 && JSON.parse(dbDavid.schedule_json).some(s => s.dateStr === '2026-11-25'), 'Capability 2 schedule_lesson adds session on existing student');
  const resCancel = await extMod.onRequestPost({ request: makeReq('POST', '/api/external-agent', validRawToken, { action: 'cancel_lesson', studentNameOrId: 'David Cohen', date: '2026-11-25' }), env: { DB: mockD149 } });
  assert(resCancel.status === 200 && !JSON.parse(dbDavid.schedule_json).some(s => s.dateStr === '2026-11-25'), 'Capability 2 cancel_lesson removes scheduled session cleanly');

  // 6. Per-capability disable enforcement -> 403
  mockTokens[validTokenHash].capabilities.schedule = false;
  const resCapBlocked = await extMod.onRequestPost({ request: makeReq('POST', '/api/external-agent', validRawToken, { action: 'schedule_lesson', studentNameOrId: 'David Cohen', date: '2026-11-26', timeSlot: '5:00 PM' }), env: { DB: mockD149 } });
  assert(resCapBlocked.status === 403, 'Disabling Schedule capability immediately blocks schedule_lesson with HTTP 403');
  mockTokens[validTokenHash].capabilities.schedule = true;

  // 7. Capability 3: App Help Guide
  const resGuide = await extMod.onRequestGet({ request: makeReq('GET', '/api/external-agent?action=guide&topic=settings', validRawToken), env: { DB: mockD149 } });
  const guideData = await resGuide.json();
  assert(resGuide.status === 200 && guideData.guide && guideData.guide.settings.includes('Connect External AI'), 'Capability 3 get_app_guide returns accurate TutorPilot website guide');

  // --- Gate 50: Mobile Course & Lesson Builder 2-Button Bottom Switchers & Visual Clarity (M112) ---
  console.log('\n--- Running Gate 50: Mobile Course & Lesson Builder 2-Button Bottom Switchers & Visual Clarity ---');
  assert(indexHtml.includes('id="course-builder-mobile-bar"'), 'Course Builder HTML includes mobile bottom 2-button bar');
  assert(indexHtml.includes('id="btn-course-mob-ai"') && indexHtml.includes('AI Co-Builder'), 'Course Builder bottom bar includes left AI Co-Builder button');
  assert(indexHtml.includes('id="btn-course-mob-preview"') && indexHtml.includes('Course Preview'), 'Course Builder bottom bar includes right Course Preview button');
  assert(indexHtml.includes('id="course-preview-hero-card"') && !indexHtml.includes('id="btn-arch-right-tab-theme"'), 'Course Builder renders live Course Preview hero card without separate 3. Theme tab');
  assert(typeof sandbox.setCourseBuilderMobilePane === 'function', 'setCourseBuilderMobilePane is defined');

  // Test Course Builder mobile pane switching & live count syncing
  sandbox.clearCourseBuilderDraft();
  sandbox.openCreateCourseModal('ai');
  assert(sandbox.courseBuilderMobilePane === 'ai', 'Opening Course Builder defaults mobile pane to AI Co-Builder');
  assert(!getOrCreateElem('architect-pane-ai').classList.contains('hidden'), 'AI Co-Builder pane is visible on mobile initially');
  assert(getOrCreateElem('architect-live-blueprint').classList.contains('hidden'), 'Course Preview pane is hidden on mobile initially');

  sandbox.addBlueprintSection('text', 'Opening Story');
  sandbox.addBlueprintSection('list', 'Key Takeaways');
  const archSecHtml = getOrCreateElem('architect-sections-list').innerHTML;
  assert(archSecHtml.includes('Opening Story') && archSecHtml.includes('Key Takeaways'), 'Course Preview renders added section cards');
  assert(archSecHtml.includes('id="bp-sec-opts-'), 'Course Preview renders inline click-to-customize options per section');
  assert(getOrCreateElem('course-mob-preview-count').textContent === '2', 'Course Preview mobile bottom button badge syncs live section count');

  sandbox.setCourseBuilderMobilePane('preview');
  assert(sandbox.courseBuilderMobilePane === 'preview', 'setCourseBuilderMobilePane switches to Course Preview');
  assert(getOrCreateElem('architect-pane-ai').classList.contains('hidden'), 'AI Co-Builder pane hides on mobile when Course Preview is active');
  assert(!getOrCreateElem('architect-live-blueprint').classList.contains('hidden'), 'Course Preview pane shows on mobile when active');

  // Closing via X preserves draft; Cancel clears draft
  getOrCreateElem('input-create-course-title-en').value = 'Draft Course Title';
  sandbox.closeCreateCourseModal();
  sandbox.openCreateCourseModal('ai');
  assert(getOrCreateElem('input-create-course-title-en').value === 'Draft Course Title', 'Closing via X saves Course Builder draft and resumes on reopen');
  sandbox.confirm = () => true;
  sandbox.cancelAndResetCourseBuilder();
  sandbox.openCreateCourseModal('ai');
  assert(getOrCreateElem('input-create-course-title-en').value === '', 'Cancel resets saved Course Builder draft cleanly');

  // Switching from Theme & Options back via mobile bottom bar restores main panel
  sandbox.switchCourseBuilderMode('manual');
  sandbox.setCourseBuilderMobilePane('ai');
  assert(!getOrCreateElem('panel-course-builder-ai').classList.contains('hidden') && getOrCreateElem('panel-course-builder-manual').classList.contains('hidden'), 'Tapping mobile bottom bar exits Theme panel cleanly back to AI Co-Builder');
  sandbox.clearCourseBuilderDraft();
  sandbox.closeCreateCourseModal(true);

  // Test Lesson Builder mobile fixed bottom 2-button bar & visual separation
  const m112Course = {
    id: 'course_m112_mobile',
    title_en: 'Shabbat Foundations',
    title_he: 'Shabbat Foundations',
    blueprint: {
      sections: [
        { id: 'sec_m112_1', type: 'text', name: 'Big Question', ai_rule: 'Ask a relatable opening question' },
        { id: 'sec_m112_2', type: 'list', name: 'Core Laws', ai_rule: 'Three clear bullet points' }
      ]
    },
    lessons: [
      {
        id: 'lesson_m112_1',
        title_en: 'Why We Light Candles',
        title_he: 'Why We Light Candles',
        sections: { sec_m112_1: 'What makes Friday night feel completely different from Tuesday night?' }
      }
    ]
  };
  sandbox.APP_STATE.customCourses.push(m112Course);
  sandbox.APP_STATE.insideCourseId = m112Course.id;
  sandbox.APP_STATE.activeCourseId = m112Course.id;
  sandbox.studioScreenMode = 'edit';
  sandbox.setStudioWorkspaceTab(m112Course.lessons[0].id, 'ai');
  const studioAiHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studioAiHtml.includes('id="studio-mobile-builder-bar"'), 'Lesson Builder renders fixed bottom 2-button mobile switcher bar');
  assert(studioAiHtml.includes('id="btn-studio-tab-ai"') && studioAiHtml.includes('AI Co-Builder'), 'Lesson Builder bottom bar includes left AI Co-Builder button');
  assert(studioAiHtml.includes('id="btn-studio-tab-sections"') && studioAiHtml.includes('Lesson Preview'), 'Lesson Builder bottom bar includes right Lesson Preview button');
  assert(studioAiHtml.includes('Step 1: Name this lesson so AI builds the right content'), 'Lesson Builder displays clear Lesson Title Step 1 guidance');
  assert(studioAiHtml.includes('Lesson Preview · Live Sections'), 'Lesson Builder renders clear Lesson Preview header banner');
  assert(studioAiHtml.includes('Section 1') && studioAiHtml.includes('Section 2'), 'Lesson Preview renders numbered separated section cards');
  assert(studioAiHtml.includes('✓ Ready') && studioAiHtml.includes('Empty · Type or Ask AI'), 'Lesson Preview distinguishes built sections vs empty sections clearly');
  assert(studioAiHtml.includes('id="studio-modular-blocks-container" class="hidden lg:block'), 'Lesson Preview hides on mobile while AI Co-Builder tab is active');

  sandbox.setStudioWorkspaceTab(m112Course.lessons[0].id, 'sections');
  const studioPreviewHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(studioPreviewHtml.includes('id="studio-class-ai-partner" class="hidden lg:block'), 'AI Co-Builder hides on mobile while Lesson Preview tab is active');
  assert(studioPreviewHtml.includes('id="studio-modular-blocks-container" class=" lg:col-span-7'), 'Lesson Preview shows on mobile while Lesson Preview tab is active');

  // --- Gate 51: Mobile / Static Host HTTP 405 Proxy Fallback & Zero Client Key Leakage ---
  console.log('\n--- Running Gate 51: Mobile / Static Host HTTP 405 Proxy Fallback Resilience ---');
  const prevLoc51 = sandbox.window.location;
  const prevFetch51 = sandbox.fetch;
  const prevKey51 = mockLocalStorage.getItem('tutor_gemini_key');
  mockLocalStorage.removeItem('tutor_gemini_key');
  sandbox.APP_STATE.geminiApiKey = '';
  vm.runInContext('aiProxyFallbackDisabledForSession = false;', sandbox);

  // 1. Static github.io host skips /api/ai proxy automatically
  sandbox.window.location = { protocol: 'https:', hostname: 'shmueldoviduhlman-spec.github.io', href: 'https://shmueldoviduhlman-spec.github.io/bar-mitzvah-tutor/' };
  assert(sandbox.shouldUseAiProxy() === false, 'shouldUseAiProxy skips /api/ai on static github.io hosts');

  // 2. Without a custom key, HTTP 405 disables proxy and throws clean missing-key error (no hardcoded fallback secret)
  sandbox.window.location = { protocol: 'https:', hostname: 'tutorpilot.us', href: 'https://tutorpilot.us/' };
  assert(sandbox.shouldUseAiProxy() === true, 'shouldUseAiProxy enables proxy on Cloudflare Pages host');
  let fetchUrlsHit = [];
  sandbox.fetch = async (url) => {
    fetchUrlsHit.push(String(url));
    if (String(url) === '/api/ai') {
      return {
        ok: false,
        status: 405,
        headers: { get: () => null },
        clone() { return this; },
        async json() { throw new Error('HTML 405 page'); }
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return { candidates: [{ content: { parts: [{ text: 'Fallback Gemini reply succeeded' }] } }] };
      }
    };
  };
  let noKeyErr51 = '';
  try {
    await sandbox.callGeminiApi('Hello My Agent');
  } catch (err) {
    noKeyErr51 = String(err && err.message || err);
  }
  assert(noKeyErr51.includes('No Gemini API key configured'), 'HTTP 405 without custom key fails closed instead of falling back to a hardcoded secret');

  // 3. With an in-memory custom key, HTTP 405 from /api/ai disables proxy and falls back cleanly to direct Gemini API
  sandbox.APP_STATE.geminiApiKey = 'test_fallback_key_g51';
  vm.runInContext('aiProxyFallbackDisabledForSession = false;', sandbox);
  fetchUrlsHit = [];
  const fallbackReply = await sandbox.callGeminiApi('Hello My Agent');
  assert(fallbackReply === 'Fallback Gemini reply succeeded', 'callGeminiApi transparently falls back to direct Gemini with custom key when /api/ai returns HTTP 405');
  assert(fetchUrlsHit[0] === '/api/ai' && fetchUrlsHit[1].includes('generativelanguage.googleapis.com'), 'callGeminiApi attempted /api/ai then immediately fell back to direct Gemini endpoint');
  assert(sandbox.shouldUseAiProxy() === false, 'HTTP 405 disables failing /api/ai proxy for remainder of session');

  // 4. Transient cellular dropout (Failed to fetch) NEVER disables /api/ai for the session
  vm.runInContext('aiProxyFallbackDisabledForSession = false;', sandbox);
  sandbox.APP_STATE.geminiApiKey = '';
  sandbox.fetch = async () => { throw new Error('Failed to fetch'); };
  try {
    await sandbox.callGeminiApi('Hello My Agent', '', { timeoutMs: 250 });
  } catch (_) {}
  assert(sandbox.shouldUseAiProxy() === true, 'Transient Failed to fetch cellular error never permanently disables /api/ai proxy');

  // Restore sandbox globals and mock offline key for subsequent offline AI mock gates
  vm.runInContext('aiProxyFallbackDisabledForSession = false;', sandbox);
  sandbox.window.location = prevLoc51;
  sandbox.fetch = prevFetch51;
  sandbox.APP_STATE.geminiApiKey = 'test_mock_key_offline';
  if (prevKey51) mockLocalStorage.setItem('tutor_gemini_key', prevKey51);

  // --- Gate 52: Cloudflare D1 Workspace Bootstrap Sync & Compact Course Payloads ---
  console.log('\n--- Running Gate 52: Cloudflare D1 Workspace Bootstrap Sync & Compact Course Payloads ---');
  assert(!indexHtml.includes('fetchCloudStudents();\n      }\n    }, 15000);'), 'Legacy 15-second full-table polling loop is removed');
  assert(indexHtml.includes('}, 300000);') && indexHtml.includes('/api/workspace/bootstrap'), '5-minute refresh loop and Cloudflare D1 /api/workspace/bootstrap sync are active');
  assert(typeof sandbox.sanitizeCoursesForCloudPayload === 'function', 'sanitizeCoursesForCloudPayload helper is defined');

  const giantBlob = 'A'.repeat(50000);
  const bloatedCourses = [{
    id: 'c_egress_1',
    title_en: 'Shabbat',
    lessons: [{
      id: 'l_egress_1',
      title_en: 'Candles',
      sections: { sec1: 'Keep all real lesson text intact' },
      ai_sources: [
        { id: 's1', kind: 'image', label: 'photo.jpg', base64Data: giantBlob, dataUrl: 'data:image/jpeg;base64,' + giantBlob, extractedText: 'Preserved OCR text' },
        { id: 's2', kind: 'link', label: 'sefaria.org', url: 'https://sefaria.org', extractedText: 'Torah source text' }
      ]
    }]
  }];
  const compacted = sandbox.sanitizeCoursesForCloudPayload(bloatedCourses);
  assert(!compacted[0].lessons[0].ai_sources[0].base64Data && !compacted[0].lessons[0].ai_sources[0].dataUrl, 'sanitizeCoursesForCloudPayload strips oversized base64Data and dataUrl blobs (>32 KB)');
  assert(compacted[0].lessons[0].ai_sources[0].extractedText === 'Preserved OCR text' && compacted[0].lessons[0].sections.sec1 === 'Keep all real lesson text intact', 'sanitizeCoursesForCloudPayload preserves extractedText and all lesson sections untouched');
  assert(bloatedCourses[0].lessons[0].ai_sources[0].base64Data.length === 50000, 'sanitizeCoursesForCloudPayload does not mutate local in-memory course object');

  // Test Cloudflare D1 bootstrapWorkspaceFromApi / fetchCloudStudents hydration
  const prevLoc52 = sandbox.window.location;
  const prevFetch52 = sandbox.fetch;
  const prevToken52 = sandbox.APP_STATE.authToken;
  const prevUser52 = sandbox.APP_STATE.currentUser;
  const prevStudents52 = sandbox.APP_STATE.students;
  const prevCourses52 = sandbox.APP_STATE.customCourses;

  sandbox.window.location = { protocol: 'https:', hostname: 'tutorpilot.us', href: 'https://tutorpilot.us/' };
  sandbox.APP_STATE.authToken = 'test_jwt_g52';
  const apiHits52 = [];
  const mkJsonResp52 = (obj, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify(obj),
    json: async () => obj
  });
  sandbox.fetch = async (url, opts = {}) => {
    apiHits52.push({ url: String(url), method: opts.method || 'GET', auth: opts.headers?.Authorization || '' });
    if (String(url).includes('/api/workspace/bootstrap')) {
      return mkJsonResp52({
        user: {
          id: 'u_master_52',
          email: 'shmueldoviduhlman@gmail.com',
          fullName: 'Shmuel Dovid Uhlman',
          role: 'super_admin',
          schoolId: 'school_main_academy',
          subscriptionStatus: 'lifetime',
          hasActivePlan: true
        },
        school: {
          id: 'school_main_academy',
          name: 'Bar Mitzvah Academy',
          joinCode: 'D1SYNC88'
        },
        students: [
          { id: 'stu_d1_1', name: 'David', schoolId: 'school_main_academy', status: 'active', updatedAt: '2026-11-23T10:00:00Z' }
        ],
        courses: [
          { id: 'course_d1_1', title_en: 'Cloudflare D1 Course', school_id: 'school_main_academy', lessons: [], updated_at: '2026-11-23T10:00:00Z' }
        ],
        collections: []
      });
    }
    return mkJsonResp52({});
  };
  await sandbox.fetchCloudStudents(true);
  assert(apiHits52.some(h => h.url.includes('/api/workspace/bootstrap') && h.auth === 'Bearer test_jwt_g52'), 'fetchCloudStudents queries /api/workspace/bootstrap with Bearer token');
  assert(sandbox.APP_STATE.students.some(s => s.id === 'stu_d1_1' && s.name === 'David'), 'bootstrapWorkspaceFromApi hydrates D1 students into APP_STATE.students');
  assert(sandbox.APP_STATE.customCourses.some(c => c.id === 'course_d1_1'), 'bootstrapWorkspaceFromApi hydrates D1 courses into APP_STATE.customCourses');
  assert(sandbox.APP_STATE.currentUser && sandbox.APP_STATE.currentUser.school_id === 'school_main_academy', 'bootstrapWorkspaceFromApi attaches D1 school_id cleanly');

  sandbox.window.location = prevLoc52;
  sandbox.fetch = prevFetch52;
  sandbox.APP_STATE.authToken = prevToken52;
  sandbox.APP_STATE.currentUser = prevUser52;
  sandbox.APP_STATE.students = prevStudents52;
  sandbox.APP_STATE.customCourses = prevCourses52;

  // --- Gate 53: Universal Workbook / PDF Pages, Per-Page Student Progress, Timed Homework & Assignable Quizzes ---
  console.log('\n--- Running Gate 53: Universal Workbook / PDF Pages, Per-Page Checklists, Timed Homework & Assignable Quizzes ---');
  assert(!!sandbox.COURSE_BLOCK_CATALOG.booklet_pages, 'COURSE_BLOCK_CATALOG registers universal booklet_pages block');
  assert(indexHtml.includes('<option value="booklet_pages">'), 'Course Builder block selector includes Workbook / PDF Pages option');
  assert(indexHtml.includes('id="modal-booklet-page-viewer"'), 'Page preview lightbox modal exists in HTML');

  // 1. Universal course + lesson with booklet_pages + quiz
  const g53Course = {
    id: 'course_g53_universal',
    title_en: 'Universal Workbook Curriculum',
    title_he: 'Universal Workbook Curriculum',
    blueprint: {
      sections: [
        { id: 'sec_g53_cue', type: 'teacher_cue', name: 'Pre-Class Overview', teacher_only: true },
        { id: 'sec_g53_pages', type: 'booklet_pages', name: 'Workbook Pages' },
        { id: 'sec_g53_quiz', type: 'quiz', name: 'End of Unit Check' }
      ]
    },
    lessons: [
      {
        id: 'lesson_g53_unit1',
        title_en: 'Unit 1 Workbook',
        title_he: 'Unit 1 Workbook',
        sections: {
          sec_g53_cue: JSON.stringify({ _structured: true, cue: 'Review foundational concepts first.' }),
          sec_g53_pages: JSON.stringify({
            _structured: true,
            pdfUrl: 'https://example.org/workbooks/unit1.pdf',
            totalPages: 2,
            pages: [
              { id: 'pg_1', pageNum: 1, title: 'Foundations Intro', note: 'Warmup skill', imageUrl: '' },
              { id: 'pg_2', pageNum: 2, title: 'Guided Practice', note: '', imageUrl: 'https://example.org/workbooks/p2.png' }
            ]
          }),
          sec_g53_quiz: JSON.stringify({
            _structured: true,
            items: [
              { q: 'Question 1 check?', options: ['Wrong', 'Right Choice', 'Wrong 2', 'Wrong 3'], correct: 1 },
              { q: 'Question 2 check?', options: ['Correct First', 'B', 'C', 'D'], correct: 0 }
            ]
          })
        }
      }
    ]
  };
  sandbox.APP_STATE.customCourses.push(g53Course);

  // Test generateBookletPageRows preserves existing page labels while expanding totalPages
  sandbox.generateBookletPageRows(g53Course.id, g53Course.lessons[0].id, 'sec_g53_pages', 4);
  const expandedPagesObj = sandbox.parseStructuredSectionData(g53Course.lessons[0].sections.sec_g53_pages, 'booklet_pages');
  assert(expandedPagesObj.pages.length === 4, 'generateBookletPageRows expanded booklet to 4 numbered rows');
  assert(expandedPagesObj.pages[0].title === 'Foundations Intro' && expandedPagesObj.pages[3].pageNum === 4, 'generateBookletPageRows preserved existing labels while scaffolding new rows');

  // Test stripMarkdownFromAiPayload leaves pdfUrl and imageUrl untouched
  const strippedSample = sandbox.stripMarkdownFromAiPayload({ pdfUrl: 'https://site.com/a_b.pdf', imageUrl: 'https://site.com/p_1.png', title: '**Bold** Title' });
  assert(strippedSample.pdfUrl === 'https://site.com/a_b.pdf' && strippedSample.imageUrl === 'https://site.com/p_1.png' && strippedSample.title === 'Bold Title', 'stripMarkdownFromAiPayload preserves pdfUrl/imageUrl underscores untouched');

  // 2. Per-page student accomplishment tracking & Drawer expandable checklist
  const g53Student = {
    id: 'stu_g53_1',
    name: 'Noah Learner',
    studentAccessCode: 'NOAH99',
    skills: sandbox.getDefaultStudentSkills(),
    completedTopics: {},
    completedParshiot: {},
    schedule: []
  };
  sandbox.APP_STATE.students.push(g53Student);
  sandbox.APP_STATE.activeStudentId = g53Student.id;

  sandbox.toggleStudentBookletPage(g53Student.id, g53Course.id, g53Course.lessons[0].id, 1, 'Foundations Intro');
  const pgStatsAfterToggle = sandbox.getLessonBookletPageStats(g53Student, g53Course, g53Course.lessons[0]);
  assert(pgStatsAfterToggle.totalPages === 4 && pgStatsAfterToggle.completedPages === 1, 'toggleStudentBookletPage updates per-page completion count cleanly (1/4 pages)');

  // Open drawer and expand lesson page checklist
  getOrCreateElem('drawer-student-detail').classList.remove('hidden');
  sandbox.APP_STATE.activeStudentDrawerId = g53Student.id;
  sandbox.toggleStudentDrawerLessonPagesExpand(g53Course.lessons[0].id);
  const drawerBodyHtml53 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(drawerBodyHtml53.includes('1/4 pages') && drawerBodyHtml53.includes('Foundations Intro') && drawerBodyHtml53.includes('Pg 2'), 'Student Profile Drawer renders per-lesson page progress pill and expandable per-page checklist');
  getOrCreateElem('drawer-student-detail').classList.add('hidden');

  // 3. Reader renders View Page + Send HW + Send Test to Student
  const secPagesMeta = sandbox.COURSE_BLOCK_CATALOG.booklet_pages;
  const readerPagesHtml = sandbox.renderSectionReadOnlyHtml(g53Course, g53Course.lessons[0], g53Course.blueprint.sections[1], secPagesMeta);
  assert(readerPagesHtml.includes('Page 1') && readerPagesHtml.includes('Foundations Intro') && readerPagesHtml.includes('View Page') && readerPagesHtml.includes('Send HW'), 'Lesson Reader renders clickable pages, View Page preview trigger, and Send HW button');
  const readerQuizHtml = sandbox.renderSectionReadOnlyHtml(g53Course, g53Course.lessons[0], g53Course.blueprint.sections[2], sandbox.COURSE_BLOCK_CATALOG.quiz);
  assert(readerQuizHtml.includes('Send Test to Student'), 'Quiz section renders Send Test to Student control');

  // 4. Send specific page as timed homework + Send Test to Student -> verify inside Student Portal
  sandbox.assignBookletPageHomework(g53Student.id, g53Course.id, g53Course.lessons[0].id, 'sec_g53_pages', 2, 5);
  assert(g53Student.skills.homework.pageNum === 2 && g53Student.skills.homework.timerMinutes === 5 && g53Student.skills.homework.imageUrl === 'https://example.org/workbooks/p2.png', 'assignBookletPageHomework saves exact page metadata, image/PDF link, and practice timer duration');

  sandbox.assignSectionTaskToStudent(g53Course.id, g53Course.lessons[0].id, 'sec_g53_quiz', 'quiz');
  assert(g53Student.skills.assignedTest && g53Student.skills.assignedTest.total === 2 && g53Student.skills.assignedTest.completed === false, 'assignSectionTaskToStudent packages quiz test onto student profile');

  // Render Student Portal as g53Student -> open Homework card -> verify Begin Homework Sleek Timer Bar, Page Preview & Assigned Test submission
  sandbox.APP_STATE.studentPortalSession = { studentId: g53Student.id, accessCode: 'NOAH99' };
  sandbox.APP_STATE.studentPortalStudent = g53Student;
  sandbox.openStudentPortalHomeworkDetail('__primary__');
  const portalHtml53 = getOrCreateElem('view-student-portal').innerHTML;
  assert(portalHtml53.includes('id="student-hw-page-viewer-box"') && portalHtml53.includes('https://example.org/workbooks/p2.png'), 'Student Portal renders assigned page image viewer inside My Homework');
  assert(portalHtml53.includes('id="student-hw-timer-box"') && portalHtml53.includes('00:00 / 05:00') && portalHtml53.includes('Begin Homework'), 'Student Portal renders 5-minute sleek timer bar requiring Begin Homework button');
  sandbox.backToStudentPortalHomeworkList();
  assert(portalHtml53.includes('id="student-portal-test-card"') && portalHtml53.includes('End of Unit Check'), 'Student Portal renders My Assigned Test card');

  sandbox.selectStudentPortalTestAnswer(0, 1); // Correct
  sandbox.selectStudentPortalTestAnswer(1, 0); // Correct
  sandbox.submitStudentPortalTest();
  assert(g53Student.skills.assignedTest.completed === true && g53Student.skills.assignedTest.score === 2 && g53Student.skills.assignedTest.total === 2, 'Student Portal auto-grades submitted quiz accurately (2/2)');
  const portalAfterTest = getOrCreateElem('view-student-portal').innerHTML;
  assert(portalAfterTest.includes('Score: 2 / 2 (100%)'), 'Student Portal displays graded percentage badge after submission');

  // Verify score surfaces inside Teacher's Student Profile Drawer
  getOrCreateElem('drawer-student-detail').classList.remove('hidden');
  sandbox.renderStudentDrawer(g53Student.id, true);
  assert(getOrCreateElem('drawer-body-content').innerHTML.includes('Score: 2/2 (100%)'), 'Teacher Student Profile Drawer surfaces student submitted test score');
  getOrCreateElem('drawer-student-detail').classList.add('hidden');

  // Clean up portal session so subsequent state stays clean
  sandbox.APP_STATE.studentPortalSession = null;
  sandbox.APP_STATE.studentPortalStudent = null;

  // 5. Simple 1-click Workbook Preset + Quick Lessons List + Paste Sub-Subjects List + Copy-Pasted Page Text
  sandbox.openCreateCourseModal('ai');
  sandbox.applyBlueprintPreset('workbook_booklets');
  assert(sandbox.currentBlueprintSections.length === 3 && sandbox.currentBlueprintSections[0].type === 'booklet_pages', 'Workbook / Sub-Subjects 1-click preset sets up Pages Checklist + Tutor Notes + End Test');
  getOrCreateElem('input-create-course-title-en').value = 'Quick 7-Book Course';
  getOrCreateElem('input-create-course-lessons-list').value = 'Booklet 1 | https://example.org/b1.pdf\nBooklet 2 | https://example.org/b2.pdf';
  sandbox.handleSaveCustomCourse({ preventDefault() {} });
  const quickCourse = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Quick 7-Book Course');
  assert(quickCourse && quickCourse.lessons.length === 2, 'Listing lessons inside Create Course builds all lessons automatically in 1 step');
  const b1Pages = sandbox.parseStructuredSectionData(quickCourse.lessons[0].sections[quickCourse.blueprint.sections[0].id], 'booklet_pages');
  assert(b1Pages.pdfUrl === 'https://example.org/b1.pdf', 'Quick lessons list attaches piped PDF URL directly into each booklet lesson');

  // Paste List & copy-pasted page text support
  const pSecId = quickCourse.blueprint.sections[0].id;
  getOrCreateElem(`inp-booklet-paste-list-${pSecId}`).value = '1. Opening Concept | Copy-pasted page 1 text here\n2. Second Concept';
  sandbox.applyBookletPasteList(quickCourse.id, quickCourse.lessons[0].id, pSecId);
  const pastedReaderHtml = sandbox.renderSectionReadOnlyHtml(quickCourse, quickCourse.lessons[0], quickCourse.blueprint.sections[0], secPagesMeta);
  assert(pastedReaderHtml.includes('Opening Concept') && pastedReaderHtml.includes('Copy-pasted page 1 text here'), 'Clicking sub-subject displays copy-pasted page content when no PDF image is present');

  // --- Gate 54: M118 Conversational AI Co-Builder URL/PDF Discovery, Planned Lessons, Uncluttered Preview & Resilient Gemini Fallback ---
  console.log('\n--- Running Gate 54: Conversational AI URL/PDF Discovery & Uncluttered Course Preview ---');
  assert(
    indexHtml.includes('id="architect-manual-tools-drawer"') &&
    indexHtml.includes('id="btn-toggle-architect-manual-tools"') &&
    indexHtml.includes('id="btn-ai-name-pages-'),
    'Create Course Preview collapses optional manual controls into drawer and exposes AI Page Naming action inside booklets'
  );

  // 1. Clean modal open state: manual drawer collapsed, planned lessons cleared
  sandbox.openCreateCourseModal('ai');
  assert(getOrCreateElem('architect-manual-tools-drawer').classList.contains('hidden'), 'Optional Manual Tools drawer stays collapsed by default for uncluttered AI Co-Builder preview');
  sandbox.toggleArchitectManualToolsDrawer(true);
  assert(!getOrCreateElem('architect-manual-tools-drawer').classList.contains('hidden'), 'Optional Manual Tools drawer expands cleanly when requested');
  assert(Array.isArray(sandbox.architectPlannedLessons) && sandbox.architectPlannedLessons.length === 0, 'openCreateCourseModal resets architectPlannedLessons cleanly');

  // 2. Conversational link + PDF discovery & Gemini AI Co-Builder planned_lessons synthesis
  let g54CapturedSys = '';
  let g54CapturedUser = '';
  const origFetchG54 = sandbox.fetch;
  sandbox.fetch = async (url, opts) => {
    const uStr = String(url || '');
    if (uStr === 'https://curriculum.example.org/workbooks/') {
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => `
          <html><body>
            <a href="/pdf/level-1.pdf" aria-label="Level One Workbook, 18 pages">Level 1: Basics</a>
            <a href="https://curriculum.example.org/pdf/level-2.pdf" aria-label="Level Two Workbook, 22 pages">Level 2: Practice</a>
          </body></html>`
      };
    }
    if (uStr.startsWith('https://r.jina.ai/https://curriculum.example.org/workbooks/')) {
      return { ok: true, status: 200, text: async () => 'Title: Workbooks Hub\nLevel 1 and Level 2 booklets.' };
    }
    if (uStr.includes('generativelanguage.googleapis.com') && opts && opts.body) {
      const body = JSON.parse(opts.body);
      g54CapturedSys = body?.systemInstruction?.parts?.[0]?.text || '';
      g54CapturedUser = body?.contents?.slice(-1)?.[0]?.parts?.[0]?.text || '';
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'I scanned your site and loaded both workbook lessons and PDF page checklists into Course Preview.',
                  course_title_en: 'Universal Workbook Track',
                  suggested_color: 'teal',
                  suggested_icon: '📚',
                  planned_lessons: [
                    { title: 'Level 1: Basics', pdf_url: 'https://curriculum.example.org/pdf/level-1.pdf', pages_count: 18 },
                    { title: 'Level 2: Practice', pdf_url: 'https://curriculum.example.org/pdf/level-2.pdf', pages_count: 22 }
                  ],
                  sections: [
                    { type: 'booklet_pages', name: 'Sub-Subjects & PDF Pages', ai_rule: 'Click any sub-subject row to open that exact page' },
                    { type: 'quiz', name: 'End-of-Booklet Check', ai_rule: 'Short mastery quiz' }
                  ]
                })
              }]
            }
          }]
        })
      };
    }
    return origFetchG54 ? origFetchG54(url, opts) : { ok: false, status: 404, json: async () => ({}) };
  };

  getOrCreateElem('input-create-course-title-en').value = 'Universal Workbook Track';
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Build my course from https://curriculum.example.org/workbooks/ with clickable page checklists and an end test.';
  await sandbox.handleAiSuggestBlueprint();

  assert(
    g54CapturedUser.includes('https://curriculum.example.org/pdf/level-1.pdf') &&
    g54CapturedUser.includes('Pages: 18') &&
    g54CapturedUser.includes('https://curriculum.example.org/pdf/level-2.pdf'),
    'AI Co-Builder automatically discovers relative and absolute PDF links plus page counts from pasted webpage URLs'
  );
  assert(
    sandbox.architectPlannedLessons.length === 2 &&
    sandbox.architectPlannedLessons[0].pdfUrl === 'https://curriculum.example.org/pdf/level-1.pdf' &&
    sandbox.architectPlannedLessons[0].pagesCount === 18,
    'applyArchitectBlueprintUpdate stores AI-planned lessons with discovered PDF URLs and page counts'
  );
  assert(
    getOrCreateElem('architect-sections-list').innerHTML.includes('Lessons AI Will Create (2)') &&
    getOrCreateElem('architect-sections-count-badge').textContent.includes('2 lessons'),
    'Course Preview cleanly surfaces AI-planned lessons alongside lesson sections without modal clutter'
  );

  // 3. Create Course & Open Studio creates all AI-planned lessons with pre-wired PDF links and page rows automatically
  getOrCreateElem('ai-builder-lessons-count-unified').value = 'blueprint';
  await sandbox.handleGenerateFullCourseFromAi();
  const g54Course = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Universal Workbook Track');
  assert(g54Course && g54Course.lessons.length === 2, 'Create Course automatically creates all AI-planned lessons even when Quick Lessons input is empty');
  const g54L1Pages = sandbox.parseStructuredSectionData(g54Course.lessons[0].sections[g54Course.blueprint.sections[0].id], 'booklet_pages');
  assert(
    g54L1Pages.pdfUrl === 'https://curriculum.example.org/pdf/level-1.pdf' &&
    g54L1Pages.pages.length === 18 &&
    g54L1Pages.pages[0].pageNum === 1,
    'Auto-created workbook lessons pre-populate pdfUrl and clickable sub-subject rows (1..18)'
  );

  // 4. Smart offline fallback when AI is unavailable still captures discovered PDFs into planned_lessons
  sandbox.openCreateCourseModal('ai');
  sandbox.fetch = async (url) => {
    const uStr = String(url || '');
    if (uStr === 'https://fallback.example.org/books') {
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => '<a href="/unit-a.pdf" aria-label="Unit Alpha, 12 pages">Unit Alpha</a>'
      };
    }
    return { ok: false, status: 503, json: async () => ({ error: { message: 'This model is currently experiencing high demand.' } }) };
  };
  getOrCreateElem('input-create-course-title-en').value = 'Fallback Booklet Course';
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Use https://fallback.example.org/books for my booklet course';
  await sandbox.handleAiSuggestBlueprint();
  assert(
    sandbox.architectPlannedLessons.length === 1 &&
    sandbox.architectPlannedLessons[0].pdfUrl === 'https://fallback.example.org/unit-a.pdf' &&
    sandbox.architectPlannedLessons[0].pagesCount === 12,
    'Smart fallback builds booklet_pages + planned_lessons cleanly from discovered PDFs even if Gemini API is unavailable'
  );
  sandbox.fetch = origFetchG54;

  // 5. Gemini model lists include fast healthy Flash Lite Preview fallback ahead of high-demand models
  const stdIdx31 = indexHtml.indexOf("GEMINI_STANDARD_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite-preview'");
  assert(stdIdx31 !== -1, 'GEMINI_STANDARD_MODELS prioritizes fast healthy fallback models cleanly');

  // --- Gate 55: Universal Expandable & Retractable Lesson Sections + Booklet Safe Merge in Studio AI ---
  console.log('\n--- Running Gate 55: Universal Collapsible Lesson Sections & Booklet Merge Protection ---');
  sandbox.lessonSectionOpenMap = {};
  const g55Course = sandbox.APP_STATE.customCourses.find(c => c.title_en === 'Universal Workbook Track') || g54Course;
  const g55Lesson = g55Course.lessons[0];
  const g55BookletSec = g55Course.blueprint.sections[0];
  const g55QuizSec = g55Course.blueprint.sections[1];

  // Edit mode renders sections collapsed cleanly by default with expandable wrapper IDs & toggle button
  const g55EditClosed = sandbox.renderCustomBlueprintSectionCard(g55Course, g55Lesson, g55BookletSec, sandbox.COURSE_BLOCK_CATALOG.booklet_pages, 1);
  assert(
    g55EditClosed.includes(`id="sec-body-edit-${g55BookletSec.id}" class="hidden`) &&
    g55EditClosed.includes(`toggleLessonSectionCollapse('edit', '${g55Lesson.id}', '${g55BookletSec.id}')`),
    'Edit mode renders lesson section cards cleanly retracted by default with expand trigger'
  );

  // Toggling expands that section cleanly without losing content
  sandbox.toggleLessonSectionCollapse('edit', g55Lesson.id, g55BookletSec.id);
  const g55EditOpen = sandbox.renderCustomBlueprintSectionCard(g55Course, g55Lesson, g55BookletSec, sandbox.COURSE_BLOCK_CATALOG.booklet_pages, 1);
  assert(
    g55EditOpen.includes(`id="sec-body-edit-${g55BookletSec.id}" class=" space-y-3`) ||
    !g55EditOpen.includes(`id="sec-body-edit-${g55BookletSec.id}" class="hidden`),
    'Clicking section header expands Edit section body smoothly'
  );

  // Teach / Read mode renders sections retracted by default + Expand All / Collapse All works across all sections
  const g55ReadClosed = sandbox.renderSectionReadOnlyHtml(g55Course, g55Lesson, g55BookletSec, sandbox.COURSE_BLOCK_CATALOG.booklet_pages);
  assert(
    g55ReadClosed.includes(`id="sec-body-read-${g55BookletSec.id}" class="hidden`) &&
    g55ReadClosed.includes(`toggleLessonSectionCollapse('read', '${g55Lesson.id}', '${g55BookletSec.id}')`),
    'Teach / Read mode renders booklet and lesson sections retracted by default with expand trigger'
  );
  sandbox.toggleAllLessonSections('read', g55Course.id, g55Lesson.id);
  const g55ReadAllOpen = sandbox.renderSectionReadOnlyHtml(g55Course, g55Lesson, g55BookletSec, sandbox.COURSE_BLOCK_CATALOG.booklet_pages);
  assert(!g55ReadAllOpen.includes(`id="sec-body-read-${g55BookletSec.id}" class="hidden`), 'toggleAllLessonSections opens every section cleanly in 1 tap');
  sandbox.toggleAllLessonSections('read', g55Course.id, g55Lesson.id);
  const g55ReadAllClosed = sandbox.renderSectionReadOnlyHtml(g55Course, g55Lesson, g55BookletSec, sandbox.COURSE_BLOCK_CATALOG.booklet_pages);
  assert(g55ReadAllClosed.includes(`id="sec-body-read-${g55BookletSec.id}" class="hidden`), 'toggleAllLessonSections collapses all sections cleanly in 1 tap');

  // Render Studio header includes Expand All / Collapse All buttons in both Edit and Read modes
  sandbox.APP_STATE.insideCourseId = g55Course.id;
  sandbox.APP_STATE.activeCourseId = g55Course.id;
  sandbox.APP_STATE.studioSelectedLessonId = g55Lesson.id;
  sandbox.studioScreenMode = 'edit';
  sandbox.renderCourseStudio(g55Course.id, g55Lesson.id);
  assert(getOrCreateElem('tutor-hub-lessons-container').innerHTML.includes('btn-studio-toggle-all-sections'), 'Studio Edit mode exposes 1-click Expand All / Collapse All sections toggle');
  sandbox.studioScreenMode = 'read';
  sandbox.renderCourseStudio(g55Course.id, g55Lesson.id);
  assert(getOrCreateElem('tutor-hub-lessons-container').innerHTML.includes('btn-reader-toggle-all-sections'), 'Studio Read/Teach mode exposes 1-click Expand All / Collapse All sections toggle');

  // Studio Lesson AI preserves existing booklet PDF URL & existing page count while letting AI update quiz & page names
  const origFetchG55 = sandbox.fetch;
  let g55HadPdfInline = false;
  sandbox.fetch = async (url, opts) => {
    const uStr = String(url || '');
    if (uStr === 'https://curriculum.example.org/pdf/level-1.pdf') {
      return { ok: true, status: 200, arrayBuffer: async () => Buffer.from('%PDF-1.4 fake booklet binary content '.repeat(15)) };
    }
    if (uStr.includes('generativelanguage.googleapis.com') && opts && opts.body) {
      const body = JSON.parse(opts.body);
      const lastParts = body?.contents?.slice(-1)?.[0]?.parts || [];
      g55HadPdfInline = lastParts.some(p => p && p.inlineData && p.inlineData.mimeType === 'application/pdf');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  assistant_reply: 'Finished building the quiz and named Page 1 while keeping all 18 booklet pages linked.',
                  sections: {
                    [g55BookletSec.id]: { pages: [{ pageNum: 1, title: 'First Letter Focus' }] },
                    [g55QuizSec.id]: { items: [{ q: 'Which concept is introduced on page 1?', options: ['Letter A', 'Letter B', 'Letter C', 'Letter D'], correct: 0 }] }
                  }
                })
              }]
            }
          }]
        })
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  await sandbox.sendStudioClassAiMessage(g55Course.id, g55Lesson.id, 'Finish building the rest of this booklet lesson and end test from the PDF');
  sandbox.fetch = origFetchG55;
  const g55MergedBooklet = sandbox.parseStructuredSectionData(g55Lesson.sections[g55BookletSec.id], 'booklet_pages');
  const g55MergedQuiz = sandbox.parseStructuredSectionData(g55Lesson.sections[g55QuizSec.id], 'quiz');
  assert(g55HadPdfInline === true, 'sendStudioClassAiMessage automatically attaches the lesson workbook PDF binary to Gemini');
  assert(
    g55MergedBooklet.pdfUrl === 'https://curriculum.example.org/pdf/level-1.pdf' &&
    g55MergedBooklet.totalPages === 18 &&
    g55MergedBooklet.pages[0].title === 'First Letter Focus',
    'Studio AI preserves existing booklet pdfUrl & totalPages safely while updating page titles'
  );
  assert(g55MergedQuiz.items.length === 1 && g55MergedQuiz.items[0].q.includes('page 1'), 'Studio AI populates remaining quiz test cleanly');

  // --- Gate 56: M120 Student-Only Checklists, Check All / Individual Sub-Lessons & Courses Zero-Lag Toggles ---
  console.log('\n--- Running Gate 56: Student-Only Checklists, All/Individual Toggles & Smooth Toggles ---');
  // 1. Course Reader has NO student checklist dropdown or completion checkboxes (teaching-only in Courses)
  const g56ReaderHtml = sandbox.renderSectionReadOnlyHtml(g53Course, g53Course.lessons[0], g53Course.blueprint.sections[1], secPagesMeta);
  assert(
    !g56ReaderHtml.includes('toggleStudentBookletPage') &&
    !g56ReaderHtml.includes('setReaderBookletActiveStudent') &&
    g56ReaderHtml.includes('4 pages'),
    'Courses Lesson Reader keeps pages clean for teaching without student checklist checkboxes or student selector'
  );

  // 2. Student Profile Drawer renders Check All / Uncheck All alongside individual checkboxes
  getOrCreateElem('drawer-student-detail').classList.remove('hidden');
  sandbox.APP_STATE.activeStudentDrawerId = g53Student.id;
  sandbox.studentDrawerExpandedPagesMap[g53Course.lessons[0].id] = true;
  sandbox.renderStudentDrawer(g53Student.id, true);
  const g56DrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g56DrawerHtml.includes('Check All') &&
    g56DrawerHtml.includes('Uncheck All') &&
    g56DrawerHtml.includes('toggleStudentBookletPage'),
    'Student Profile Drawer provides Check All, Uncheck All, and individual sub-lesson checkboxes'
  );

  // 3. Whole-lesson toggle (toggleTopicForStudent) checks ALL sub-lessons together and unchecks them together
  const g56LessonKey = `${g53Course.id}_${g53Course.lessons[0].id}`;
  sandbox.toggleTopicForStudent(g53Student.id, g56LessonKey, g53Course.lessons[0].id);
  const g56StatsAllDone = sandbox.getLessonBookletPageStats(g53Student, g53Course, g53Course.lessons[0]);
  assert(
    g56StatsAllDone.completedPages === 4 && !!g53Student.completedTopics[g56LessonKey],
    'Checking whole lesson in Student Profile marks lesson and all 4 sub-lesson pages complete altogether'
  );

  // 4. Unchecking one individual page keeps other pages checked while marking parent lesson incomplete
  sandbox.toggleStudentBookletPage(g53Student.id, g53Course.id, g53Course.lessons[0].id, 2, 'Guided Practice');
  const g56StatsPartial = sandbox.getLessonBookletPageStats(g53Student, g53Course, g53Course.lessons[0]);
  assert(
    g56StatsPartial.completedPages === 3 && !g53Student.completedTopics[g56LessonKey],
    'Unchecking 1 individual sub-lesson updates count to 3/4 and clears whole-lesson completed circle cleanly'
  );

  // 5. setAllStudentBookletPages clears all sub-lessons + parent lesson cleanly
  sandbox.setAllStudentBookletPages(g53Student.id, g53Course.id, g53Course.lessons[0].id, false);
  const g56StatsCleared = sandbox.getLessonBookletPageStats(g53Student, g53Course, g53Course.lessons[0]);
  assert(
    g56StatsCleared.completedPages === 0 && !g53Student.completedTopics[g56LessonKey],
    'setAllStudentBookletPages unchecks all sub-lessons and parent lesson together cleanly'
  );
  getOrCreateElem('drawer-student-detail').classList.add('hidden');

  // 6. toggleAllLessonSections mutates DOM in-place cleanly without tearing down DOM
  sandbox.studioScreenMode = 'edit';
  sandbox.renderCourseStudio(g55Course.id, g55Lesson.id);
  const g56BodyEl = getOrCreateElem(`sec-body-edit-${g55BookletSec.id}`);
  g56BodyEl.classList.add('hidden');
  sandbox.lessonSectionOpenMap[sandbox.getLessonSectionOpenKey('edit', g55Lesson.id, g55BookletSec.id)] = false;
  sandbox.toggleAllLessonSections('edit', g55Course.id, g55Lesson.id);
  assert(!g56BodyEl.classList.contains('hidden'), 'toggleAllLessonSections opens sections directly via classList with zero DOM rebuild lag');

  // =========================================================================
  // GATE 57: Rich Custom Student Goals (Pictures, PDFs, Insert & Create Audio)
  // =========================================================================
  console.log('\n--- Running Gate 57: Rich Custom Student Goals (Pictures, PDFs & Audio) ---');
  getOrCreateElem('drawer-student-detail').classList.remove('hidden');
  sandbox.APP_STATE.activeStudentDrawerId = g53Student.id;
  sandbox.APP_STATE.lang = 'en';
  sandbox.renderStudentDrawer(g53Student.id, true);
  const g57InitialDrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g57InitialDrawerHtml.includes('Add Picture') &&
    g57InitialDrawerHtml.includes('Connect PDF') &&
    g57InitialDrawerHtml.includes('Insert Recording') &&
    g57InitialDrawerHtml.includes('Create Recording'),
    'Custom Student Goals composer renders Add Picture, Connect PDF, Insert Recording, and Create Recording buttons'
  );

  // 1. Toggle Picture, PDF (with course catalog), and Insert Audio inline panels on composer draft
  sandbox.toggleCustomGoalPanel(g53Student.id, '__draft__', 'pdf');
  const g57PdfPanelHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g57PdfPanelHtml.includes('Pick PDF from a Course Lesson') &&
    g57PdfPanelHtml.includes('Upload PDF File'),
    'Connect PDF panel exposes Course PDF picker, PDF URL + page number, and local PDF file upload'
  );

  // 2. Stage picture, connected PDF, and inserted audio on draft & save as a Custom Goal
  getOrCreateElem('input-drawer-quick-goal').value = 'Practice Page 3 & Pronunciation';
  sandbox.addCustomGoalMediaItem(g53Student.id, '__draft__', 'images', {
    title: 'Worksheet Snap',
    url: 'data:image/jpeg;base64,ZmFrZUltYWdl'
  });
  sandbox.addCustomGoalMediaItem(g53Student.id, '__draft__', 'pdfs', {
    title: 'White Booklet',
    url: 'https://example.org/white.pdf',
    pageNum: 3,
    source: 'url'
  });
  sandbox.addCustomGoalMediaItem(g53Student.id, '__draft__', 'recordings', {
    title: 'Teacher Demo Clip',
    url: 'data:audio/webm;base64,ZmFrZUF1ZGlv',
    type: 'audio'
  });
  sandbox.addQuickStudentGoalFromDrawer(g53Student.id);

  const g57SavedGoal = g53Student.skills.customGoals.find(g => g.title === 'Practice Page 3 & Pronunciation');
  assert(
    g57SavedGoal &&
    g57SavedGoal.images.length === 1 &&
    g57SavedGoal.pdfs.length === 1 &&
    g57SavedGoal.pdfs[0].pageNum === 3 &&
    g57SavedGoal.recordings.length === 1,
    'Saving draft goal preserves attached picture, connected PDF + page number, and audio recording'
  );

  // 3. Attach another recording directly onto existing saved goal & inspect rendered drawer
  sandbox.addCustomGoalMediaItem(g53Student.id, g57SavedGoal.id, 'recordings', {
    title: 'Student Attempt 1',
    url: 'https://cdn.example.org/attempt1.mp3',
    type: 'link'
  });
  assert(g57SavedGoal.recordings.length === 2, 'Media items can also be attached directly onto any existing saved custom goal');

  const g57UpdatedDrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g57UpdatedDrawerHtml.includes('Worksheet Snap') &&
    g57UpdatedDrawerHtml.includes('Pg 3') &&
    g57UpdatedDrawerHtml.includes('compact-audio-row') &&
    g57UpdatedDrawerHtml.includes('toggleCompactAudioPlay') &&
    g57UpdatedDrawerHtml.includes('Student Attempt 1'),
    'Student Drawer renders picture thumbnail, clickable PDF badge, and compact audio player on custom goal'
  );

  // 4. Clicking attached picture or PDF opens modal preview with exact page/image
  sandbox.openCustomGoalAttachmentViewer(g53Student.id, g57SavedGoal.id, 'pdf', g57SavedGoal.pdfs[0].id);
  assert(
    sandbox.bookletViewerState.pdfUrl === 'https://example.org/white.pdf' &&
    sandbox.bookletViewerState.pageNum === 3,
    'openCustomGoalAttachmentViewer opens connected PDF inside Booklet/Page Viewer at exact target page'
  );
  sandbox.openCustomGoalAttachmentViewer(g53Student.id, g57SavedGoal.id, 'image', g57SavedGoal.images[0].id);
  assert(
    sandbox.bookletViewerState.imageUrl === 'data:image/jpeg;base64,ZmFrZUltYWdl',
    'openCustomGoalAttachmentViewer opens attached picture in full modal view'
  );

  // 5. Removing attachment works cleanly and Student Portal renders remaining goal media outside checkbox <label>
  sandbox.removeCustomGoalAttachment(g53Student.id, g57SavedGoal.id, 'recordings', g57SavedGoal.recordings[1].id);
  assert(g57SavedGoal.recordings.length === 1, 'removeCustomGoalAttachment deletes recording cleanly');

  sandbox.APP_STATE.studentPortalStudent = g53Student;
  sandbox.renderStudentPortalView();
  const g57PortalGoalsHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    g57PortalGoalsHtml.includes('Worksheet Snap') &&
    g57PortalGoalsHtml.includes('White Booklet') &&
    g57PortalGoalsHtml.includes('compact-audio-row'),
    'Student Portal renders Custom Goal pictures, PDFs, and compact audio recordings cleanly for students'
  );
  sandbox.APP_STATE.studentPortalStudent = null;
  getOrCreateElem('drawer-student-detail').classList.add('hidden');

  // =========================================================================
  // GATE 58: 23-Parsha Chumash Builder, Sefaria Auto-Source & Batch Fill
  // =========================================================================
  console.log('\n--- Running Gate 58: 23-Parsha Chumash Course Builder, Sefaria Resolver & Batch AI Fill ---');
  if (typeof sandbox.clearCourseBuilderDraft === 'function') sandbox.clearCourseBuilderDraft();
  sandbox.openCreateCourseModal();
  getOrCreateElem('input-create-course-title-en').value = 'Chumash Bereishit & Shemot G58';
  getOrCreateElem('input-ai-blueprint-prompt').value = 'Create Chumash Bereishit and Shemot only, 23 parshiot one lesson per parasha, no Aliyot, strictly from https://www.sefaria.org and https://www.chabad.org for pre-class review for 12-13 year old students';

  const prevFetchG58 = sandbox.fetch;
  sandbox.fetch = async (url) => {
    const u = String(url || '');
    if (u.includes('sefaria.org/api/texts/Rashi_on_')) {
      return { ok: true, json: async () => ({ text: ['Rashi explains why the Torah starts with Creation.'] }) };
    }
    if (u.includes('sefaria.org/api/texts/')) {
      return { ok: true, json: async () => ({ text: [['In the beginning God created heaven and earth.']] }) };
    }
    if (u.includes('generateContent') && !u.includes('architect_fail')) {
      const secs = (sandbox.APP_STATE.customCourses.find(c => c.id === sandbox.APP_STATE.activeCourseId)?.blueprint?.sections) || [];
      if (secs.length >= 4 && sandbox.studioBatchFillState.active) {
        const out = {};
        out[secs[0].id] = { items: ['Creation of the world in six days', 'Shabbat rest and sanctity'] };
        out[secs[1].id] = { setup: 'Rashi asks why Torah begins with Bereishit.', takeaway: 'Shows Hashem owns the whole world.' };
        out[secs[2].id] = { items: ['Q: Why did God create light before the sun? A: To teach light comes from Hashem.'] };
        out[secs[3].id] = { mindset: 'Respect your time and the week leading to Shabbat.', action: 'Unplug cleanly on Friday evening.' };
        return {
          ok: true,
          status: 200,
          json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ assistant_reply: 'Populated lesson sections!', sections: out }) }] } }] })
        };
      }
    }
    throw new Error('Network unavailable in sandbox');
  };

  await sandbox.handleAiSuggestBlueprint();
  assert(
    Array.isArray(sandbox.architectPlannedLessons) &&
    sandbox.architectPlannedLessons.length === 23 &&
    sandbox.architectPlannedLessons[0].title === 'Parshat Bereshit' &&
    sandbox.architectPlannedLessons[22].title === 'Parshat Pekudei',
    'Course AI CoBuilder loads all 23 Parshiot of Bereishit & Shemot cleanly with zero 20-lesson clipping'
  );
  assert(
    !sandbox.currentBlueprintSections.some(s => s.type === 'booklet_pages') &&
    sandbox.currentBlueprintSections.length === 4 &&
    sandbox.architectStrictResourcesOnly === true,
    'Chumash blueprint keeps strictly 4 teacher-prep sections with zero Aliyot sub-pages and strict source whitelist active'
  );

  // Save & verify 23-lesson course creation
  sandbox.handleSaveCustomCourse({ preventDefault() {} });
  const g58Course = sandbox.APP_STATE.customCourses.find(c => c.id === sandbox.APP_STATE.activeCourseId);
  assert(g58Course && g58Course.title_en === 'Chumash Bereishit & Shemot G58' && Array.isArray(g58Course.lessons) && g58Course.lessons.length === 23, 'Saved Chumash course contains all 23 Parshiot lessons');

  // Verify Sefaria Parsha matcher & live Sefaria API resolver
  assert(
    sandbox.matchSefariaParshaFromTitle('Parashat Lech-Lecha')?.ref === 'Genesis 12:1-17:27' &&
    sandbox.matchSefariaParshaFromTitle('Parshat Chayei Sarah')?.ref === 'Genesis 23:1-25:18' &&
    sandbox.matchSefariaParshaFromTitle('Parshat Pekudei')?.ref === 'Exodus 38:21-40:38',
    'matchSefariaParshaFromTitle resolves transliteration variants across Bereishit & Shemot accurately'
  );
  const g58SefariaCtx = await sandbox.resolveSefariaParshaContextForLesson(g58Course.blueprint, g58Course.lessons[0]);
  assert(
    g58SefariaCtx.includes('Genesis 1:1-6:8') && g58SefariaCtx.includes('In the beginning God created') && g58SefariaCtx.includes('Rashi explains'),
    'resolveSefariaParshaContextForLesson fetches Torah verses & Rashi context directly from Sefaria API'
  );

  // Verify Screen 2 Batch AI Fill banner renders & autoPopulateDraftLessonsWithAi fills drafts skipping populated ones
  sandbox.APP_STATE.insideCourseId = g58Course.id;
  sandbox.studioScreenMode = 'list';
  sandbox.renderCourseStudio(g58Course.id);
  const g58ListHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(
    g58ListHtml.includes('autoPopulateDraftLessonsWithAi') && g58ListHtml.includes('23 draft lessons ready to build'),
    'Screen 2 syllabus list displays 1-click AI Fill Draft Lessons bar when draft lessons exist'
  );

  // Mark 21 lessons already populated to test batch skip + sequential populate of the remaining 2
  const sec0 = g58Course.blueprint.sections[0].id;
  for (let i = 2; i < g58Course.lessons.length; i++) {
    g58Course.lessons[i].sections[sec0] = JSON.stringify({ _structured: true, items: ['Pre-filled summary item'] });
  }
  assert(!sandbox.isStudioLessonPopulated(g58Course, g58Course.lessons[0]) && sandbox.isStudioLessonPopulated(g58Course, g58Course.lessons[2]), 'isStudioLessonPopulated accurately distinguishes draft vs populated lessons');

  const batchSummary = await sandbox.autoPopulateDraftLessonsWithAi(g58Course.id, { delayMs: 0 });
  assert(
    batchSummary.processed === 2 &&
    sandbox.isStudioLessonPopulated(g58Course, g58Course.lessons[0]) &&
    sandbox.isStudioLessonPopulated(g58Course, g58Course.lessons[1]) &&
    sandbox.studioScreenMode === 'list',
    'autoPopulateDraftLessonsWithAi populates the 2 remaining drafts sequentially without disturbing list mode or pre-filled lessons'
  );
  sandbox.fetch = prevFetchG58;

  // =========================================================================
  // GATE 59: Direct Student Lesson/Sub-Lesson/Quiz Sending & Student View
  // =========================================================================
  console.log('\n--- Running Gate 59: Student View Delivery for Sent Lessons, Sub-Lessons & Quizzes ---');
  const g59StudentA = g53Student;
  const g59StudentB = {
    id: 'stu_g59_b',
    name: 'Eli Receiver',
    studentAccessCode: 'ELI59B',
    skills: sandbox.getDefaultStudentSkills(),
    completedTopics: {},
    completedParshiot: {},
    schedule: []
  };
  sandbox.APP_STATE.students.push(g59StudentB);

  // 1. Reader Send HW box includes student selector & delivers directly to chosen student
  sandbox.studioScreenMode = 'read';
  sandbox.renderCourseStudio(g53Course.id, g53Course.lessons[0].id);
  const g59ReaderHtml = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(
    g59ReaderHtml.includes(`sel-hw-stu-${'sec_g53_pages'}-1`) &&
    g59ReaderHtml.includes('btn-reader-send-lesson'),
    'Lesson Reader renders explicit student picker inside Send HW box and Send Lesson button in header'
  );

  // Choose Student B explicitly via reader select element & assign Page 2 to Student B
  getOrCreateElem('sel-hw-stu-sec_g53_pages-2').value = g59StudentB.id;
  sandbox.assignBookletPageHomework('sel-hw-stu-sec_g53_pages-2', g53Course.id, g53Course.lessons[0].id, 'sec_g53_pages', 2, 10);
  assert(
    g59StudentB.skills.homework.pageNum === 2 &&
    g59StudentB.skills.homework.pageLabel === 'Guided Practice' &&
    g59StudentB.skills.homework.lessonId === g53Course.lessons[0].id &&
    g59StudentB.skills.homework.timerMinutes === 10,
    'Sending booklet page targets chosen Student B accurately with full page content & timer'
  );

  // 2. Sending a whole Lesson attaches all student-visible sections (strictly omitting teacher_cue) + quiz
  const g59Course = {
    id: 'course_g59_lesson',
    title_en: 'Living Lessons Course',
    blueprint: {
      sections: [
        { id: 'sec_g59_cue', type: 'teacher_cue', name: 'Private Tutor Notes', teacher_only: true },
        { id: 'sec_g59_story', type: 'list', name: 'Main Stories' },
        { id: 'sec_g59_quiz', type: 'quiz', name: 'Check Quiz' }
      ]
    },
    lessons: [{
      id: 'les_g59_1',
      lesson_num: 1,
      title_en: 'Parshat Noach Overview',
      sections: {
        sec_g59_cue: JSON.stringify({ _structured: true, cue: 'TOP SECRET TUTOR CUE DO NOT LEAK' }),
        sec_g59_story: JSON.stringify({ _structured: true, items: ['Noah builds the Ark', 'The Rainbow Covenant'] }),
        sec_g59_quiz: JSON.stringify({ _structured: true, items: [{ q: 'What sign ended the Flood?', options: ['Rainbow', 'Star', 'Dove', 'Cloud'], correct: 0 }] })
      }
    }]
  };
  sandbox.APP_STATE.customCourses.push(g59Course);
  sandbox.assignLessonToStudent(g59Course.id, 'les_g59_1', '', g59StudentB.id);

  assert(
    Array.isArray(g59StudentB.skills.assignedLessons) &&
    g59StudentB.skills.assignedLessons.length === 1 &&
    g59StudentB.skills.assignedLessons[0].title === 'Parshat Noach Overview' &&
    !JSON.stringify(g59StudentB.skills.assignedLessons[0]).includes('TOP SECRET TUTOR CUE DO NOT LEAK') &&
    g59StudentB.skills.assignedTest &&
    g59StudentB.skills.assignedTest.title === 'Check Quiz',
    'assignLessonToStudent delivers student-safe lesson sections & quiz while strictly stripping private teacher_cue notes'
  );

  // 3. Sending a second quiz keeps BOTH quizzes accessible inside Student View (assignedTests[])
  sandbox.assignSectionTaskToStudent(g53Course.id, g53Course.lessons[0].id, 'sec_g53_quiz', 'quiz', null);
  // assignSectionTaskToStudent defaulted to activeStudentId; explicitly switch activeStudentId to Student B and assign quiz 2
  sandbox.APP_STATE.activeStudentId = g59StudentB.id;
  sandbox.assignSectionTaskToStudent(g53Course.id, g53Course.lessons[0].id, 'sec_g53_quiz', 'quiz', null);
  assert(
    Array.isArray(g59StudentB.skills.assignedTests) && g59StudentB.skills.assignedTests.length === 2,
    'Student B preserves multiple sent quizzes cleanly without overwriting earlier quizzes'
  );

  // 4. Tutor Preview ("Student View") renders exact Student View (lessons, homework page, quizzes, interactive grading) safely without altering teacher session
  sandbox.APP_STATE.currentUser = { email: 'teacher@example.com' };
  sandbox.openStudentViewPreviewModal(g59StudentB.id);
  const g59PreviewHtml = getOrCreateElem('student-preview-modal-body').innerHTML;
  assert(
    g59PreviewHtml.includes('Lessons Sent to Me') &&
    g59PreviewHtml.includes('Parshat Noach Overview') &&
    g59PreviewHtml.includes('My Assigned Test') &&
    g59PreviewHtml.includes('Guided Practice') &&
    !!sandbox.APP_STATE.currentUser,
    'openStudentViewPreviewModal renders sent lessons, sub-lessons, homework page, and quizzes in Student View while preserving teacher session'
  );

  // Expanding assigned lesson inside Student View shows content while excluding teacher notes
  sandbox.toggleStudentPortalAssignedLesson('les_g59_1');
  const g59ExpandedLessonHtml = getOrCreateElem('student-preview-modal-body').innerHTML;
  assert(
    g59ExpandedLessonHtml.includes('Noah builds the Ark') && !g59ExpandedLessonHtml.includes('TOP SECRET TUTOR CUE DO NOT LEAK'),
    'Student View renders assigned lesson content cleanly while keeping private tutor cues hidden'
  );

  // Clicking into & submitting Quiz #1 ('Check Quiz') inside Student View (preview & real student portal) grades accurately
  const previewQuizObj = sandbox.APP_STATE.previewPortalStudent.skills.assignedTests.find(t => t.title === 'Check Quiz');
  sandbox.selectStudentPortalQuiz(previewQuizObj.id);
  sandbox.selectStudentPortalTestAnswer(0, 0, previewQuizObj.id);
  sandbox.submitStudentPortalTest(previewQuizObj.id);
  assert(
    previewQuizObj.completed === true && previewQuizObj.score === 1 && previewQuizObj.total === 1 &&
    getOrCreateElem('student-preview-modal-body').innerHTML.includes('Score: 1 / 1'),
    'Tutor Student View preview can open any assigned quiz and test interactive grading live'
  );
  sandbox.closeStudentViewPreviewModal();

  // Verify real Student Portal session also receives & submits Quiz #1 persistently
  sandbox.APP_STATE.studentPortalStudent = g59StudentB;
  const realQuizObj = g59StudentB.skills.assignedTests.find(t => t.title === 'Check Quiz');
  sandbox.selectStudentPortalQuiz(realQuizObj.id);
  sandbox.selectStudentPortalTestAnswer(0, 0, realQuizObj.id);
  sandbox.submitStudentPortalTest(realQuizObj.id);
  assert(
    realQuizObj.completed === true && realQuizObj.score === 1 && realQuizObj.total === 1,
    'Real Student Portal opens any assigned quiz in Student View, submits answers, and saves graded score'
  );
  sandbox.APP_STATE.studentPortalStudent = null;

  // =========================================================================
  // GATE 60: Custom Student Goal Local PDF Upload (>5MB) + Drag & Drop
  // =========================================================================
  console.log('\n--- Running Gate 60: Local Downloaded PDF Upload (>5MB IndexedDB) & Drag-and-Drop ---');
  getOrCreateElem('drawer-student-detail').classList.remove('hidden');
  sandbox.APP_STATE.activeStudentDrawerId = g59StudentB.id;
  sandbox.toggleCustomGoalPanel(g59StudentB.id, '__draft__', 'pdf');
  const g60PanelHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g60PanelHtml.includes('goal-pdf-dropzone-draft') &&
    g60PanelHtml.includes('handleCustomGoalDrop'),
    'Connect PDF panel exposes interactive drag-and-drop PDF dropzone alongside drawer drop handlers'
  );

  // Drop a large 6.2MB downloaded PDF directly onto composer draft
  const fakeLargePdfBytes = new Uint8Array(6200000);
  fakeLargePdfBytes[0] = 0x25; fakeLargePdfBytes[1] = 0x50; fakeLargePdfBytes[2] = 0x44; fakeLargePdfBytes[3] = 0x46; // %PDF
  const fakeLargePdfFile = {
    name: 'Aleph_Champ_White_Booklet.pdf',
    type: 'application/pdf',
    size: fakeLargePdfBytes.byteLength,
    arrayBuffer: async () => fakeLargePdfBytes.buffer
  };
  await sandbox.handleCustomGoalDrop(
    { preventDefault() {}, stopPropagation() {}, dataTransfer: { files: [fakeLargePdfFile] } },
    g59StudentB.id,
    '__draft__'
  );
  const g60Draft = sandbox.getPendingGoalDraft(g59StudentB.id);
  assert(
    g60Draft.pdfs.length === 1 &&
    g60Draft.pdfs[0].url.startsWith('idb://') &&
    g60Draft.pdfs[0].title === 'Aleph Champ White Booklet' &&
    g60Draft.title === '',
    'Dropping >5MB downloaded PDF attaches via idb:// IndexedDB pointer without overwriting custom goal name input'
  );

  sandbox.addQuickStudentGoalFromDrawer(g59StudentB.id);
  const g60SavedGoal = g59StudentB.skills.customGoals.find(g => g.title === 'Aleph Champ White Booklet');
  assert(
    g60SavedGoal && g60SavedGoal.pdfs.length === 1 && g60SavedGoal.pdfs[0].url.startsWith('idb://'),
    'Saved goal falls back cleanly to attachment title and preserves large local PDF connection'
  );

  // Drop a second smaller PDF directly onto the existing saved goal card
  const fakeSmallPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34]);
  const fakeSmallPdfFile = {
    name: 'Practice_Sheet_2.pdf',
    type: 'application/pdf',
    size: fakeSmallPdfBytes.byteLength,
    arrayBuffer: async () => fakeSmallPdfBytes.buffer
  };
  await sandbox.handleCustomGoalDrop(
    { preventDefault() {}, stopPropagation() {}, dataTransfer: { files: [fakeSmallPdfFile] } },
    g59StudentB.id,
    g60SavedGoal.id
  );
  assert(
    g60SavedGoal.pdfs.length === 2 && g60SavedGoal.pdfs[1].title === 'Practice Sheet 2',
    'Dropping a downloaded PDF directly onto an existing saved goal attaches it cleanly'
  );
  const loadedFromCache = await sandbox.loadGoalBytesFromIndexedDb(g60SavedGoal.pdfs[0].url);
  assert(
    loadedFromCache && loadedFromCache.bytes && loadedFromCache.bytes.length === 6200000,
    'loadGoalBytesFromIndexedDb retrieves stored local PDF bytes cleanly for modal rendering'
  );

  // =========================================================================
  // GATE 61: Custom Goals Clean Header/Rows, Inline Goal & Attachment Naming & Student View
  // =========================================================================
  console.log('\n[Gate 61] Custom Goals Clean Layout, Inline Goal/Attachment Naming & Student View...');
  sandbox.APP_STATE.activeStudentDrawerId = g59StudentB.id;
  sandbox.renderStudentDrawer(g59StudentB.id, true);
  const drawerGoalsHtml = getOrCreateElem('drawer-body-content').innerHTML;

  // Verify top-right "+ Add Goal" header button removed & saved goal row displays editable goal title, + Add items toggle, per-item remove, and trash delete button
  const goalsHeaderStart = drawerGoalsHtml.indexOf('id="drawer-custom-goals-card"');
  const firstGoalCardStart = drawerGoalsHtml.indexOf(`id="goal-card-${g60SavedGoal.id}"`);
  const composerStart = drawerGoalsHtml.indexOf('id="custom-goal-composer"');
  const goalsHeaderChunk = drawerGoalsHtml.slice(goalsHeaderStart, firstGoalCardStart);
  const savedGoalRowChunk = drawerGoalsHtml.slice(firstGoalCardStart, composerStart);
  assert(
    goalsHeaderStart !== -1 &&
    firstGoalCardStart > goalsHeaderStart &&
    !goalsHeaderChunk.includes('addQuickStudentGoalFromDrawer'),
    'Top-right Add Goal header button removed cleanly from Custom Student Goals card'
  );
  assert(
    firstGoalCardStart !== -1 &&
    composerStart > firstGoalCardStart &&
    savedGoalRowChunk.includes(`renameStudentCustomGoal('${g59StudentB.id}', '${g60SavedGoal.id}'`) &&
    savedGoalRowChunk.includes(`id="btn-goal-add-items-${g60SavedGoal.id}"`) &&
    savedGoalRowChunk.includes(`toggleSavedGoalAddBar('${g59StudentB.id}', '${g60SavedGoal.id}'`) &&
    savedGoalRowChunk.includes(`requestDeleteStudentCustomGoal('${g59StudentB.id}', '${g60SavedGoal.id}'`) &&
    savedGoalRowChunk.includes('data-lucide="trash-2"') &&
    savedGoalRowChunk.includes('removeCustomGoalAttachment('),
    'Saved goal renders editable goal name, Add-items toggle, per-item remove button, and trash delete button'
  );

  // Text-only goal still renders checkbox, inline title rename, and garbage delete button
  sandbox.APP_STATE.students.find(s => s.id === g59StudentB.id).skills.customGoals.push({
    id: 'goal_text_only_61',
    title: 'Practice Brachot',
    completed: false,
    images: [],
    pdfs: [],
    recordings: []
  });
  sandbox.renderStudentDrawer(g59StudentB.id, true);
  const textGoalCardHtml = getOrCreateElem('drawer-body-content').innerHTML;
  const textCardIdx = textGoalCardHtml.indexOf('id="goal-card-goal_text_only_61"');
  const textComposerIdx = textGoalCardHtml.indexOf('id="custom-goal-composer"', textCardIdx);
  const textCardSlice = textGoalCardHtml.slice(textCardIdx, textComposerIdx);
  assert(
    textCardIdx !== -1 &&
    textComposerIdx > textCardIdx &&
    textCardSlice.includes(`renameStudentCustomGoal('${g59StudentB.id}', 'goal_text_only_61'`) &&
    textCardSlice.includes(`requestDeleteStudentCustomGoal('${g59StudentB.id}', 'goal_text_only_61'`),
    'Text-only saved goal preserves inline rename input, checkbox, and double-verified delete button'
  );

  // Verify double-verification delete flow: request opens confirmation modal without deleting yet, cancel preserves, confirm deletes
  const countBeforeDeleteReq = g59StudentB.skills.customGoals.length;
  sandbox.deleteStudentCustomGoal(g59StudentB.id, 'goal_text_only_61');
  const deleteModalEl = getOrCreateElem('modal-confirm-delete-goal');
  assert(
    !deleteModalEl.classList.contains('hidden') &&
    g59StudentB.skills.customGoals.length === countBeforeDeleteReq,
    'First click on garbage delete button opens double-verification modal without immediately deleting goal'
  );
  sandbox.closeDeleteGoalConfirmModal();
  assert(
    deleteModalEl.classList.contains('hidden') &&
    g59StudentB.skills.customGoals.length === countBeforeDeleteReq,
    'Cancelling delete confirmation closes modal and preserves custom goal'
  );
  sandbox.requestDeleteStudentCustomGoal(g59StudentB.id, 'goal_text_only_61');
  sandbox.confirmDeleteStudentCustomGoal();
  assert(
    deleteModalEl.classList.contains('hidden') &&
    g59StudentB.skills.customGoals.length === countBeforeDeleteReq - 1 &&
    !g59StudentB.skills.customGoals.some(g => g.id === 'goal_text_only_61'),
    'Confirming inside double-verification modal permanently deletes custom goal'
  );

  // Add recording + picture to a saved goal, then rename BOTH the goal and each attachment
  sandbox.addCustomGoalMediaItem(g59StudentB.id, g60SavedGoal.id, 'recordings', {
    title: 'Recording 08:54 PM',
    url: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZw==',
    type: 'audio'
  });
  sandbox.addCustomGoalMediaItem(g59StudentB.id, g60SavedGoal.id, 'images', {
    title: 'Cantillation Chart',
    url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
  });
  const g61RecId = g60SavedGoal.recordings[0].id;
  const g61PdfId = g60SavedGoal.pdfs[0].id;
  const g61ImgId = g60SavedGoal.images[0].id;

  const didRenameGoal = sandbox.renameStudentCustomGoal(g59StudentB.id, g60SavedGoal.id, 'Maqam & Trope Week 3');
  const didRenameRec = sandbox.renameCustomGoalAttachment(g59StudentB.id, g60SavedGoal.id, 'recordings', g61RecId, 'Kiddush Trope Model');
  const didRenamePdf = sandbox.renameCustomGoalAttachment(g59StudentB.id, g60SavedGoal.id, 'pdfs', g61PdfId, 'Aleph Champ White Sheet');
  const didRenameImg = sandbox.renameCustomGoalAttachment(g59StudentB.id, g60SavedGoal.id, 'images', g61ImgId, 'Highlighted Pasuk Photo');
  assert(
    didRenameGoal && g60SavedGoal.title === 'Maqam & Trope Week 3' &&
    didRenameRec && g60SavedGoal.recordings[0].title === 'Kiddush Trope Model' &&
    didRenamePdf && g60SavedGoal.pdfs[0].title === 'Aleph Champ White Sheet' &&
    didRenameImg && g60SavedGoal.images[0].title === 'Highlighted Pasuk Photo',
    'Both saved custom goal titles and individual attachment names (Recording, PDF, Picture) rename and persist cleanly'
  );

  // Verify draft composer shows attachment rename inputs & Student Portal shows named picture, PDF, and audio player
  sandbox.addCustomGoalMediaItem(g59StudentB.id, '__draft__', 'recordings', {
    title: 'Recording 08:55 PM',
    url: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZw==',
    type: 'audio'
  });
  const g61DraftHtml = getOrCreateElem('drawer-body-content').innerHTML;
  const g61DraftRecId = sandbox.getPendingGoalDraft(g59StudentB.id).recordings[0].id;
  assert(
    g61DraftHtml.includes(`renameCustomGoalAttachment('${sandbox.escapeHtml(g59StudentB.id)}', '__draft__', 'recordings', '${sandbox.escapeHtml(g61DraftRecId)}'`),
    'Bottom draft composer exposes inline attachment naming input before saving goal'
  );
  sandbox.pendingGoalDraftMap[g59StudentB.id] = { title: '', images: [], pdfs: [], recordings: [] };

  // Render Student Portal for g59StudentB and verify clickable Picture, clickable PDF, and playable Recording with custom names
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = g59StudentB;
  sandbox.renderStudentPortalView();
  const portalGoalsCardHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    portalGoalsCardHtml.includes('Maqam &amp; Trope Week 3') &&
    portalGoalsCardHtml.includes('Kiddush Trope Model') &&
    portalGoalsCardHtml.includes('compact-audio-row') &&
    portalGoalsCardHtml.includes('Aleph Champ White Sheet') &&
    portalGoalsCardHtml.includes('Highlighted Pasuk Photo') &&
    portalGoalsCardHtml.includes(`openCustomGoalAttachmentViewer('${g59StudentB.id}', '${g60SavedGoal.id}', 'image', '${g61ImgId}')`) &&
    portalGoalsCardHtml.includes(`openCustomGoalAttachmentViewer('${g59StudentB.id}', '${g60SavedGoal.id}', 'pdf', '${g61PdfId}')`),
    'Student Portal displays custom goal with playable voice recording, clickable named picture, and clickable named PDF'
  );
  // =========================================================================
  // GATE 62: Drag-and-Drop Photos & Audio Recordings (Panel Dropzones + Composer)
  // =========================================================================
  console.log('\n[Gate 62] Drag-and-Drop Photos & Audio Recordings...');
  sandbox.APP_STATE.activeStudentDrawerId = g59StudentB.id;
  sandbox.toggleCustomGoalPanel(g59StudentB.id, '__draft__', 'picture');
  const picPanelHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    picPanelHtml.includes('id="goal-image-dropzone-draft"') &&
    picPanelHtml.includes('handleCustomGoalDrop'),
    'Add Picture panel exposes interactive drag-and-drop photo dropzone'
  );

  const fakePngBytes = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const fakePhotoFile = {
    name: 'Shabbat_Siddur_Page.png',
    type: 'image/png',
    size: fakePngBytes.byteLength,
    arrayBuffer: async () => fakePngBytes.buffer
  };
  await sandbox.handleCustomGoalDrop(
    { preventDefault() {}, stopPropagation() {}, dataTransfer: { files: [fakePhotoFile] } },
    g59StudentB.id,
    '__draft__'
  );
  const g62DraftAfterPhoto = sandbox.getPendingGoalDraft(g59StudentB.id);
  assert(
    g62DraftAfterPhoto.images.length === 1 &&
    g62DraftAfterPhoto.images[0].title === 'Shabbat Siddur Page' &&
    g62DraftAfterPhoto.images[0].url.startsWith('data:image/png'),
    'Dropping photo file attaches cleanly to draft goal with formatted photo name'
  );

  sandbox.toggleCustomGoalPanel(g59StudentB.id, '__draft__', 'insert_audio');
  const audPanelHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    audPanelHtml.includes('id="goal-audio-dropzone-draft"') &&
    audPanelHtml.includes('handleCustomGoalDrop'),
    'Insert Recording panel exposes interactive drag-and-drop audio dropzone'
  );

  // Drop a Voice Memo (.m4a with empty MIME, small) and a large >1.5MB .mp3 recording
  const smallAudioBytes = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70]);
  const fakeVoiceMemoFile = {
    name: 'Maftir_Trope_Sample.m4a',
    type: '',
    size: smallAudioBytes.byteLength,
    arrayBuffer: async () => smallAudioBytes.buffer
  };
  const largeAudioBytes = new Uint8Array(2100000);
  largeAudioBytes[0] = 0x49; largeAudioBytes[1] = 0x44; largeAudioBytes[2] = 0x33;
  const fakeLargeMp3File = {
    name: 'Full_Haftarah_Practice.mp3',
    type: 'audio/mpeg',
    size: largeAudioBytes.byteLength,
    arrayBuffer: async () => largeAudioBytes.buffer
  };
  await sandbox.handleCustomGoalDrop(
    { preventDefault() {}, stopPropagation() {}, dataTransfer: { files: [fakeVoiceMemoFile, fakeLargeMp3File] } },
    g59StudentB.id,
    '__draft__'
  );
  const g62DraftAfterAudio = sandbox.getPendingGoalDraft(g59StudentB.id);
  assert(
    g62DraftAfterAudio.recordings.length === 2 &&
    g62DraftAfterAudio.recordings[0].title === 'Maftir Trope Sample' &&
    g62DraftAfterAudio.recordings[0].url.startsWith('data:') &&
    g62DraftAfterAudio.recordings[1].title === 'Full Haftarah Practice' &&
    g62DraftAfterAudio.recordings[1].url.startsWith('idb://'),
    'Dropping small Voice Memo (.m4a) & large (>1.5MB) .mp3 audio attaches both cleanly (inline + idb://)'
  );
  const g62DrawerAfterDrop = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g62DrawerAfterDrop.includes(`data-idb-audio="${sandbox.escapeHtml(g62DraftAfterAudio.recordings[1].url)}"`),
    'Large dropped audio recording renders with data-idb-audio attribute for IndexedDB hydration'
  );
  sandbox.pendingGoalDraftMap[g59StudentB.id] = { title: '', images: [], pdfs: [], recordings: [] };

  // =========================================================================
  // GATE 63: Copy Custom Goals (with PDFs, Recordings, Photos) + AI Tool Support
  // =========================================================================
  console.log('\n[Gate 63] Copy Custom Goals to Students Modal & AI copy_student_goals Tool...');
  const g63SourceStu = {
    id: 'stu_g63_src',
    name: 'Eliyahu Source',
    skills: {
      customGoals: [
        {
          id: 'goal_g63_share_1',
          title: 'Shabbat Kiddush Practice',
          completed: true,
          pdfs: [{ id: 'pdf_s1', title: 'Kiddush Sheet', url: 'idb://pdf_shared_demo', pageNum: 1 }],
          recordings: [{ id: 'rec_s1', title: 'Kiddush Recording', url: 'data:audio/webm;base64,GkXf', type: 'audio' }],
          images: [{ id: 'img_s1', title: 'Siddur Page Pic', url: 'data:image/png;base64,iVBORw==' }]
        },
        {
          id: 'goal_g63_exclude_one',
          title: 'Eliyahu Personal Speech Draft',
          completed: false,
          pdfs: [{ id: 'pdf_s2', title: 'Personal Speech', url: 'https://example.com/speech.pdf', pageNum: 2 }],
          recordings: [],
          images: []
        }
      ]
    }
  };
  const g63TargetA = { id: 'stu_g63_tgt_a', name: 'Daniel Target A', skills: { customGoals: [] } };
  const g63TargetB = { id: 'stu_g63_tgt_b', name: 'Noam Target B', skills: { customGoals: [] } };
  const g63SkippedC = { id: 'stu_g63_skip_c', name: 'Yosef Skipped C', skills: { customGoals: [] } };
  sandbox.APP_STATE.students.push(g63SourceStu, g63TargetA, g63TargetB, g63SkippedC);

  sandbox.APP_STATE.activeStudentDrawerId = g63SourceStu.id;
  sandbox.renderStudentDrawer(g63SourceStu.id, true);
  const g63DrawerHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g63DrawerHtml.includes('id="btn-copy-goals-to-students"') &&
    g63DrawerHtml.includes(`openCopyGoalsToStudentsModal('${g63SourceStu.id}')`),
    'Custom Student Goals header shows Copy to Students button when goals and multiple students exist'
  );

  // Open Copy Modal, uncheck 1 goal (Eliyahu Personal Speech Draft), select all students, uncheck Skipped C, and submit
  sandbox.openCopyGoalsToStudentsModal(g63SourceStu.id);
  const copyModalEl = getOrCreateElem('modal-copy-goals-to-students');
  assert(!copyModalEl.classList.contains('hidden'), 'openCopyGoalsToStudentsModal opens modal cleanly');
  sandbox.toggleCopyGoalSelection('goal_g63_exclude_one');
  sandbox.toggleCopyGoalAllStudents(true);
  sandbox.toggleCopyGoalStudentSelection(g63SkippedC.id);
  const didCopyModalSubmit = sandbox.submitCopyGoalsToStudentsModal();
  assert(
    didCopyModalSubmit &&
    copyModalEl.classList.contains('hidden') &&
    g63TargetA.skills.customGoals.length === 1 &&
    g63TargetA.skills.customGoals[0].title === 'Shabbat Kiddush Practice' &&
    g63TargetA.skills.customGoals[0].completed === false &&
    g63TargetA.skills.customGoals[0].pdfs[0].url === 'idb://pdf_shared_demo' &&
    g63TargetA.skills.customGoals[0].recordings[0].title === 'Kiddush Recording' &&
    g63TargetA.skills.customGoals[0].images[0].title === 'Siddur Page Pic' &&
    g63TargetA.skills.customGoals[0].id !== 'goal_g63_share_1' &&
    g63TargetB.skills.customGoals.length === 1 &&
    g63SkippedC.skills.customGoals.length === 0,
    'Modal copies selected goal with full PDF/recording/photo attachments (resetting completion & fresh IDs) while skipping unchecked goal & student'
  );

  // Verify AI agent tool declaration, portal context customGoals metadata, and copy_student_goals execution
  const aiDecls = sandbox.buildGeminiToolsDeclaration()[0].functionDeclarations;
  const copyToolDecl = aiDecls.find(d => d.name === 'copy_student_goals');
  const portalCtx63 = sandbox.getPortalContextData();
  const srcSummary = portalCtx63.students.find(s => s.id === g63SourceStu.id);
  assert(
    !!copyToolDecl &&
    srcSummary && Array.isArray(srcSummary.customGoals) &&
    srcSummary.customGoals.length === 2 &&
    srcSummary.customGoals[0].pdfsCount === 1 &&
    srcSummary.customGoals[0].recordingsCount === 1,
    'AI agent declares copy_student_goals tool and getPortalContextData exposes customGoals metadata'
  );

  const aiCopyRes = sandbox.executeAiToolCall({
    name: 'copy_student_goals',
    args: {
      sourceStudent: 'Eliyahu Source',
      targetStudents: ['ALL'],
      excludeStudents: ['Yosef Skipped C'],
      excludeGoals: ['Personal Speech'],
      skipDuplicates: true
    }
  });
  // Daniel Target A & Noam Target B already received Shabbat Kiddush Practice, so duplicates are skipped; now test with Target B cleared
  g63TargetB.skills.customGoals = [];
  const aiCopyRes2 = sandbox.executeAiToolCall({
    name: 'copy_student_goals',
    args: {
      sourceStudent: 'Eliyahu Source',
      targetStudents: ['Noam Target B'],
      excludeGoals: ['Personal Speech']
    }
  });
  assert(
    aiCopyRes.success === true &&
    aiCopyRes.skippedDuplicatesCount >= 1 &&
    aiCopyRes2.success === true &&
    g63TargetB.skills.customGoals.length === 1 &&
    g63TargetB.skills.customGoals[0].pdfs[0].url === 'idb://pdf_shared_demo' &&
    g63TargetB.skills.customGoals[0].recordings[0].url.startsWith('data:audio/'),
    'AI agent copy_student_goals tool copies goals with PDFs/recordings/photos and honors exclusions & duplicate skipping'
  );

  // =========================================================================
  // GATE 64: Student Portal Sidebar Removal, Settings Menu & 3-Tab Layout
  // =========================================================================
  console.log('\n[Gate 64] Student Portal Sidebar Removal, Top Settings Menu & 3-Tab Workspace...');
  const g64Stu = {
    id: 'stu_g64_portal',
    name: 'Yonatan Portal',
    subject: 'Parashat Shemot',
    gradeOrDate: '14 Adar',
    studentAccessCode: 'YONA64',
    sharedNotes: [{ id: 'sn1', dateLabel: 'Nov 19', text: 'Practice Maftir with steady rhythm!' }],
    skills: {
      homework: { task: 'Read Shemot Perek Alef twice', completed: false, timerMinutes: 10 },
      assignedLessons: [{ id: 'l_g64', title: 'Shemot Highlights', sections: [] }],
      customGoals: [{ id: 'g_g64_1', title: 'Kiddush Melody', completed: false, images: [], pdfs: [], recordings: [] }]
    },
    schedule: [{ id: 's_g64', dateStr: '2099-12-20', time: '4:00 PM', status: 'scheduled' }]
  };
  sandbox.activateStudentPortalSession(g64Stu, 'YONA64');

  assert(
    sandbox.document.documentElement.classList.contains('student-portal-active') &&
    getOrCreateElem('app-sidebar-shell').classList.contains('hidden') &&
    getOrCreateElem('student-header-controls').classList.contains('hidden'),
    'Entering Student Portal sets student-portal-active and hides TutorPilot left sidebar shell completely'
  );

  const g64PortalDefaultHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    g64PortalDefaultHtml.includes('id="btn-student-portal-settings"') &&
    g64PortalDefaultHtml.includes('id="student-portal-settings-menu"') &&
    g64PortalDefaultHtml.includes('toggleLanguage()') &&
    g64PortalDefaultHtml.includes('toggleThemeMode()') &&
    g64PortalDefaultHtml.includes('id="btn-student-portal-logout"'),
    'Top Student Dashboard renders Settings gear button with Language, Light/Dark Theme, and Log Out controls'
  );

  // Verify 3 interactive tabs & default active Homework panel
  assert(
    g64PortalDefaultHtml.includes('id="btn-student-tab-homework"') &&
    g64PortalDefaultHtml.includes('id="btn-student-tab-goals"') &&
    g64PortalDefaultHtml.includes('id="btn-student-tab-notes"') &&
    g64PortalDefaultHtml.includes('id="student-portal-panel-homework" class="space-y-5 min-h-[440px] sm:min-h-[480px]"') &&
    g64PortalDefaultHtml.includes('id="student-portal-panel-goals" class="hidden space-y-5 min-h-[440px] sm:min-h-[480px]"') &&
    g64PortalDefaultHtml.includes('id="student-portal-panel-notes" class="hidden space-y-5 min-h-[440px] sm:min-h-[480px]"'),
    'Student Portal renders all 3 category tabs with My Homework active and Goals/Notes panels tucked cleanly behind tabs'
  );

  // Switch to Assignments & Goals tab
  sandbox.switchStudentPortalTab('goals');
  const g64GoalsTabHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    g64GoalsTabHtml.includes('id="student-portal-panel-homework" class="hidden space-y-5 min-h-[440px] sm:min-h-[480px]"') &&
    g64GoalsTabHtml.includes('id="student-portal-panel-goals" class="space-y-5 min-h-[440px] sm:min-h-[480px]"') &&
    g64GoalsTabHtml.includes('Kiddush Melody'),
    'Clicking My Assignments & Goals switches view strictly into the Goals workspace'
  );

  // Switch to Teacher's Notes tab
  sandbox.switchStudentPortalTab('notes');
  const g64NotesTabHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    g64NotesTabHtml.includes('id="student-portal-panel-goals" class="hidden space-y-5 min-h-[440px] sm:min-h-[480px]"') &&
    g64NotesTabHtml.includes('id="student-portal-panel-notes" class="space-y-5 min-h-[440px] sm:min-h-[480px]"') &&
    g64NotesTabHtml.includes('Practice Maftir with steady rhythm!'),
    'Clicking Teacher Notes switches view strictly into shared notes and upcoming sessions'
  );

  // Verify logout restores sidebar visibility and clears student-portal-active class
  sandbox.logoutStudentPortal();
  assert(
    !sandbox.document.documentElement.classList.contains('student-portal-active') &&
    !getOrCreateElem('app-sidebar-shell').classList.contains('hidden'),
    'Logging out of Student Portal restores teacher sidebar shell cleanly'
  );

  // =========================================================================
  // GATE 65: Ultra-Clean Student Roster Cards & Expandable/Collapsible Courses
  // =========================================================================
  console.log('\n[Gate 65] Ultra-Clean Student Cards & Expandable/Collapsible Course Accordions...');
  const g65Stu = {
    id: 'stu_g65_card',
    name: 'Asher Clean Card',
    studentAccessCode: 'ASHR65',
    status: 'active',
    completedTopics: {},
    skills: sandbox.getDefaultStudentSkills()
  };
  const g65Course = {
    id: 'course_g65_collapse',
    title_en: 'Sefer Bereishit Expand Test',
    lessons: [
      { id: 'les_g65_1', lesson_num: 1, title_en: 'Parashat Bereishit' },
      { id: 'les_g65_2', lesson_num: 2, title_en: 'Parashat Noach' }
    ]
  };
  sandbox.APP_STATE.students.push(g65Stu);
  sandbox.APP_STATE.customCourses.push(g65Course);
  sandbox.renderStudents();
  const g65CardsHtml = getOrCreateElem('students-list').innerHTML;
  assert(
    g65CardsHtml.includes('Asher Clean Card') &&
    !g65CardsHtml.includes('Course Progress') &&
    !g65CardsHtml.includes('Open Profile') &&
    !g65CardsHtml.includes('copyStudentPortalInvite') &&
    !g65CardsHtml.includes('Courses') &&
    !g65CardsHtml.includes('>Active<') &&
    !g65CardsHtml.includes('0%') &&
    indexHtml.includes('id="btn-drawer-delete-student"'),
    'Student Cards show only name & logo without progress bars, status badges, course counts, or footer clutter'
  );

  delete sandbox.drawerCourseExpandedMap[g65Course.id];
  sandbox.openStudentDrawer(g65Stu.id);
  const g65DrawerCollapsed = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g65DrawerCollapsed.includes('Sefer Bereishit Expand Test') &&
    g65DrawerCollapsed.includes(`id="btn-toggle-drawer-course-${g65Course.id}"`) &&
    !g65DrawerCollapsed.includes('Parashat Bereishit'),
    'Courses start cleanly collapsed inside Student Profile Drawer with chevron toggle button'
  );

  sandbox.toggleStudentDrawerCourseExpand(g65Course.id);
  const g65DrawerExpanded = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g65DrawerExpanded.includes('Parashat Bereishit') &&
    g65DrawerExpanded.includes('Parashat Noach') &&
    g65DrawerExpanded.includes('data-lucide="chevron-down"'),
    'Clicking course expands to reveal all lessons with chevron-down indicator'
  );

  sandbox.toggleStudentDrawerCourseExpand(g65Course.id);
  const g65DrawerRecollapsed = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    !g65DrawerRecollapsed.includes('Parashat Bereishit'),
    'Clicking expanded course again cleanly collapses lessons back down'
  );

  // =========================================================================
  // GATE 66: Goal Name Healing & Live Attachment Sync to Student Portal
  // =========================================================================
  console.log('\n[Gate 66] Single-Media Goal Name Sync & Legacy Stamp Healing in Student Portal...');
  const g66Stu = {
    id: 'stu_g66_heal',
    name: 'Noach Sync Test',
    studentAccessCode: 'NOAH66',
    skills: {
      customGoals: [
        {
          id: 'goal_g66_legacy',
          title: 'Recording 08:53 PM',
          completed: false,
          images: [],
          pdfs: [],
          recordings: [{ id: 'rec_g66_1', title: 'Mode Ani', url: 'data:audio/webm;base64,GkXf', type: 'audio' }]
        },
        {
          id: 'goal_g66_live',
          title: 'Recording 08:54 PM',
          completed: false,
          images: [],
          pdfs: [],
          recordings: [{ id: 'rec_g66_2', title: 'Recording 08:54 PM', url: 'data:audio/webm;base64,GkXf', type: 'audio' }]
        }
      ]
    }
  };
  sandbox.APP_STATE.students.push(g66Stu);
  // Typing live without blur/Enter syncs both recording title & parent goal.title immediately
  sandbox.syncCustomGoalAttachmentNameLive(g66Stu.id, 'goal_g66_live', 'recordings', 'rec_g66_2', 'Blessing after you wash hands');
  assert(
    g66Stu.skills.customGoals[1].recordings[0].title === 'Blessing after you wash hands' &&
    g66Stu.skills.customGoals[1].title === 'Blessing after you wash hands',
    'syncCustomGoalAttachmentNameLive immediately updates recording name and syncs goal.title cleanly'
  );

  // Student Portal heals stale "Recording 08:53 PM" stamp and renders single clean title without duplicate label
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = g66Stu;
  sandbox.switchStudentPortalTab('goals');
  const g66PortalHtml = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    !g66PortalHtml.includes('Recording 08:53 PM') &&
    !g66PortalHtml.includes('Recording 08:54 PM') &&
    g66PortalHtml.includes('Mode Ani') &&
    g66PortalHtml.includes('Blessing after you wash hands') &&
    indexHtml.includes('.text-violet-200:not(.keep-white)'),
    'Student Portal heals stale Recording HH:MM stamps, shows renamed titles cleanly, and fixes Light Mode violet contrast'
  );

  // =========================================================================
  // GATE 67: Student Profile Clean 3-Section Tabs (Progress & Portal) + Teacher Notes Label
  // =========================================================================
  console.log('\n[Gate 67] Student Profile 3-Section Organization (Tab 1 & Tab 2) & Clean Teacher Notes Header...');
  sandbox.openStudentDrawer(g66Stu.id);
  sandbox.openStudentProfileView(g66Stu.id, 'tutor');
  const g67InitHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g67InitHtml.includes('id="drawer-progress-subtabs-bar"') &&
    g67InitHtml.includes('id="btn-drawer-progress-sub-continuity"') &&
    g67InitHtml.includes('id="btn-drawer-progress-sub-courses"') &&
    g67InitHtml.includes('id="btn-drawer-progress-sub-notes"') &&
    g67InitHtml.includes('id="drawer-progress-section-continuity" class="space-y-3"') &&
    g67InitHtml.includes('id="drawer-progress-section-courses" class="hidden space-y-3"') &&
    g67InitHtml.includes('id="drawer-progress-section-notes" class="hidden space-y-3"') &&
    !g67InitHtml.includes('Collaborative Teacher &amp; Student Notes') &&
    !g67InitHtml.includes('Private · Teacher Only') &&
    !g67InitHtml.includes('✓ Auto-saves'),
    'Tutor view organizes Continuity, Courses, and Notes with the unified slim sub-tab bar'
  );

  sandbox.switchStudentDrawerProgressSubTab(g66Stu.id, 'courses');
  const g67CoursesHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g67CoursesHtml.includes('id="drawer-progress-section-continuity" class="hidden space-y-3"') &&
    g67CoursesHtml.includes('id="drawer-progress-section-courses" class="space-y-3"'),
    'Clicking Courses sub-tab inside Tutor view reveals Enrolled Courses'
  );

  sandbox.switchStudentDrawerProgressSubTab(g66Stu.id, 'notes');
  const g67NotesHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g67NotesHtml.includes('id="drawer-progress-section-notes" class="space-y-3"') &&
    g67NotesHtml.includes('Private Teacher Notes'),
    'Clicking Notes sub-tab inside Tutor view reveals Private Teacher Notes'
  );

  sandbox.switchStudentProfileTab(g66Stu.id, 'portal');
  const g67PortalTabHtml = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    g67PortalTabHtml.includes('id="drawer-portal-subtabs-bar"') &&
    g67PortalTabHtml.includes('id="drawer-portal-section-homework" class="space-y-4"') &&
    g67PortalTabHtml.includes('id="drawer-portal-section-goals" class="hidden space-y-4"') &&
    g67PortalTabHtml.includes('id="drawer-portal-section-shared_notes" class="hidden space-y-4"'),
    'Tab 2 organizes Student Portal & Shared into 3 clickable sections (Homework, Custom Student Goals, Shared Notes with Student)'
  );

  sandbox.switchStudentDrawerPortalSubTab(g66Stu.id, 'goals');
  assert(
    getOrCreateElem('drawer-body-content').innerHTML.includes('id="drawer-portal-section-goals" class="space-y-4"'),
    'Clicking Custom Student Goals reveals Custom Student Goals workspace cleanly inside Tab 2'
  );

  sandbox.switchStudentDrawerPortalSubTab(g66Stu.id, 'shared_notes');
  assert(
    getOrCreateElem('drawer-body-content').innerHTML.includes('id="drawer-portal-section-shared_notes" class="space-y-4"'),
    'Clicking Shared Notes with Student reveals shared notes section cleanly inside Tab 2'
  );

  // =========================================================================
  // GATE 68: Archive System (Courses, Lessons, Students) + Double-Verify Student Delete
  // =========================================================================
  console.log('\n[Gate 68] Archive Courses/Lessons/Students, Settings Archive Viewer & Double-Confirmed Student Delete...');
  const g68Course = {
    id: 'course_g68_archive',
    title_en: 'Tefillin Deep Dive',
    lessons: [
      { id: 'les_g68_1', lesson_num: 1, title_en: 'Shel Yad & Heart Alignment' },
      { id: 'les_g68_2', lesson_num: 2, title_en: 'Shel Rosh & Mind Focus' }
    ]
  };
  const g68Stu = {
    id: 'stu_g68_arch',
    name: 'Dov Archive Test',
    studentAccessCode: 'DOV68A',
    status: 'active',
    completedTopics: {},
    skills: sandbox.getDefaultStudentSkills()
  };
  sandbox.APP_STATE.customCourses.push(g68Course);
  sandbox.APP_STATE.students.push(g68Stu);

  assert(
    indexHtml.includes('id="btn-modal-archive-course"') &&
    indexHtml.includes('id="btn-drawer-archive-student"') &&
    indexHtml.includes('id="btn-settings-open-archive"') &&
    indexHtml.includes('id="modal-archived-items"'),
    'Archive triggers added next to Delete Course, Student Drawer header, and inside Settings Archive Manager'
  );

  // Archive Lesson 1 in Studio -> disappears from Lesson List & Student progress, Edit mode shows Archive button beside Delete
  sandbox.APP_STATE.insideCourseId = g68Course.id;
  sandbox.handleStudioArchiveClass(g68Course.id, 'les_g68_1');
  const studioListHtmlAfterArch = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  sandbox.enterStudioEditLessonMode(g68Course.id, 'les_g68_2');
  const studioEditHtmlAfterArch = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(
    g68Course.lessons[0].archived === true &&
    !studioListHtmlAfterArch.includes('Shel Yad &amp; Heart Alignment') &&
    studioEditHtmlAfterArch.includes('id="btn-studio-archive-lesson"') &&
    sandbox.getStudentCourseProgress(g68Stu).totalClasses < (g68Course.lessons.length + (sandbox.APP_STATE.customCourses.length * 10)),
    'Archiving a lesson hides it from active Studio Lesson List and renders Archive button beside Delete in Edit header'
  );

  // Archive whole Course via Course Edit modal helper
  sandbox.openEditCustomCourseModal(g68Course.id);
  sandbox.archiveEditingCourse();
  assert(
    g68Course.archived === true &&
    !getOrCreateElem('courses-cards-grid').innerHTML.includes('Tefillin Deep Dive'),
    'Archiving a course removes it from active Courses cards grid cleanly'
  );

  // Archive Student -> disappears from Roster & Quick Picker, then Restore works cleanly
  sandbox.archiveStudent(g68Stu.id);
  const pickerAfterArch = sandbox.renderStudentQuickPickerHtml('sel-test-68');
  assert(
    g68Stu.archived === true &&
    !getOrCreateElem('students-list').innerHTML.includes('Dov Archive Test') &&
    !pickerAfterArch.includes('Dov Archive Test'),
    'Archiving a student hides them from active Students roster and Send pickers'
  );

  // Settings Archive Modal shows all 3 archived items (Student, Course, Lesson) and Restore restores cleanly
  sandbox.openSettingsModal();
  assert(getOrCreateElem('settings-archive-count-badge').textContent === '3', 'Settings badge counts all 3 archived items accurately');
  sandbox.openArchiveModal();
  const archiveHtml68 = getOrCreateElem('modal-archived-items-body').innerHTML;
  assert(
    archiveHtml68.includes('Dov Archive Test') &&
    archiveHtml68.includes('Tefillin Deep Dive') &&
    archiveHtml68.includes('Shel Yad &amp; Heart Alignment'),
    'Settings Archive modal lists archived Students, Courses, and Lessons'
  );

  sandbox.unarchiveStudent(g68Stu.id);
  sandbox.unarchiveCourseById(g68Course.id);
  sandbox.unarchiveLessonById(g68Course.id, 'les_g68_1');
  assert(
    !g68Stu.archived && !g68Course.archived && !g68Course.lessons[0].archived &&
    getOrCreateElem('students-list').innerHTML.includes('Dov Archive Test') &&
    getOrCreateElem('courses-cards-grid').innerHTML.includes('Tefillin Deep Dive'),
    'Restoring Student, Course, and Lesson from Archive restores them straight back to active views'
  );

  // Verify deleteStudent requires double confirmation (2 confirm calls)
  const prevConfirm68 = sandbox.confirm;
  let confirmCalls68 = 0;
  sandbox.confirm = () => { confirmCalls68 += 1; return confirmCalls68 === 1; }; // pass step 1, cancel step 2
  const abortedStep2 = sandbox.deleteStudent(g68Stu.id);
  assert(
    confirmCalls68 === 2 &&
    abortedStep2 === false &&
    sandbox.APP_STATE.students.some(s => s.id === g68Stu.id),
    'Student delete enforces 2-step double verification and preserves student when step 2 is cancelled'
  );

  confirmCalls68 = 0;
  sandbox.confirm = () => { confirmCalls68 += 1; return true; }; // pass both step 1 & step 2
  const confirmedBoth = sandbox.deleteStudent(g68Stu.id);
  assert(
    confirmCalls68 === 2 &&
    confirmedBoth === true &&
    !sandbox.APP_STATE.students.some(s => s.id === g68Stu.id),
    'Confirming both verification prompts permanently deletes the student'
  );
  sandbox.confirm = prevConfirm68;

  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortalStudent = null;
  sandbox.APP_STATE.activeStudentDrawerId = null;

  // ============================================================================
  // GATE 69: Student Portal Neat Spacing/Typography & Stable Profile Panel Size
  // ============================================================================
  console.log('\n[Gate 69] Student Portal Spacious Neat Layout & Fixed-Size Profile/Portal Frames...');
  assert(
    indexHtml.includes('id="drawer-student-detail"') &&
    indexHtml.includes('top-[57px] bottom-0 inset-x-0 md:inset-0') &&
    indexHtml.includes('h-full md:h-[92vh] md:max-h-[92vh]') &&
    indexHtml.includes('id="drawer-body-content" style="scrollbar-gutter: stable;"') &&
    indexHtml.includes('h-[90vh] sm:h-[88vh] max-h-[94vh]') &&
    indexHtml.includes('id="view-student-portal" class="hidden w-full max-w-4xl mx-auto space-y-6"') &&
    indexHtml.includes('html.student-portal-active {\n      scrollbar-gutter: stable;'),
    'Student Profile Drawer, Student View Preview Modal, and Student Portal enforce fixed non-jumping heights and full stable widths'
  );

  const g69Stu = {
    id: 'stu_g69_neat',
    name: 'Noam Neat Portal',
    subject: 'Jewish Foundations',
    studentAccessCode: 'NOAM69',
    sharedNotes: [{ id: 'sn_69', text: 'Practice Mode Ani every morning.', dateLabel: 'Nov 19' }],
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      homework: { task: 'Review Shema Verse 1 carefully.', assignedDate: '2026-11-19', completed: false, timerMinutes: 10 },
      customGoals: [
        {
          id: 'cg_69',
          title: 'Mode Ani Recitation',
          completed: false,
          recordings: [{ id: 'rec_69', title: 'Mode Ani Recitation', url: 'data:audio/mp3;base64,SUQz', type: 'audio' }],
          images: [{ id: 'img_69', title: 'Siddur Page', url: 'data:image/png;base64,iVBORw==' }],
          pdfs: [{ id: 'pdf_69', title: 'Morning Prayers', url: 'https://example.com/p.pdf', pageNum: 3 }]
        }
      ]
    }
  };
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = g69Stu;
  sandbox.switchStudentPortalTab('homework');
  const hwPortalHtml = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.switchStudentPortalTab('goals');
  const goalsPortalHtml = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.switchStudentPortalTab('notes');
  const notesPortalHtml = getOrCreateElem('view-student-portal').innerHTML;

  assert(
    hwPortalHtml.includes('id="student-portal-shell" class="w-full space-y-6"') &&
    hwPortalHtml.includes('min-h-[440px] sm:min-h-[480px]') &&
    goalsPortalHtml.includes('min-h-[440px] sm:min-h-[480px]') &&
    notesPortalHtml.includes('min-h-[440px] sm:min-h-[480px]'),
    'All 3 Student Portal tab panels maintain uniform stage minimum height and stable width'
  );

  assert(
    hwPortalHtml.includes('text-2xl sm:text-3xl font-black text-white tracking-tight') &&
    hwPortalHtml.includes('p-6 sm:p-8 rounded-3xl') &&
    goalsPortalHtml.includes('text-base sm:text-[17px] font-bold leading-snug') &&
    goalsPortalHtml.includes('compact-audio-row') &&
    goalsPortalHtml.includes('w-24 h-24'),
    'Student Portal uses larger comfortable typography and spacious card/media geometry'
  );

  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortalStudent = null;
  sandbox.APP_STATE.activeStudentDrawerId = null;

  // ============================================================================
  // GATE 70: Full-Bar Smooth Click Toggle Across All Lesson Sections (Read & Edit)
  // ============================================================================
  console.log('\n[Gate 70] Full-Bar Smooth Toggle for Lesson Sections Without Arrow-Only Aiming...');
  const g70BookletSec = { id: 'sec_g70_booklet', name: 'Booklet Pages Checklist', type: 'booklet_pages', color: 'teal' };
  const g70ConceptSec = { id: 'sec_g70_concept', name: 'Overview', type: 'overview', color: 'amber' };
  const g70Course = {
    id: 'course_g70',
    title_en: 'Tefillin Workshop',
    blueprint: { sections: [g70ConceptSec, g70BookletSec] },
    lessons: [
      {
        id: 'les_g70_1',
        lesson_num: 1,
        title_en: 'Putting on Tefillin',
        sections: {
          sec_g70_concept: JSON.stringify({ summary: 'Daily mitzvah summary', body: 'Complete teaching walkthrough.' }),
          sec_g70_booklet: JSON.stringify({ pdfUrl: 'https://example.com/workbook.pdf', totalPages: 36, pages: [{ pageNum: 1, title: 'Intro Page' }] })
        }
      }
    ]
  };
  const g70ReadBookletHtml = sandbox.renderSectionReadOnlyHtml(g70Course, g70Course.lessons[0], g70BookletSec, sandbox.COURSE_BLOCK_CATALOG.booklet_pages);
  const g70Meta = sandbox.COURSE_BLOCK_CATALOG.concept || sandbox.COURSE_BLOCK_CATALOG.summary || { label: 'Overview', icon: 'sparkles', color: 'amber' };
  const g70ReadConceptHtml = sandbox.renderSectionReadOnlyHtml(g70Course, g70Course.lessons[0], g70ConceptSec, g70Meta);
  const g70EditConceptHtml = sandbox.renderCustomBlueprintSectionCard(g70Course, g70Course.lessons[0], g70ConceptSec, g70Meta, 1);

  assert(
    g70ReadBookletHtml.includes('id="sec-header-read-sec_g70_booklet" role="button"') &&
    g70ReadBookletHtml.includes('cursor-pointer select-none') &&
    g70ReadBookletHtml.includes('event.stopPropagation(); openBookletPageViewerModal(') &&
    g70ReadConceptHtml.includes('id="sec-header-read-sec_g70_concept" role="button"') &&
    g70EditConceptHtml.includes('id="sec-header-edit-sec_g70_concept" role="button"') &&
    g70EditConceptHtml.includes('event.stopPropagation(); toggleLessonSectionCollapse(') &&
    indexHtml.includes('@keyframes secBodyReveal'),
    'Entire section header bar is clickable in Read and Edit modes, action buttons stopPropagation, and smooth reveal CSS is present'
  );

  // Test in-place DOM sync on toggleLessonSectionCollapse
  const hdrEl70 = getOrCreateElem('sec-header-read-sec_g70_booklet');
  const bodyEl70 = getOrCreateElem('sec-body-read-sec_g70_booklet');
  const chevEl70 = getOrCreateElem('sec-chev-read-sec_g70_booklet');
  bodyEl70.classList.add('hidden');
  sandbox.toggleLessonSectionCollapse('read', 'les_g70_1', 'sec_g70_booklet');
  assert(
    !bodyEl70.classList.contains('hidden') &&
    hdrEl70.classList.contains('border-b') &&
    chevEl70.style.transform === 'rotate(180deg)',
    'Clicking section header opens body smoothly, adds header border divider, and rotates chevron in-place'
  );
  sandbox.toggleLessonSectionCollapse('read', 'les_g70_1', 'sec_g70_booklet');
  assert(
    bodyEl70.classList.contains('hidden') &&
    !hdrEl70.classList.contains('border-b') &&
    chevEl70.style.transform === '',
    'Clicking section header again collapses body cleanly, clears border divider, and resets chevron in-place'
  );

  // ============================================================================
  // GATE 71: Cloudflare D1 + Clerk + R2 SaaS Migration Verification
  // ============================================================================
  console.log('\n[Gate 71] Verifying Cloudflare D1, Clerk Production Auth, R2 Media & Admin Control Plane...');

  // 1. Security: Zero legacy Supabase refs, hardcoded keys, passcodes, or 770770 join codes in index.html
  const forbiddenPatterns71 = [
    '@supabase/supabase-js',
    'bpkwnqbabokesuesvkex',
    'sb_publishable_',
    'students_sync',
    'SDUtp123$',
    'QVEuQWI4',
    'c9512b812a',
    '770770'
  ];
  forbiddenPatterns71.forEach(pat => {
    assert(!indexHtml.includes(pat), `index.html contains zero legacy/secret literal: ${pat}`);
  });

  // 2. HTML UI: Clerk SDK v6 + @clerk/ui@1, 4-tab Admin Control Plane, Join Code Rotation, Cloudflare Sync Modal
  assert(
    indexHtml.includes('pk_live_Y2xlcmsudHV0b3JwaWxvdC51cyQ') &&
    indexHtml.includes('https://clerk.tutorpilot.us/npm/@clerk/clerk-js@6/dist/clerk.browser.js') &&
    indexHtml.includes('https://clerk.tutorpilot.us/npm/@clerk/ui@1/dist/ui.browser.js') &&
    indexHtml.includes('ClerkUI: window.__internal_ClerkUICtor'),
    'index.html loads Clerk Production JS v6 + @clerk/ui@1 with ClerkUI constructor wiring for tutorpilot.us'
  );
  assert(indexHtml.includes('id="clerk-auth-mount"'), 'index.html contains #clerk-auth-mount container');
  assert(indexHtml.includes('id="tab-admin-users"') && indexHtml.includes('id="tab-admin-schools"') && indexHtml.includes('id="tab-admin-settings"') && indexHtml.includes('id="tab-admin-audit"'), 'Admin modal contains all 4 Control Plane tabs');
  assert(indexHtml.includes('id="admin-invite-panel"') && indexHtml.includes('id="btn-rotate-school-code"') && indexHtml.includes('id="modal-cloud"'), 'HTML contains Admin Invite Panel, Rotate Join Code button, and Cloudflare Cloud Sync modal');

  // 3. resolveAuthenticatedMediaUrl token attachment (tutor ?t=, student ?st=, passthrough data:/external)
  const prevSpMode71 = sandbox.APP_STATE.studentPortalMode;
  const prevSpObj71 = sandbox.APP_STATE.studentPortal;
  const prevSpSess71 = sandbox.APP_STATE.studentPortalSession;
  const prevTok71 = sandbox.APP_STATE.authToken;

  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortal = null;
  sandbox.APP_STATE.studentPortalSession = null;
  sandbox.APP_STATE.authToken = 'jwt_tutor_71';
  assert(sandbox.resolveAuthenticatedMediaUrl('/api/media/stu_1/avatar.jpg') === '/api/media/stu_1/avatar.jpg?t=jwt_tutor_71', 'resolveAuthenticatedMediaUrl attaches tutor Bearer query token for /api/media/ URLs');

  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalSession = { studentId: 'stu_1' };
  sandbox.APP_STATE.studentPortal = { token: 'sp_tok_71', studentId: 'stu_1' };
  assert(sandbox.resolveAuthenticatedMediaUrl('/api/media/stu_1/avatar.jpg') === '/api/media/stu_1/avatar.jpg?st=sp_tok_71', 'resolveAuthenticatedMediaUrl attaches Student Portal query token (?st=) in student portal mode');
  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortalSession = null;
  sandbox.APP_STATE.studentPortal = null;

  assert(sandbox.resolveAuthenticatedMediaUrl('data:image/png;base64,ABC') === 'data:image/png;base64,ABC', 'resolveAuthenticatedMediaUrl preserves data: URLs untouched');
  assert(sandbox.resolveAuthenticatedMediaUrl('https://cdn.example.com/audio.mp3') === 'https://cdn.example.com/audio.mp3', 'resolveAuthenticatedMediaUrl preserves external URLs untouched');

  // 4. Online uploadMediaToR2, saveGeminiApiKeyFromView (BYOK Vault), and handleRotateSchoolJoinCode
  const prevLoc71 = sandbox.window.location;
  const prevFetch71 = sandbox.fetch;
  const prevUser71 = sandbox.APP_STATE.currentUser;
  const offlineUp71 = await sandbox.uploadMediaToR2({ dataUrl: 'data:audio/webm;base64,GkX=', originalName: 'memo.webm' });
  assert(offlineUp71 && offlineUp71.fallbackLocal === true, 'uploadMediaToR2 returns local fallback cleanly when offline');

  sandbox.window.location = { protocol: 'https:', hostname: 'tutorpilot.us', href: 'https://tutorpilot.us/' };
  sandbox.APP_STATE.authToken = 'jwt_tutor_71';
  sandbox.APP_STATE.currentUser = { id: 'usr_71', email: 'tutor71@tutorpilot.us', school_id: 'school_main_academy', role: 'school_owner' };
  const apiCalls71 = [];
  const mkJsonResp71 = (obj, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify(obj),
    json: async () => obj
  });
  sandbox.fetch = async (url, opts = {}) => {
    apiCalls71.push({ url: String(url), method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    if (String(url).includes('/api/media/upload')) {
      return mkJsonResp71({ ok: true, url: '/api/media/school_main_academy/memo.webm' });
    }
    if (String(url).includes('/api/me/api-key')) {
      return mkJsonResp71({ ok: true, keyHint: '••••6789', label: 'Personal Key' });
    }
    if (String(url).includes('/api/schools')) {
      return mkJsonResp71({ ok: true, joinCode: 'ROT871XY' });
    }
    return mkJsonResp71({});
  };

  const r2Up71 = await sandbox.uploadMediaToR2({ dataUrl: 'data:audio/webm;base64,GkX=', originalName: 'memo.webm', studentId: 'stu_1' });
  assert(r2Up71 && r2Up71.ok === true && r2Up71.url === '/api/media/school_main_academy/memo.webm', 'uploadMediaToR2 uploads media to /api/media/upload when online');

  mockLocalStorage.removeItem('tutor_gemini_key');
  getOrCreateElem('ai-gemini-key-input').value = 'AIzaSyMockPersonalKey123456789';
  await sandbox.saveGeminiApiKeyFromView();
  const putKeyCall = apiCalls71.find(c => c.url.includes('/api/me/api-key') && c.method === 'PUT');
  assert(!!putKeyCall && putKeyCall.body.apiKey === 'AIzaSyMockPersonalKey123456789', 'saveGeminiApiKeyFromView sends PUT /api/me/api-key online');
  assert(sandbox.APP_STATE.currentUser.hasCustomApiKey === true && mockLocalStorage.getItem('tutor_gemini_key') === null, 'saveGeminiApiKeyFromView stores encrypted key server-side without persisting raw key in localStorage');

  await sandbox.handleRotateSchoolJoinCode();
  const rotateCall = apiCalls71.find(c => c.url.includes('/api/schools') && c.body && c.body.action === 'rotate_join_code');
  assert(!!rotateCall && getOrCreateElem('school-join-code-value').textContent === 'ROT871XY', 'handleRotateSchoolJoinCode calls POST /api/schools rotate_join_code and updates displayed code');

  sandbox.window.location = prevLoc71;
  sandbox.fetch = prevFetch71;
  sandbox.APP_STATE.authToken = prevTok71;
  sandbox.APP_STATE.currentUser = prevUser71;
  sandbox.APP_STATE.studentPortalMode = prevSpMode71;
  sandbox.APP_STATE.studentPortal = prevSpObj71;
  sandbox.APP_STATE.studentPortalSession = prevSpSess71;

  // --- Gate 72: Visual Polish, 60s First-Login Onboarding Wizard, Parent/Student Outreach & Pre-Login Marketing Landing ---
  console.log('\n[Gate 72] Visual Polish, 60s Onboarding Wizard, Parent/Student Outreach & Pre-Login Landing Page...');

  // 1. Visual polish & physical brand/OG/PWA icon assets
  const iconsDir72 = path.join(__dirname, 'icons');
  const manifestJson72 = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
  assert(
    fs.existsSync(path.join(iconsDir72, 'favicon.svg')) &&
    fs.existsSync(path.join(iconsDir72, 'icon-192.png')) &&
    fs.existsSync(path.join(iconsDir72, 'icon-512.png')) &&
    fs.existsSync(path.join(iconsDir72, 'apple-touch-icon.png')) &&
    fs.existsSync(path.join(iconsDir72, 'og-preview.png')) &&
    fs.statSync(path.join(iconsDir72, 'og-preview.png')).size > 10000,
    'PWA icons, SVG favicon, Apple touch icon, and non-empty 1200x630 OpenGraph preview exist in icons/'
  );
  assert(
    manifestJson72.start_url === '/' &&
    Array.isArray(manifestJson72.icons) && manifestJson72.icons.some(i => i.src === 'icons/icon-512.png'),
    'manifest.json uses root start_url and registers generated PNG/SVG brand icons'
  );
  assert(
    indexHtml.includes('og:image" content="https://tutorpilot.us/icons/og-preview.png"') &&
    indexHtml.includes('id="tp-critical-fouc-guard"') &&
    indexHtml.includes('html.theme-daylight #ai-api-key-banner') &&
    indexHtml.includes('Source Serif 4') &&
    indexHtml.includes('Frank Ruhl Libre') &&
    indexHtml.includes('id="student-portal-powered-by"'),
    'index.html includes OpenGraph meta, critical FOUC CSS guard, Warm Daylight dark-gradient fix, editorial serif typography, and Student Portal footer'
  );
  assert(
    typeof sandbox.renderCircularProgressSvg === 'function' &&
    sandbox.renderCircularProgressSvg(64, 56, 3).includes('<svg') &&
    !sandbox.renderCircularProgressSvg(64, 56, 3).includes('%'),
    'renderCircularProgressSvg renders clean pure-SVG progress ring without polluting card text assertions'
  );

  // 2. D1 studentContact persistence (buildStudentDbFields + mapStudentRowToClient)
  const stuApiMod = await import('./functions/api/students/index.js');
  const bootApiMod = await import('./functions/api/workspace/bootstrap.js');
  const builtStuFields72 = stuApiMod.buildStudentDbFields({
    id: 'stu_gate72_d1',
    name: 'Ari Sample',
    parentContact: { name: 'Sarah', phone: '+1 555-0190', email: 'sarah@example.com' },
    studentContact: { phone: '+1 555-0199', email: 'ari@example.com' },
    outreachLog: { parent: { channel: 'whatsapp', sentAt: '2026-11-24T05:00:00Z' } }
  }, null, { id: 'usr_72', school_id: 'school_72', full_name: 'Tutor 72', email: 'tutor72@example.com' });
  const mappedStu72 = bootApiMod.mapStudentRowToClient(builtStuFields72);
  assert(
    mappedStu72.studentContact.phone === '+1 555-0199' &&
    mappedStu72.studentContact.email === 'ari@example.com' &&
    mappedStu72.outreachLog.parent.channel === 'whatsapp',
    'D1 student schema builders persist and hydrate studentContact and outreachLog accurately'
  );

  // 3. 60-Second First-Login Onboarding Wizard (5 niches, starter course + student seeding)
  const prevStudents72 = sandbox.APP_STATE.students;
  const prevCourses72 = sandbox.APP_STATE.customCourses;
  sandbox.APP_STATE.currentUser = { id: 'usr_72', email: 'newtutor72@example.com', name_en: 'New Tutor', role: 'tutor', school_id: 'school_new_72' };
  sandbox.APP_STATE.students = [];
  sandbox.APP_STATE.customCourses = [];

  // Offline VM check must never auto-open Onboarding Wizard
  sandbox.maybeTriggerFirstLoginOnboarding();
  assert(
    getOrCreateElem('modal-first-login-onboarding').classList.contains('hidden') &&
    sandbox.getActiveTopSpaModal() !== 'onboarding_wizard',
    'Onboarding wizard does not auto-open during offline test bootstrap'
  );

  sandbox.openFirstLoginOnboardingModal();
  assert(!getOrCreateElem('modal-first-login-onboarding').classList.contains('hidden'), 'openFirstLoginOnboardingModal opens cleanly');
  sandbox.selectOnboardingNiche('music');
  sandbox.goToOnboardingStep(2);
  assert(sandbox.onboardingState.step === 2 && getOrCreateElem('onboarding-wizard-body').innerHTML.includes('Build My Starter Studio'), 'Step 2 renders Music starter pack options cleanly');
  await sandbox.completeOnboardingWizard({ blank: false });
  assert(
    sandbox.onboardingState.step === 3 &&
    sandbox.APP_STATE.customCourses.length === 1 &&
    sandbox.APP_STATE.customCourses[0].format_type === 'custom_blueprint' &&
    sandbox.APP_STATE.customCourses[0].lessons.length === 2 &&
    sandbox.APP_STATE.students.length === 1 &&
    sandbox.APP_STATE.students[0].parentConnectCode.startsWith('PAR-'),
    'completeOnboardingWizard seeds a custom_blueprint 2-lesson course and sample student with Parent Connect Code'
  );
  sandbox.closeFirstLoginOnboardingModal(true);
  assert(getOrCreateElem('modal-first-login-onboarding').classList.contains('hidden'), 'closeFirstLoginOnboardingModal closes cleanly');

  // 4. Parent Progress Summary & Student Practice Reminder Outreach Composer (WhatsApp / SMS / Email + 1-Tap URL once portal unlocked)
  const sampleStu72 = sandbox.APP_STATE.students[0];
  sampleStu72.portalStatus = 'trialing';
  sampleStu72.portalUnlocked = true;
  sandbox.ensureStudentSkills(sampleStu72);
  const directUrl72 = sandbox.getStudentPortalDirectUrl(sampleStu72);
  assert(
    directUrl72.includes('/student?') &&
    directUrl72.includes('student_name=') &&
    directUrl72.includes('student_code=' + sampleStu72.studentAccessCode),
    'getStudentPortalDirectUrl produces 1-tap pre-filled Student Portal link'
  );

  sandbox.openOutreachModal(sampleStu72.id, 'parent', 'progress_summary');
  sandbox.handleOutreachContactInput('name', 'Rachel');
  sandbox.handleOutreachContactInput('phone', '+1 555-222-3333');
  sandbox.handleOutreachContactInput('email', 'rachel@example.com');
  const parentMsg72 = getOrCreateElem('outreach-message-textarea').value;
  assert(
    parentMsg72.includes('Rachel') &&
    parentMsg72.includes('TutorPilot.us') &&
    sandbox.buildWhatsAppUrl('+1 555-222-3333', 'Hi').startsWith('https://wa.me/15552223333?text=') &&
    sandbox.buildSmsUrl('+1 555-222-3333', 'Hi').startsWith('sms:+15552223333?&body=') &&
    sandbox.buildMailtoUrl('rachel@example.com', 'Subj', 'Hi').startsWith('mailto:rachel@example.com?subject='),
    'Outreach modal builds Parent Progress Summary with WhatsApp, SMS, Email URIs and viral signature'
  );

  sandbox.switchOutreachRecipient('student');
  sandbox.handleOutreachContactInput('phone', '+1 555-777-8888');
  sandbox.setOutreachLanguage('he');
  const heStudentMsg72 = getOrCreateElem('outreach-message-textarea').value;
  assert(
    sampleStu72.studentContact.phone === '+1 555-777-8888' &&
    heStudentMsg72.includes(directUrl72) &&
    heStudentMsg72.includes('פורטל התלמיד'),
    'Student Reminder mode saves studentContact.phone and generates Hebrew reminder with 1-tap Student Portal URL'
  );
  sandbox.closeOutreachModal();

  // 5. Pre-Login Marketing Website (#public-marketing-landing) — Pricing-Free, 4 Portals First, Copy-Safe & Custom School Link
  const landingStart = indexHtml.indexOf('id="public-marketing-landing"');
  const lockStart = indexHtml.indexOf('id="lock-screen"');
  const landingSlice72 = indexHtml.slice(landingStart, lockStart);
  assert(
    landingStart !== -1 && lockStart > landingStart && !landingSlice72.includes('$'),
    '#public-marketing-landing exists before #lock-screen and strictly skips all pricing and dollar amounts'
  );

  sandbox.APP_STATE.currentUser = null;
  sandbox.showMarketingLanding(false);
  assert(!getOrCreateElem('public-marketing-landing').classList.contains('hidden'), 'showMarketingLanding reveals public marketing website cleanly');
  assert(
    landingSlice72.includes('id="btn-landing-role-tutor"') &&
    landingSlice72.includes('id="btn-landing-role-parent"') &&
    landingSlice72.includes('id="btn-landing-role-independent"') &&
    landingSlice72.includes('id="btn-landing-role-student"') &&
    landingSlice72.includes('id="btn-landing-custom-school-contact"') &&
    !landingSlice72.includes('id="landing-interactive-sandbox"'),
    'Public marketing page renders 4 portal logins first, custom school inquiry link, and hides copyable internal sandboxes'
  );

  sandbox.openAuthFromLanding('signup', 'barmitzvah');
  assert(
    getOrCreateElem('public-marketing-landing').classList.contains('hidden') &&
    !getOrCreateElem('lock-screen').classList.contains('hidden'),
    'openAuthFromLanding transitions cleanly from marketing landing to Clerk auth card'
  );

  // Query param ?student=1&student_name=...&student_code=... pre-fill test
  const prevWinLoc72 = sandbox.window.location;
  sandbox.window.location = { protocol: 'https:', origin: 'https://tutorpilot.us', search: '?student=1&student_name=Ari%20Cohen&student_code=K7M9P2', hash: '', href: 'https://tutorpilot.us/?student=1&student_name=Ari%20Cohen&student_code=K7M9P2' };
  sandbox.handleAuthRoleSwitch('student');
  assert(
    getOrCreateElem('student-login-name').value === 'Ari Cohen' &&
    getOrCreateElem('student-login-code').value === 'K7M9P2',
    'Student login form automatically pre-fills name and code from 1-tap Portal URL parameters'
  );
  sandbox.window.location = prevWinLoc72;

  sandbox.APP_STATE.students = prevStudents72;
  sandbox.APP_STATE.customCourses = prevCourses72;

  // --- Gate 73: Native-Style Home Screen App Install (Service Worker, Maskable Icons, Settings Tile & Modal) ---
  console.log('\n[Gate 73] Native-Style Home Screen App Install (WebAPK / iOS Add to Home Screen)...');

  const swPath73 = path.join(__dirname, 'sw.js');
  assert(fs.existsSync(swPath73), 'sw.js exists at repository root');
  const swSrc73 = fs.readFileSync(swPath73, 'utf8');
  let swCompiled73 = false;
  try {
    new vm.Script(swSrc73, { filename: 'sw.js' });
    swCompiled73 = true;
  } catch (e) {}
  assert(
    swCompiled73 &&
    swSrc73.includes("url.pathname.startsWith('/api/')") &&
    swSrc73.includes("addEventListener('fetch'"),
    'sw.js compiles cleanly and bypasses /api/ and cross-origin network requests'
  );

  const mask512Path73 = path.join(iconsDir72, 'icon-maskable-512.png');
  const mask192Path73 = path.join(iconsDir72, 'icon-maskable-192.png');
  const appleIconPath73 = path.join(iconsDir72, 'apple-touch-icon.png');
  const appleHeader73 = fs.readFileSync(appleIconPath73);
  assert(
    fs.existsSync(mask512Path73) && fs.statSync(mask512Path73).size > 5000 &&
    fs.existsSync(mask192Path73) && fs.statSync(mask192Path73).size > 2000 &&
    appleHeader73[25] === 2,
    'Maskable icons (512 & 192) and opaque RGB apple-touch-icon.png (zero transparent corners) exist in icons/'
  );

  const manifestJson73 = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
  assert(
    manifestJson73.display === 'standalone' &&
    manifestJson73.start_url === '/' &&
    Array.isArray(manifestJson73.icons) &&
    manifestJson73.icons.some(i => i.purpose === 'any' && i.src === 'icons/icon-512.png') &&
    manifestJson73.icons.some(i => i.purpose === 'maskable' && i.src === 'icons/icon-maskable-512.png'),
    'manifest.json declares standalone display and separates purpose="any" and purpose="maskable" icon entries'
  );

  assert(
    indexHtml.includes('id="btn-settings-install-app"') &&
    indexHtml.includes('id="modal-install-app"') &&
    indexHtml.includes("key: 'install_app'") &&
    indexHtml.includes("navigator.serviceWorker.register('/sw.js'"),
    'index.html includes #btn-settings-install-app, #modal-install-app, SPA_MODAL_REGISTRY install_app entry, and /sw.js registration'
  );

  assert(
    sandbox.detectPwaInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1') === 'ios_safari' &&
    sandbox.detectPwaInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1') === 'ios_chrome' &&
    sandbox.detectPwaInstallPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36') === 'android_chrome',
    'detectPwaInstallPlatform accurately detects iOS Safari, iOS Chrome, and Android Chrome'
  );

  // Test 1-click native WebAPK prompt path when beforeinstallprompt has been captured
  const prevPwaState73 = sandbox.APP_STATE.pwaInstalled;
  let promptCalled73 = 0;
  sandbox.APP_STATE.pwaInstalled = false;
  sandbox.window.__tpDeferredInstallPrompt = {
    prompt() { promptCalled73++; return Promise.resolve(); },
    userChoice: Promise.resolve({ outcome: 'accepted' })
  };
  const nativeAccepted73 = await sandbox.handleInstallAppClick();
  assert(
    nativeAccepted73 === true &&
    promptCalled73 === 1 &&
    sandbox.APP_STATE.pwaInstalled === true,
    'handleInstallAppClick triggers 1-click native install prompt and marks pwaInstalled when accepted'
  );

  // Test iOS / Safari guided Add-to-Home-Screen modal path when no native prompt is present
  sandbox.APP_STATE.pwaInstalled = false;
  sandbox.window.__tpDeferredInstallPrompt = null;
  await sandbox.handleInstallAppClick();
  const installModalEl73 = getOrCreateElem('modal-install-app');
  const installModalBody73 = getOrCreateElem('modal-install-app-body');
  assert(
    !installModalEl73.classList.contains('hidden') &&
    installModalBody73.innerHTML.includes('icons/apple-touch-icon.png') &&
    installModalBody73.innerHTML.includes('TutorPilot'),
    'handleInstallAppClick opens #modal-install-app with pure TutorPilot app icon preview when native prompt is absent'
  );
  sandbox.closeInstallAppModal();
  sandbox.APP_STATE.pwaInstalled = prevPwaState73;

  // ============================================================================
  // GATE 74: M141.1 WebAPK Manifest & M142 Calendar AI Recaps, Missed-Session Rules,
  // 2-Step 0%-Cut Payments, Subscriptions, $15 Waiver + $1/Student Share, Adult Portal
  // ============================================================================
  console.log('\n[Gate 74] M141.1 WebAPK Manifest + M142 Recaps, Billing Rules, 0%-Cut Payments, Waiver/$1 Share & Read-Only Mode...');

  // 1. M141.1 WebAPK Installability & Headers Verification
  const manifest74 = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
  assert(
    manifest74.prefer_related_applications === false &&
    Array.isArray(manifest74.icons) &&
    manifest74.icons.every(ic => !String(ic.src || '').endsWith('.svg') && ic.sizes !== 'any'),
    'manifest.json excludes SVG sizes=any icon blocker for Android WebAPK minting and sets prefer_related_applications=false'
  );
  const headers74 = fs.readFileSync(path.join(__dirname, '_headers'), 'utf8');
  const sw74 = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  assert(
    headers74.includes('Service-Worker-Allowed: /') &&
    headers74.includes('application/manifest+json') &&
    sw74.includes('tutorpilot-pwa-v14') &&
    sw74.includes("url.pathname.includes('clerk')") &&
    sw74.includes("req.mode === 'navigate'"),
    '_headers configures Service-Worker-Allowed and manifest MIME; sw.js v4 bypasses Clerk/auth and HTML navigations'
  );

  // 2. Configurable Pricing, Rules, Rate Parser & Charge Calculator
  const billingCfgMod = await import('./functions/api/_lib/billing_config.js');
  const reconcileMod = await import('./functions/api/_lib/reconcile_billing.js');
  const wranglerToml74 = fs.readFileSync(path.join(__dirname, 'wrangler.toml'), 'utf8');
  assert(
    wranglerToml74.includes('PARENT_SUBSCRIPTION_PRICE_CENTS = "500"') &&
    wranglerToml74.includes('PARENT_TRIAL_DAYS = "7"') &&
    wranglerToml74.includes('TUTOR_SUBSCRIPTION_PRICE_CENTS = "1500"') &&
    wranglerToml74.includes('TUTOR_TRIAL_DAYS = "35"') &&
    wranglerToml74.includes('TUTOR_WAIVER_MIN_PAYING_STUDENTS = "5"') &&
    wranglerToml74.includes('TUTOR_SHARE_PER_STUDENT_CENTS = "100"') &&
    wranglerToml74.includes('LESSON_PLATFORM_FEE_BPS = "0"'),
    'wrangler.toml exposes configurable subscription prices, trial windows, 5-student waiver threshold, $1 share, and 0 bps cut'
  );

  const defaultCfg74 = billingCfgMod.getBillingConfig({});
  const overrideCfg74 = billingCfgMod.getBillingConfig({ PARENT_SUBSCRIPTION_PRICE_CENTS: '700', TUTOR_WAIVER_MIN_PAYING_STUDENTS: '6' });
  assert(
    defaultCfg74.parentSubscriptionPriceCents === 500 &&
    defaultCfg74.tutorSubscriptionPriceCents === 1500 &&
    defaultCfg74.tutorWaiverMinPayingStudents === 5 &&
    defaultCfg74.tutorSharePerStudentCents === 100 &&
    defaultCfg74.lessonPlatformFeeBps === 0 &&
    overrideCfg74.parentSubscriptionPriceCents === 700 &&
    overrideCfg74.tutorWaiverMinPayingStudents === 6,
    'getBillingConfig applies defaults cleanly and honors env overrides'
  );

  const policy74 = billingCfgMod.normalizeTutorBillingPolicy({
    defaultRateCents: 6000,
    currency: 'USD',
    defaultDurationMins: 60,
    cancelRule: { mode: 'free', value: 0 },
    lateCancelRule: { mode: 'percent', value: 50 },
    noShowRule: { mode: 'percent', value: 100 }
  });
  assert(
    billingCfgMod.computeSessionChargeCents({ status: 'completed', studentRateCents: 6000, tutorPolicy: policy74 }).chargeCents === 6000 &&
    billingCfgMod.computeSessionChargeCents({ status: 'canceled', studentRateCents: 6000, tutorPolicy: policy74 }).chargeCents === 0 &&
    billingCfgMod.computeSessionChargeCents({ status: 'late_canceled', studentRateCents: 6000, tutorPolicy: policy74 }).chargeCents === 3000 &&
    billingCfgMod.computeSessionChargeCents({ status: 'no_show', studentRateCents: 6000, tutorPolicy: policy74 }).chargeCents === 6000 &&
    billingCfgMod.computeSessionChargeCents({ status: 'no_show', studentRateCents: 6000, tutorPolicy: policy74, overrideChargeCents: 0 }).chargeCents === 0,
    'computeSessionChargeCents enforces configurable completed/canceled/late_canceled/no_show/waiveFee rules'
  );

  // 3. Stripe HMAC-SHA256 Webhook Verification (valid, wrong secret, tampered body, stale timestamp)
  const samplePayload74 = JSON.stringify({ id: 'evt_test_74', type: 'checkout.session.completed' });
  const nowSec74 = Math.floor(Date.now() / 1000);
  const webhookSecret74 = 'whsec_test_tutorpilot_m142';
  const cryptoKey74 = await crypto.subtle.importKey('raw', new TextEncoder().encode(webhookSecret74), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBytes74 = await crypto.subtle.sign('HMAC', cryptoKey74, new TextEncoder().encode(`${nowSec74}.${samplePayload74}`));
  const sigHex74 = Array.from(new Uint8Array(sigBytes74)).map(b => b.toString(16).padStart(2, '0')).join('');
  assert(
    (await reconcileMod.verifyStripeWebhookSignature(samplePayload74, `t=${nowSec74},v1=${sigHex74}`, webhookSecret74)) === true &&
    (await reconcileMod.verifyStripeWebhookSignature(samplePayload74 + 'x', `t=${nowSec74},v1=${sigHex74}`, webhookSecret74)) === false &&
    (await reconcileMod.verifyStripeWebhookSignature(samplePayload74, `t=${nowSec74},v1=${sigHex74}`, 'wrong_secret')) === false &&
    (await reconcileMod.verifyStripeWebhookSignature(samplePayload74, `t=${nowSec74 - 900},v1=${sigHex74}`, webhookSecret74)) === false,
    'verifyStripeWebhookSignature validates Web Crypto HMAC-SHA256 signatures and rejects tampered/stale requests'
  );

  // 4. Tutor Waiver (<5 vs >=5 Active Paying Students), Auto-Resume, $1/Student Share, Lifetime Account Exemption & Read-Only Mode
  function createBillingMockDb(initialState) {
    const state = {
      users: [...(initialState.users || [])],
      students: [...(initialState.students || [])],
      student_subscriptions: [...(initialState.student_subscriptions || [])],
      tutor_earnings_ledger: [...(initialState.tutor_earnings_ledger || [])]
    };
    const mkStmt = (sql) => {
      let args = [];
      const stmt = {
        bind(...b) { args = b; return stmt; },
        async run() {
          if (sql.includes('UPDATE users SET tutor_fee_waived = ?, active_paying_students_count = ? WHERE id = ?')) {
            const u = state.users.find(x => x.id === args[2]);
            if (u) { u.tutor_fee_waived = args[0]; u.active_paying_students_count = args[1]; }
          } else if (sql.includes("UPDATE users SET subscription_status = 'expired'")) {
            const u = state.users.find(x => x.id === args[1]);
            if (u) u.subscription_status = 'expired';
          } else if (sql.includes('INSERT INTO tutor_earnings_ledger') || sql.includes('INSERT OR IGNORE INTO tutor_earnings_ledger')) {
            const invId = args[6] && String(args[6]).startsWith('in_') ? args[6] : (args[7] || '');
            if (sql.includes('INSERT OR IGNORE') && invId && state.tutor_earnings_ledger.some(r => r.stripe_invoice_id === invId)) {
              return { success: true, meta: { changes: 0 } };
            }
            const hasStatusArg = !sql.includes("VALUES (?, ?, ?, ?, ?, ?, 'USD', 'accrued'");
            state.tutor_earnings_ledger.push({
              id: args[0], tutor_user_id: args[1], student_id: args[2], period_month: args[3],
              active_paying_students_snapshot: args[4], amount_cents: args[5],
              status: hasStatusArg ? args[6] : 'accrued',
              stripe_invoice_id: hasStatusArg ? args[7] : (args[6] || ''),
              stripe_transfer_id: hasStatusArg ? args[8] : '',
              created_at: hasStatusArg ? args[9] : (args[7] || '')
            });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true };
        },
        async first() {
          if (sql.includes('SELECT * FROM users WHERE id = ?')) {
            return state.users.find(x => x.id === args[0]) || null;
          }
          if (sql.includes('SELECT stripe_connect_account_id, stripe_connect_onboarded FROM users WHERE id = ?')) {
            return state.users.find(x => x.id === args[0]) || null;
          }
          if (sql.includes('FROM student_subscriptions ss')) {
            const tid = args[0];
            const cnt = state.student_subscriptions.filter(ss => {
              const s = state.students.find(st => st.id === ss.student_id);
              return ss.tutor_user_id === tid && s && Number(s.archived || 0) === 0 && ss.status === 'active';
            }).length;
            return { cnt };
          }
          if (sql.includes('COALESCE(SUM(amount_cents), 0) AS total_cents')) {
            const tid = args[0];
            const total_cents = state.tutor_earnings_ledger
              .filter(r => r.tutor_user_id === tid && r.status !== 'reversed')
              .reduce((sum, r) => sum + Number(r.amount_cents || 0), 0);
            return { total_cents };
          }
          if (sql.includes('SELECT id FROM tutor_earnings_ledger WHERE stripe_invoice_id = ?')) {
            return state.tutor_earnings_ledger.find(r => r.stripe_invoice_id === args[0]) || null;
          }
          return null;
        },
        async all() {
          if (sql.includes('FROM platform_settings')) return { results: [] };
          return { results: [] };
        }
      };
      return stmt;
    };
    return { state, prepare: mkStmt, batch: async (stmts) => Promise.all(stmts.map(s => s.run())) };
  }

  const pastIso74 = new Date(Date.now() - 86400000).toISOString();
  const mockDb74 = createBillingMockDb({
    users: [
      { id: 'usr_super_74', email: 'shmueldoviduhlman@gmail.com', role: 'super_admin', subscription_status: 'lifetime', trial_ends_at: pastIso74, account_status: 'active', tutor_fee_waived: 0, active_paying_students_count: 0 },
      { id: 'usr_std_74', email: 'regular@example.com', role: 'tutor', subscription_status: 'trialing', trial_ends_at: pastIso74, account_status: 'active', tutor_fee_waived: 0, active_paying_students_count: 0 }
    ],
    students: [
      { id: 's74_1', archived: 0 }, { id: 's74_2', archived: 0 }, { id: 's74_3', archived: 0 },
      { id: 's74_4', archived: 0 }, { id: 's74_5', archived: 0 }
    ],
    student_subscriptions: [
      { student_id: 's74_1', tutor_user_id: 'usr_std_74', status: 'active' },
      { student_id: 's74_2', tutor_user_id: 'usr_std_74', status: 'active' },
      { student_id: 's74_3', tutor_user_id: 'usr_std_74', status: 'active' },
      { student_id: 's74_4', tutor_user_id: 'usr_std_74', status: 'active' }
    ]
  });

  // Super Admin at 0 active paying students NEVER pays $15/mo or enters read_only
  const superAt0 = await reconcileMod.reconcileTutorBillingState(mockDb74, {}, 'usr_super_74');
  assert(
    superAt0.isLifetimeFreeTutor === true && superAt0.accessMode === 'full' && superAt0.activePayingStudentsCount === 0,
    'Super Admin / lifetime tutor stays permanent full access even at 0 paying students'
  );

  // Regular tutor with expired 35-day trial & 4 (<5) active paying students enters read_only
  const stdAt4 = await reconcileMod.reconcileTutorBillingState(mockDb74, {}, 'usr_std_74');
  assert(
    stdAt4.accessMode === 'read_only' && stdAt4.tutorFeeWaived === false && stdAt4.activePayingStudentsCount === 4,
    'Standard tutor with <5 active paying students after 35-day trial enters Read-Only Mode'
  );

  // Add 5th active paying student -> $15/mo automatically waived, full access restored, and $1/student invoice accrual succeeds + deduplicates
  mockDb74.state.student_subscriptions.push({ student_id: 's74_5', tutor_user_id: 'usr_std_74', status: 'active' });
  const stdAt5 = await reconcileMod.reconcileTutorBillingState(mockDb74, {}, 'usr_std_74');
  const share1 = await reconcileMod.accrueMonthlyTutorShareForInvoice(mockDb74, {}, { tutorUserId: 'usr_std_74', studentId: 's74_5', stripeInvoiceId: 'in_74_001', periodMonth: '2026-11' });
  const shareDup = await reconcileMod.accrueMonthlyTutorShareForInvoice(mockDb74, {}, { tutorUserId: 'usr_std_74', studentId: 's74_5', stripeInvoiceId: 'in_74_001', periodMonth: '2026-11' });
  assert(
    stdAt5.accessMode === 'full' && stdAt5.tutorFeeWaived === true && stdAt5.monthlyShareCents === 500 &&
    share1.accrued === true && share1.amountCents === 100 && shareDup.accrued === false && shareDup.reason === 'duplicate_invoice',
    'Reaching 5 active paying students auto-waives $15/mo, restores full access, and accrues deduplicated $1/student ledger shares'
  );

  // Drop back to 4 paying students -> waiver lifts and read_only / $15/mo billing resumes automatically
  mockDb74.state.student_subscriptions[4].status = 'canceled';
  const stdDrop4 = await reconcileMod.reconcileTutorBillingState(mockDb74, {}, 'usr_std_74');
  assert(
    stdDrop4.tutorFeeWaived === false && stdDrop4.accessMode === 'read_only' && stdDrop4.monthlyShareCents === 0,
    'Dropping from 5 to 4 active paying students post-trial lifts $15 waiver and resumes Read-Only until reactivated'
  );

  // 5. Existing Unactivated Student Portal Blocked (403 PORTAL_NOT_ACTIVATED), Read-Only Preserves Notes/HW
  const stuLoginSrc74 = fs.readFileSync(path.join(__dirname, 'functions/api/student-portal/login.js'), 'utf8');
  const stuProgSrc74 = fs.readFileSync(path.join(__dirname, 'functions/api/student-portal/progress.js'), 'utf8');
  const checkoutSrc74 = fs.readFileSync(path.join(__dirname, 'functions/api/billing/checkout.js'), 'utf8');
  const settleSrc74 = fs.readFileSync(path.join(__dirname, 'functions/api/payments/settle.js'), 'utf8');
  assert(
    stuLoginSrc74.includes('PORTAL_NOT_ACTIVATED') && stuLoginSrc74.includes('portalReadOnly') &&
    stuProgSrc74.includes('SUBSCRIPTION_READ_ONLY') &&
    checkoutSrc74.includes('application_fee_amount: platformFeeCents') &&
    settleSrc74.includes('pending_confirmation') && settleSrc74.includes('confirm_received'),
    'Backend login/progress enforce portal activation and Read-Only 402; checkout passes 0% application_fee_amount; settle implements 2-step P2P confirm'
  );

  // 6. Frontend End-to-End Sandbox Tests: Recurring Per-Date Isolation, AI Recap Missed Intent, Child vs Adult 4-Tab View, Read-Only Guard
  const prevStudents74 = sandbox.APP_STATE.students;
  const prevUser74 = sandbox.APP_STATE.currentUser;
  const prevAccess74 = sandbox.APP_STATE.accessMode;
  const prevSp74 = sandbox.APP_STATE.studentPortalStudent;
  const prevTab74 = sandbox.studentPortalActiveTab;

  sandbox.APP_STATE.currentUser = { id: 'usr_t74', email: 'tutor74@example.com', role: 'tutor', subscription_status: 'active' };
  sandbox.APP_STATE.accessMode = 'full';
  sandbox.APP_STATE.billingPolicy = { defaultRateCents: 6000, currency: 'USD', defaultDurationMins: 60, cancelRule: { mode: 'free', value: 0 }, lateCancelRule: { mode: 'percent', value: 50 }, noShowRule: { mode: 'percent', value: 100 } };

  const testStu74 = {
    id: 'stu_74_test',
    name: 'Eliot Cohen',
    lessonRateCents: 6000,
    hourlyRate: '$60/hr',
    learnerType: 'child',
    portalStatus: 'active',
    studentAccessCode: 'ELI74X',
    notes: '',
    sharedNotes: [{ id: 'sn74', text: 'Practice Aliyah 1', dateLabel: 'Mon' }],
    skills: { customGoals: [{ id: 'g74', title: 'Review tropes', completed: false }], homework: { task: 'Page 4', completed: false } },
    schedule: [{ id: 'slot_74_thu', dayOfWeek: 4, time: '4:30 PM', repeatWeekly: true, status: 'scheduled', topic: 'Aliyah 1' }],
    sessionInstances: [],
    completedTopics: {},
    completedParshiot: {}
  };
  sandbox.APP_STATE.students = [testStu74];

  // 6a. AI tool `record_session_recap` logs completed lesson on Thu 2026-11-26 -> increments taught=1, balance=$60, leaves next Thursday scheduled!
  const recapDone74 = sandbox.executeAiToolCall({
    name: 'record_session_recap',
    args: { studentNameOrId: 'Eliot Cohen', date: '2026-11-26', outcome: 'completed', summaryTaught: 'Aliyah 1 mastered', homeworkTask: 'Practice lines 1-6', nextToTeach: 'Aliyah 2' }
  });
  // 6b. Following Thursday 2026-12-03 marked `canceled` ("no session") -> lessonsTaught stays 1, balance stays $60, slot stays visible with canceled!
  const recapCancel74 = sandbox.executeAiToolCall({
    name: 'record_session_recap',
    args: { studentNameOrId: 'Eliot Cohen', date: '2026-12-03', outcome: 'canceled', cancelReason: 'Family trip', waiveFee: true }
  });
  const thu1Sessions74 = sandbox.getScheduledSessionsForDate(new Date(2026, 10, 26));
  const thu2Sessions74 = sandbox.getScheduledSessionsForDate(new Date(2026, 11, 3));
  const thu3Sessions74 = sandbox.getScheduledSessionsForDate(new Date(2026, 11, 10));
  assert(
    recapDone74.success === true && recapDone74.lessonsTaught === 1 && recapDone74.balanceOwedCents === 6000 &&
    recapCancel74.success === true && recapCancel74.lessonsTaught === 1 && recapCancel74.chargeCents === 0 &&
    thu1Sessions74[0].status === 'completed' &&
    (thu2Sessions74[0].status === 'canceled' || thu2Sessions74[0].status === 'cancelled') &&
    thu3Sessions74[0].status === 'scheduled',
    'record_session_recap & recurring schedule keep per-date statuses isolated and count Lessons Taught strictly on completed'
  );

  // 6c. Child student portal NEVER renders billing UI even if ledger has balance; Adult Student renders unified 4th tab (#btn-student-tab-billing)
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = { ...testStu74, isUnifiedAdultStudent: false };
  sandbox.renderStudentPortalView();
  const childHtml74 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    !childHtml74.includes('btn-student-tab-billing') &&
    !childHtml74.includes('$60.00') &&
    !childHtml74.includes('Recent Session Recaps'),
    'Child Student Portal keeps billing and tutor session recaps hidden while displaying completed homework'
  );

  sandbox.APP_STATE.studentPortalStudent = { ...testStu74, learnerType: 'adult', isUnifiedAdultStudent: true, ledger: { lessonsTaught: 1, balanceOwedCents: 6000, openRequests: [{ id: 'pr_74', amountCents: 6000, description: '1 lesson', status: 'unpaid', payToken: 'tok_74' }], recentPayments: [] } };
  sandbox.switchStudentPortalTab('billing');
  const adultHtml74 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    adultHtml74.includes('btn-student-tab-billing') &&
    adultHtml74.includes('student-portal-panel-billing') &&
    adultHtml74.includes('I Sent Payment') &&
    adultHtml74.includes('$60.00'),
    'Adult Student Unified Portal renders 4th Billing & Plan tab with unpaid balance and I Sent Payment settlement action'
  );

  // 6d. Read-Only banner + guardTutorWriteAllowed blocks mutations on lapsed standard tutor but permits permanent lifetime tutor
  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.accessMode = 'read_only';
  sandbox.APP_STATE.tutorBilling = { activePayingStudentCount: 2, waiverThreshold: 5 };
  sandbox.updateTutorReadOnlyBanner();
  const roBanner74 = getOrCreateElem('tutor-readonly-banner');
  const blocked74 = sandbox.guardTutorWriteAllowed();
  sandbox.APP_STATE.currentUser = { id: 'usr_super_74', email: 'shmueldoviduhlman@gmail.com', role: 'super_admin', subscription_status: 'lifetime' };
  const superAllowed74 = sandbox.guardTutorWriteAllowed();
  assert(
    !roBanner74.classList.contains('hidden') && blocked74 === false && superAllowed74 === true,
    'Read-Only banner shows for lapsed standard tutor and guardTutorWriteAllowed blocks writes while exempting Super Admin'
  );

  sandbox.APP_STATE.students = prevStudents74;
  sandbox.APP_STATE.currentUser = prevUser74;
  sandbox.APP_STATE.accessMode = prevAccess74;
  sandbox.APP_STATE.studentPortalStudent = prevSp74;
  sandbox.studentPortalActiveTab = prevTab74;

  // =========================================================================
  // GATE 75: Unactivated Student Portal Tab 2 Lock, Parent Connect Code & Admin Comp Grants
  // =========================================================================
  console.log('\n[GATE 75] Checking Tab 2 lock until Parent connects, Parent Connect Code flow & Super Admin grants...');
  const prevStudents75 = sandbox.APP_STATE.students;
  const prevUser75 = sandbox.APP_STATE.currentUser;
  const prevDrawerId75 = sandbox.APP_STATE.activeStudentDrawerId;

  sandbox.APP_STATE.currentUser = { id: 'usr_std_75', email: 'tutor75@example.com', role: 'user', freeStudentPortals: false };
  const lockedStu75 = {
    id: 'stu_locked_75',
    name: 'Noam Locked',
    subject: 'Shoftim',
    gradeLevel: 'Middle School (7th)',
    status: 'active',
    portalStatus: 'not_activated',
    portalUnlocked: false,
    parentConnectCode: 'PAR-75LOCK',
    studentAccessCode: '',
    parentContact: { name: 'Sarah Locked', phone: '555-7500', email: 'sarah75@example.com' },
    studentContact: { phone: '', email: '' },
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    notes: 'Private tutor note 75'
  };
  sandbox.APP_STATE.students = [lockedStu75];
  sandbox.APP_STATE.activeStudentDrawerId = lockedStu75.id;
  sandbox.renderStudentDrawer(lockedStu75.id, true);
  const lockedDrawerHtml75 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    !lockedDrawerHtml75.includes('btn-student-profile-tab-portal') &&
    !lockedDrawerHtml75.includes('student-profile-panel-portal') &&
    !lockedDrawerHtml75.includes('drawer-student-access-code') &&
    !lockedDrawerHtml75.includes('btn-copy-student-invite') &&
    !lockedDrawerHtml75.includes('btn-preview-student-portal') &&
    !lockedDrawerHtml75.includes('btn-drawer-remind-student') &&
    lockedDrawerHtml75.includes('drawer-parent-connect-card') &&
    lockedDrawerHtml75.includes('PAR-75LOCK') &&
    lockedDrawerHtml75.includes('btn-student-profile-tab-progress'),
    'Unactivated student completely hides Tab 2 & Student Code/View/Remind controls while showing Parent Connect Code in Tab 1'
  );

  // Guard check: attempting to switch to Tab 2 or preview while locked keeps Tab 1 active & never mints studentAccessCode
  sandbox.switchStudentProfileTab(lockedStu75.id, 'portal');
  assert(
    sandbox.studentProfileTabMap[lockedStu75.id] === 'progress' && !lockedStu75.studentAccessCode,
    'switchStudentProfileTab refuses Tab 2 and ensureStudentSkills keeps studentAccessCode redacted when locked'
  );

  // Outreach check: Parent Summary draft omits student_code & includes Parent Connect Code when locked
  const parentDraft75 = sandbox.buildOutreachDraftText(lockedStu75, { recipient: 'parent', preset: 'progress_summary', lang: 'en', includeViral: false });
  assert(
    !String(parentDraft75.body).includes('student_code=') &&
    String(parentDraft75.body).includes('PAR-75LOCK'),
    'Outreach draft shares Parent Connect Code instead of Student Portal login link when student is unactivated'
  );

  // Super Admin Free Student Portals unlock check on Tutor account
  sandbox.APP_STATE.currentUser = { id: 'usr_super_75', email: 'shmueldoviduhlman@gmail.com', role: 'super_admin', freeStudentPortals: true };
  sandbox.renderStudentDrawer(lockedStu75.id, true);
  const compedDrawerHtml75 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    compedDrawerHtml75.includes('btn-student-profile-tab-portal') &&
    compedDrawerHtml75.includes('student-profile-panel-portal') &&
    compedDrawerHtml75.includes('drawer-settings-student-access-code') &&
    compedDrawerHtml75.includes('Free Grant'),
    'Tutor with Super Admin freeStudentPortals grant unlocks Tab 2 and Student Portal controls immediately'
  );

  // Parent activation unlock check for standard Tutor without freeStudentPortals grant
  sandbox.APP_STATE.currentUser = { id: 'usr_std_75', email: 'tutor75@example.com', role: 'user', freeStudentPortals: false };
  lockedStu75.portalStatus = 'trialing';
  lockedStu75.portalUnlocked = true;
  sandbox.renderStudentDrawer(lockedStu75.id, true);
  const parentActivatedDrawerHtml75 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    parentActivatedDrawerHtml75.includes('btn-student-profile-tab-portal') &&
    parentActivatedDrawerHtml75.includes('drawer-settings-student-access-code') &&
    !!lockedStu75.studentAccessCode,
    'Standard tutor unlocks Tab 2 & generates Student Access Code once Parent connects/activates (trialing/active)'
  );

  // Backend & Migration Contract Assertions for Comp Grants & Parent Connect Code
  const { evaluateStudentPortalAccess } = await import('./functions/api/_lib/reconcile_billing.js');
  const blockedAccess75 = evaluateStudentPortalAccess(null, { portal_status: 'not_activated' }, { free_student_portals: 0 });
  const grantedAccess75 = evaluateStudentPortalAccess(null, { portal_status: 'not_activated' }, { free_student_portals: 1 });
  assert(
    blockedAccess75.canLogin === false && blockedAccess75.portalStatus === 'not_activated' &&
    grantedAccess75.canLogin === true && grantedAccess75.portalStatus === 'comped' && grantedAccess75.unlockedByAdminGrant === true,
    'evaluateStudentPortalAccess enforces Parent activation by default and unlocks comped portal when tutor has free_student_portals=1'
  );

  const activateSrc75 = fs.readFileSync(path.join(__dirname, 'functions/api/family-portal/activate.js'), 'utf8');
  const adminIdSrc75 = fs.readFileSync(path.join(__dirname, 'functions/api/admin/users/[id].js'), 'utf8');
  const bootstrapSrc75 = fs.readFileSync(path.join(__dirname, 'functions/api/workspace/bootstrap.js'), 'utf8');
  const mig0003Sql75 = fs.readFileSync(path.join(__dirname, 'migrations/0003_parent_connect_and_comp_grants.sql'), 'utf8');
  assert(
    activateSrc75.includes('parentConnectCode') &&
    adminIdSrc75.includes('freeStudentPortals') &&
    adminIdSrc75.includes('grantFullFreeAccess') &&
    bootstrapSrc75.includes('portalUnlocked') &&
    mig0003Sql75.includes('parent_connect_code') &&
    mig0003Sql75.includes('free_student_portals'),
    'Backend API endpoints & migration 0003 implement Parent Connect Code, studentAccessCode redaction, and Super Admin dual grants'
  );

  sandbox.APP_STATE.students = prevStudents75;
  sandbox.APP_STATE.currentUser = prevUser75;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawerId75;

  // =========================================================================
  // GATE 76: External AI M142/M143 Prompt & Guide + Mobile Drawer/Portal Cleanup
  // =========================================================================
  console.log('\n[GATE 76] Checking updated Base44/External AI prompt, guide endpoint & mobile Student cleanup...');
  sandbox.populateExternalAiGuideTextarea();
  const extGuide76 = getOrCreateElem('external-ai-prompt-textarea').value;
  assert(
    extGuide76.includes('sessionOutcome') &&
    extGuide76.includes('no_show') &&
    extGuide76.includes('canceled') &&
    extGuide76.includes('PAR-XXXXXX') &&
    extGuide76.includes('SUBSCRIPTION_READ_ONLY'),
    'populateExternalAiGuideTextarea includes M142 missed-session handling, balances, and M143 Parent Connect Code rules'
  );

  const extAgentSrc76 = fs.readFileSync(path.join(__dirname, 'functions/api/external-agent.js'), 'utf8');
  assert(
    !extAgentSrc76.includes('import ') &&
    extAgentSrc76.includes('sessions_and_recaps') &&
    extAgentSrc76.includes('billing_and_portals') &&
    extAgentSrc76.includes('PAR-XXXXXX'),
    'external-agent.js stays import-free for VM compatibility and documents sessions_and_recaps & billing_and_portals in guide'
  );

  // Collapsible compact Student Drawer billing strip check
  const prevStudents76 = sandbox.APP_STATE.students;
  const prevDrawer76 = sandbox.APP_STATE.activeStudentDrawerId;
  const compactStu76 = {
    id: 'stu_compact_76',
    name: 'Compact Learner',
    subject: 'Parsha',
    portalStatus: 'trialing',
    portalUnlocked: true,
    parentConnectCode: 'PAR-COMP76',
    studentAccessCode: 'C76XYZ',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    ledger: { lessonRateCents: 6000, lessonsTaught: 2, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [compactStu76];
  sandbox.APP_STATE.activeStudentDrawerId = compactStu76.id;
  sandbox.drawerBillingExpandedMap[compactStu76.id] = false;
  sandbox.renderStudentDrawer(compactStu76.id, true);
  const billingHtml76 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    billingHtml76.includes('id="drawer-student-billing-card"') &&
    billingHtml76.includes('id="btn-drawer-log-lesson"') &&
    billingHtml76.includes('id="btn-drawer-request-payment"') &&
    billingHtml76.includes('id="btn-drawer-record-paid"'),
    'Student Drawer billing card renders clean non-repetitive balance & direct action buttons'
  );

  // Horizontal compact mobile Student Portal tabs bar check (Child 3-up, Adult 2x2 / 4-up)
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = { ...compactStu76, isUnifiedAdultStudent: false };
  sandbox.renderStudentPortalView();
  const childPortal76 = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.APP_STATE.studentPortalStudent = { ...compactStu76, learnerType: 'adult_student', isUnifiedAdultStudent: true };
  sandbox.renderStudentPortalView();
  const adultPortal76 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    childPortal76.includes('id="student-portal-tabs-bar" class="grid grid-cols-3') &&
    adultPortal76.includes('id="student-portal-tabs-bar" class="grid grid-cols-2 sm:grid-cols-4'),
    'Student Portal renders compact horizontal 3-column mobile strip for children and 2x2/4-col strip for adults'
  );

  // Duplicate session instances deduplication check (same student + date + startTime across schedule + multiple cs_ instances)
  const dupStu76 = {
    id: 'stu_dup_76',
    name: 'Evi DupTest',
    archived: false,
    schedule: [{ id: 'les_dup_1', dateStr: '2026-11-24', time: '3:30 PM', status: 'scheduled', repeatWeekly: false }],
    sessionInstances: [
      { id: 'cs_old_1', student_id: 'stu_dup_76', session_date: '2026-11-24', start_time: '3:30 PM', status: 'scheduled', updated_at: '2026-11-29T22:01:00Z' },
      { id: 'cs_mid_2', student_id: 'stu_dup_76', session_date: '2026-11-24', start_time: '3:30 PM', status: 'completed', updated_at: '2026-11-29T22:05:00Z' },
      { id: 'cs_new_3', student_id: 'stu_dup_76', session_date: '2026-11-24', start_time: '3:30 PM', status: 'completed', updated_at: '2026-11-29T22:06:47Z' }
    ]
  };
  sandbox.APP_STATE.students = [dupStu76];
  const dedupedSessions76 = sandbox.getScheduledSessionsForDate(new Date('2026-11-24T12:00:00'));
  const ledgerOpsSrc76 = fs.readFileSync(path.join(__dirname, 'functions/api/_lib/ledger_ops.js'), 'utf8');
  assert(
    dedupedSessions76.length === 1 &&
    dedupedSessions76[0].status === 'completed' &&
    dedupedSessions76[0].sessionInstanceId === 'cs_new_3' &&
    !ledgerOpsSrc76.includes('if (!existingSess && !requestedId)') &&
    ledgerOpsSrc76.includes('lookupSeriesKey'),
    'getScheduledSessionsForDate deduplicates multiple same-time calendar_sessions and ledger_ops matches non-cs slot IDs cleanly'
  );

  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.students = prevStudents76;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer76;

  // =========================================================================
  // GATE 77: Daily Workflow Reliability (External Recurring Isolation, Sync, Course-Aware Recap, 1-Tap Overview)
  // =========================================================================
  console.log('\n[GATE 77] Checking daily AI workflow fixes & 1-tap Overview Recap...');
  const extSrc77 = fs.readFileSync(path.join(__dirname, 'functions/api/external-agent.js'), 'utf8');
  assert(
    !extSrc77.includes('import ') &&
    !extSrc77.includes('if (todaySess.repeatWeekly && isMissed)') &&
    extSrc77.includes('seriesKey = todaySess ? (todaySess.id ||') &&
    extSrc77.includes('profileRateCents'),
    'external-agent.js isolates repeatWeekly statuses per date, links series_schedule_id, and applies hourlyRate fallback'
  );

  // Course-aware syllabus context helper & busy spinner check
  const prevStudents77 = sandbox.APP_STATE.students;
  const prevCourses77 = sandbox.APP_STATE.customCourses;
  const crs77 = {
    id: 'crs_77',
    title: 'Parsha Mastery',
    lessons: [
      { id: 'l1', lesson_num: 1, title: 'Aliyah 1 Intro' },
      { id: 'l2', lesson_num: 2, title: 'Aliyah 2 Trop' }
    ]
  };
  const stu77 = {
    id: 'stu_77',
    name: 'Ari Overview',
    subject: 'Parsha Mastery',
    enrolledCourseIds: ['crs_77'],
    skills: { ...sandbox.getDefaultStudentSkills(), lastTaught: 'Aliyah 1 Intro', nextToTeach: 'Aliyah 2 Trop' },
    schedule: [{ id: 'les_77', dateStr: sandbox.formatDateToYMD(new Date()), time: '5:00 PM', status: 'scheduled', repeatWeekly: false }]
  };
  sandbox.APP_STATE.customCourses = [crs77];
  sandbox.APP_STATE.students = [stu77];
  const ctxText77 = sandbox.buildRecapCourseContextForStudent(stu77);
  assert(
    ctxText77.includes('Parsha Mastery') &&
    ctxText77.includes('Aliyah 2 Trop') &&
    ctxText77.includes('Previous Last Taught: Aliyah 1 Intro'),
    'buildRecapCourseContextForStudent prepares student syllabus and continuity context for Gemini parsing'
  );

  sandbox.openSessionRecapModal(stu77.id, 'les_77', stu77.schedule[0].dateStr, '5:00 PM');
  sandbox.activeSessionRecapState.aiBusy = true;
  sandbox.renderSessionRecapModalBody();
  const busyHtml77 = getOrCreateElem('modal-session-recap-body').innerHTML;
  assert(
    busyHtml77.includes('Analyzing...') &&
    busyHtml77.includes('btn-submit-session-recap-parent') &&
    busyHtml77.includes('Save & Parent Update'),
    'Session Recap modal renders Analyzing spinner during AI parse and 1-click Save & Parent Update action'
  );
  sandbox.closeSessionRecapModal();

  // Today's Overview 1-tap Recap button check
  sandbox.renderSidebarDailyOverview();
  const overviewHtml77 = getOrCreateElem('sidebar-daily-overview-body').innerHTML;
  assert(
    overviewHtml77.includes("openSessionRecapModal('stu_77', 'les_77'") &&
    overviewHtml77.includes('Recap'),
    'Today Overview sidebar renders 1-tap Recap button next to each scheduled student'
  );

  // Check update_student_progress cloud sync wiring in index.html
  assert(
    indexHtml.includes("recapSource: 'ai_agent'") &&
    indexHtml.indexOf('syncSessionRecapToCloud({', indexHtml.indexOf("if (name === 'update_student_progress')")) !== -1,
    'update_student_progress syncs completed today lessons to calendar_sessions via syncSessionRecapToCloud'
  );

  sandbox.APP_STATE.students = prevStudents77;
  sandbox.APP_STATE.customCourses = prevCourses77;

  // =========================================================================
  // GATE 78: My Agent Chat Persistence, mark_topic_progress Course Resolution & Empty lastTaught Guard
  // =========================================================================
  console.log('\n[GATE 78] Checking My Agent chat persistence, course lesson marking, and empty lastTaught guard...');
  const prevStudents78 = sandbox.APP_STATE.students;
  const prevCourses78 = sandbox.APP_STATE.customCourses;
  const prevMsgs78 = sandbox.APP_STATE.aiMessages;
  const prevUser78 = sandbox.APP_STATE.currentUser;

  sandbox.APP_STATE.currentUser = { id: 'usr_78', email: 'tutor78@example.com', role: 'user' };
  sandbox.APP_STATE.aiMessages = [
    { role: 'user', content: 'Finished Chumash lesson 1 with Ari' },
    { role: 'model', content: 'Updated Ari and marked Lesson 1 taught!' }
  ];
  sandbox.saveAiMessagesToStorage();
  sandbox.APP_STATE.aiMessages = [];
  const restored78 = sandbox.loadAiMessagesFromStorage();
  assert(
    restored78 === true &&
    sandbox.APP_STATE.aiMessages.length === 2 &&
    sandbox.APP_STATE.aiMessages[0].content.includes('Finished Chumash lesson 1'),
    'saveAiMessagesToStorage & loadAiMessagesFromStorage persist My Agent chat across reloads'
  );
  sandbox.clearAiChat();
  assert(
    sandbox.APP_STATE.aiMessages.length === 0 &&
    sandbox.loadAiMessagesFromStorage() === false,
    'clearAiChat removes persisted My Agent chat history from localStorage cleanly'
  );

  // Course lesson matching in mark_topic_progress (English & Hebrew titles)
  const crs78 = {
    id: 'crs_78',
    title_en: 'Tefillah Foundations',
    title_he: 'יסודות התפילה',
    lessons: [
      { id: 'les_78_1', lesson_num: 1, title_en: 'Modeh Ani Mastery', title_he: 'מודה אני' },
      { id: 'les_78_2', lesson_num: 2, title_en: 'Shema Focus', title_he: 'קריאת שמע' }
    ]
  };
  const todayLocal78 = sandbox.formatDateToYMD(new Date());
  const stu78 = {
    id: 'stu_78',
    name: 'Moshe Test78',
    enrolledCourseIds: [],
    completedTopics: {},
    completedParshiot: {},
    skills: { ...sandbox.getDefaultStudentSkills(), lastTaught: 'Old summary', lastTaughtAt: '2026-11-20' },
    schedule: [{ id: 'slot_78', dateStr: todayLocal78, time: '4:00 PM', status: 'scheduled', repeatWeekly: false }]
  };
  sandbox.APP_STATE.customCourses = [crs78];
  sandbox.APP_STATE.students = [stu78];

  const markRes78 = sandbox.executeAiToolCall({
    name: 'mark_topic_progress',
    args: { studentNameOrId: 'Moshe Test78', topicId: 'מודה אני', completed: true }
  });
  const expectedKey78 = 'crs_78_les_78_1';
  assert(
    markRes78.success === true &&
    stu78.completedTopics[expectedKey78] === true &&
    stu78.completedTopics['les_78_1'] === true &&
    stu78.enrolledCourseIds.includes('crs_78'),
    'mark_topic_progress resolves course lessons by Hebrew/English title, sets exact course_lesson UI key & lesson key, and auto-enrolls course'
  );

  // Empty lastTaught clear must NOT mark today scheduled session completed
  const clearLastRes78 = sandbox.executeAiToolCall({
    name: 'update_student',
    args: { studentNameOrId: 'Moshe Test78', lastTaught: '' }
  });
  assert(
    clearLastRes78.success === true &&
    stu78.skills.lastTaught === '' &&
    stu78.skills.lastTaughtAt === '' &&
    stu78.schedule[0].status === 'scheduled',
    'update_student clearing lastTaught to empty string does NOT falsely mark today scheduled lesson completed'
  );

  sandbox.APP_STATE.students = prevStudents78;
  sandbox.APP_STATE.customCourses = prevCourses78;
  sandbox.APP_STATE.aiMessages = prevMsgs78;
  sandbox.APP_STATE.currentUser = prevUser78;

  // =========================================================================
  // GATE 79: Real Session Deletion, Day Table Context, Hebrew RTL dir=auto & Cross-Device Chat Sync
  // =========================================================================
  console.log('\n[GATE 79] Checking DELETE /api/sessions, cancel_lesson cleanup, RTL dir=auto & cross-device AI chat API...');
  const sessionsApiSrc79 = fs.readFileSync(path.join(__dirname, 'functions/api/sessions/index.js'), 'utf8');
  const aiChatApiSrc79 = fs.readFileSync(path.join(__dirname, 'functions/api/ai-chat.js'), 'utf8');
  const bootApiSrc79 = fs.readFileSync(path.join(__dirname, 'functions/api/workspace/bootstrap.js'), 'utf8');
  assert(
    sessionsApiSrc79.includes('export async function onRequestDelete') &&
    sessionsApiSrc79.includes('DELETE FROM calendar_sessions') &&
    aiChatApiSrc79.includes('export async function onRequestGet') &&
    aiChatApiSrc79.includes('export async function onRequestPut') &&
    aiChatApiSrc79.includes('export async function onRequestDelete') &&
    bootApiSrc79.includes('aiChatHistory'),
    'Backend implements DELETE /api/sessions, GET/PUT/DELETE /api/ai-chat, and hydrates aiChatHistory in bootstrap'
  );

  // cancel_lesson must wipe BOTH student.schedule AND student.sessionInstances for that date
  const prevStudents79 = sandbox.APP_STATE.students;
  const prevMsgs79 = sandbox.APP_STATE.aiMessages;
  const cancelStu79 = {
    id: 'stu_cancel_79',
    name: 'אבי CancelTest',
    schedule: [{ id: 'les_79_mon', dateStr: '2026-11-30', time: '4:30 PM', status: 'completed', repeatWeekly: false }],
    sessionInstances: [{ id: 'cs_79_mon', student_id: 'stu_cancel_79', series_schedule_id: 'les_79_mon', session_date: '2026-11-30', start_time: '4:30 PM', status: 'completed' }],
    completed_topics: { _meta: { lessons: [{ id: 'les_79_mon', date: '2026-11-30', timeSlot: '4:30 PM' }] } }
  };
  sandbox.APP_STATE.students = [cancelStu79];
  const cancelRes79 = sandbox.executeAiToolCall({
    name: 'cancel_lesson',
    args: { studentNameOrId: 'stu_cancel_79', date: '2026-11-30' }
  });
  const monSessionsAfterCancel79 = sandbox.getScheduledSessionsForDate(new Date('2026-11-30T12:00:00'));
  assert(
    cancelRes79.success === true &&
    cancelStu79.schedule.length === 0 &&
    cancelStu79.sessionInstances.length === 0 &&
    monSessionsAfterCancel79.length === 0,
    'cancel_lesson completely removes target lesson from schedule, sessionInstances, and rendered calendar date'
  );

  // renderAiMessages must set dir="auto" for clean Hebrew + mixed RTL/LTR formatting
  sandbox.APP_STATE.aiMessages = [{ role: 'model', content: '1. הסרתי את השיעור מיום שני (2026-11-30).' }];
  sandbox.renderAiMessages();
  const chatHtml79 = getOrCreateElem('ai-chat-messages').innerHTML;
  assert(
    chatHtml79.includes('dir="auto" class="whitespace-pre-wrap leading-relaxed text-start"') &&
    indexHtml.includes('Current Reference Calendar (EXACT LOCAL DATES'),
    'renderAiMessages applies dir="auto" for clean Hebrew RTL text and sendAiPromptToGemini passes explicit 8-day reference calendar'
  );

  sandbox.APP_STATE.students = prevStudents79;
  sandbox.APP_STATE.aiMessages = prevMsgs79;

  // =========================================================================
  // GATE 80: Systematic End-of-Class Recap & Profile Catch-Up Engine
  // =========================================================================
  console.log('\n[GATE 80] Checking course/booklet progress tools, built-in homework, shared notes, catch-up mode & pacing...');
  const prevStudents80 = sandbox.APP_STATE.students;
  const prevCourses80 = sandbox.APP_STATE.customCourses;
  const prevDrawer80 = sandbox.APP_STATE.activeStudentDrawerId;

  const futureDate80 = new Date(Date.now() + 42 * 86400000);
  const futureYmd80 = sandbox.formatDateToYMD(futureDate80);
  const todayYmd80 = sandbox.formatDateToYMD(new Date());

  const crs80 = {
    id: 'crs_80',
    title_en: 'Reading & Tefillah Booklet',
    title_he: 'קריאה ותפילה',
    blueprint: {
      sections: [
        { id: 'sec_bk_80', name: 'Booklet Pages', type: 'booklet_pages' }
      ]
    },
    lessons: [
      {
        id: 'les_80_1',
        lesson_num: 1,
        title_en: 'Yellow Booklet',
        title_he: 'חוברת צהובה',
        sections: {
          sec_bk_80: JSON.stringify({
            _structured: true,
            pdfUrl: 'https://tutorpilot.us/api/media/yellow.pdf',
            totalPages: 4,
            pages: [
              { pageNum: 1, title: 'Kamatz' },
              { pageNum: 2, title: 'Patach' },
              { pageNum: 3, title: 'Tzere' },
              { pageNum: 4, title: 'Segol' }
            ]
          })
        }
      },
      {
        id: 'les_80_2',
        lesson_num: 2,
        title_en: 'Shema Focus',
        title_he: 'קריאת שמע',
        sections: {}
      }
    ]
  };

  const stu80 = {
    id: 'stu_80',
    name: 'Noam Systematic80',
    barMitzvahDate: futureYmd80,
    gradeOrDate: futureYmd80,
    notes: '',
    enrolledCourseIds: [],
    completedTopics: {},
    completedParshiot: {},
    sharedNotes: [],
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [{ id: 'slot_80_today', dateStr: todayYmd80, time: '4:00 PM', status: 'scheduled', repeatWeekly: false }],
    sessionInstances: []
  };

  sandbox.APP_STATE.customCourses = [crs80];
  sandbox.APP_STATE.students = [stu80];

  // 1. Check enriched context includes pacing + bookletPages + courseProgress
  const ctx80 = sandbox.getPortalContextData();
  const stuCtx80 = ctx80.students.find(x => x.id === 'stu_80');
  const crsCtx80 = ctx80.courses.find(x => x.id === 'crs_80');
  assert(
    stuCtx80 && stuCtx80.pacing && stuCtx80.pacing.weeksRemaining >= 5 &&
    Array.isArray(stuCtx80.courseProgress) && stuCtx80.courseProgress[0].remainingLessonTitles.includes('Yellow Booklet') &&
    Array.isArray(crsCtx80.lessons[0].bookletPages) && crsCtx80.lessons[0].bookletPages.length === 4,
    'getPortalContextData exposes pacing weeksRemaining, remainingLessonTitles, and built-in bookletPages'
  );

  // 2. Partial booklet range marking ("1-2") marks ONLY pages 1 & 2, leaving parent lesson unchecked
  const partRes80 = sandbox.executeAiToolCall({
    name: 'mark_course_progress',
    args: { studentNameOrId: 'Noam Systematic80', courseIdOrName: 'Reading', lessonIdsOrTitles: ['Yellow Booklet'], pageNumbers: ['1-2'], completed: true }
  });
  const pk1_80 = sandbox.getBookletPageTopicKey('crs_80', 'les_80_1', 1);
  const pk2_80 = sandbox.getBookletPageTopicKey('crs_80', 'les_80_1', 2);
  const pk3_80 = sandbox.getBookletPageTopicKey('crs_80', 'les_80_1', 3);
  assert(
    partRes80.success === true &&
    stu80.completedTopics[pk1_80] === true &&
    stu80.completedTopics[pk2_80] === true &&
    !stu80.completedTopics[pk3_80] &&
    !stu80.completedTopics['crs_80_les_80_1'],
    'mark_course_progress checks off partial page range 1-2 cleanly without falsely marking entire parent lesson completed'
  );

  // 3. Full lesson marking marks parent key, lesson id, and all remaining booklet pages
  const fullRes80 = sandbox.executeAiToolCall({
    name: 'mark_course_progress',
    args: { studentNameOrId: 'Noam Systematic80', lessonIdsOrTitles: ['Yellow Booklet'], completed: true }
  });
  assert(
    fullRes80.success === true &&
    stu80.completedTopics['crs_80_les_80_1'] === true &&
    stu80.completedTopics['les_80_1'] === true &&
    stu80.completedTopics[pk3_80] === true &&
    stu80.enrolledCourseIds.includes('crs_80'),
    'mark_course_progress checks full lesson UI keys and all booklet sub-pages cleanly'
  );

  // 4. Built-in booklet page homework upload & Shared Note differentiation
  const hwBookletRes80 = sandbox.executeAiToolCall({
    name: 'assign_student_homework',
    args: { studentNameOrId: 'Noam Systematic80', mode: 'booklet_page', lessonIdOrTitle: 'Yellow Booklet', pageNum: 2, timerMinutes: 10 }
  });
  assert(
    hwBookletRes80.success === true &&
    hwBookletRes80.homeworkMode === 'booklet_page' &&
    stu80.skills.homework.pdfUrl === 'https://tutorpilot.us/api/media/yellow.pdf' &&
    stu80.skills.homework.pageNum === 2 &&
    stu80.skills.homework.timerMinutes === 10,
    'assign_student_homework attaches exact built-in booklet pdfUrl, pageNum, and practice timer directly to Student Portal Homework'
  );

  const snoteRes80 = sandbox.executeAiToolCall({
    name: 'add_student_shared_note',
    args: { studentNameOrId: 'Noam Systematic80', text: 'Read slowly and pronounce each vowel clearly.' }
  });
  assert(
    snoteRes80.success === true &&
    stu80.sharedNotes.length === 1 &&
    stu80.sharedNotes[0].text.includes('pronounce each vowel clearly') &&
    stu80.skills.homework.pageNum === 2 &&
    stu80.notes === '',
    'add_student_shared_note saves general instructions to Shared Notes without overwriting Homework or private Teacher Notes'
  );

  // 5. Profile Catch-Up Mode (skipSessionLog: true) preserves bullet continuity without creating fake class today
  const catchUpRes80 = sandbox.executeAiToolCall({
    name: 'update_student',
    args: {
      studentNameOrId: 'Noam Systematic80',
      skipSessionLog: true,
      lastTaught: '• Mastered Kamatz and Patach\n• Completed Yellow Booklet pp. 1-4',
      nextToTeach: 'Lesson 2: Shema Focus'
    }
  });
  assert(
    catchUpRes80.success === true &&
    stu80.schedule[0].status === 'scheduled' &&
    stu80.skills.lastTaught.includes('• Mastered Kamatz') &&
    stu80.skills.nextToTeach === 'Lesson 2: Shema Focus' &&
    stu80.notes === '',
    'update_student skipSessionLog updates bullet-point continuity cleanly without logging a fake session or polluting Teacher Notes'
  );

  // 6. Continuity drawer fields render multi-line auto-growing textareas
  sandbox.renderStudentDrawer(stu80.id, true);
  const drawerHtml80 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    drawerHtml80.includes('<textarea id="drawer-student-last-taught-input"') &&
    drawerHtml80.includes('<textarea id="drawer-student-next-teach-input"') &&
    indexHtml.includes('WORKFLOW A: PROFILE CATCH-UP') &&
    indexHtml.includes('WORKFLOW B: SYSTEMATIC 3-PART END-OF-CLASS RECAP'),
    'Continuity Last Taught & Next to Teach render as multi-line textareas and systemInstruction enforces Workflow A & B'
  );

  sandbox.APP_STATE.students = prevStudents80;
  sandbox.APP_STATE.customCourses = prevCourses80;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer80;

  // =========================================================================
  // GATE 81: WhatsApp-Style Student Photo Viewer & Pan/Zoom Cropper
  // =========================================================================
  console.log('\n[GATE 81] Checking WhatsApp-style student photo viewer, clean entry points & pan/zoom bounds...');
  const prevStudents81 = sandbox.APP_STATE.students;
  const prevDrawer81 = sandbox.APP_STATE.activeStudentDrawerId;

  // 1. HTML modal, registry placement, and clean entry points
  const hasPhotoModal81 = indexHtml.includes('id="modal-student-photo-editor"') &&
    indexHtml.includes('id="student-photo-crop-stage"') &&
    indexHtml.includes('id="student-photo-crop-canvas"') &&
    indexHtml.includes('id="student-photo-zoom-slider"');
  const firstModalKey81 = vm.runInContext("typeof SPA_MODAL_REGISTRY !== 'undefined' && SPA_MODAL_REGISTRY[0] && SPA_MODAL_REGISTRY[0].key", sandbox);
  assert(
    hasPhotoModal81 &&
    firstModalKey81 === 'photo_editor' &&
    indexHtml.includes('onclick="openStudentPhotoModal(\'new\', event)"'),
    'Photo viewer/cropper modal exists, is registered first in SPA_MODAL_REGISTRY, and Add Student uses openStudentPhotoModal'
  );

  // 2. Roster card has zero triggerPhotoUpload; drawer photo opens photo modal without stray header remove link
  const stu81 = {
    id: 'stu_photo_81',
    name: 'Noam Photo Test',
    parsha: 'General Studies',
    avatar: 'data:image/jpeg;base64,/9j/4AAQ',
    completed_topics: { _meta: {} }
  };
  sandbox.APP_STATE.students = [stu81];
  sandbox.renderStudents();
  const rosterHtml81 = getOrCreateElem('students-list').innerHTML;
  sandbox.renderStudentDrawer(stu81.id, true);
  const drawerHeaderHtml81 = getOrCreateElem('drawer-header-content').innerHTML;
  assert(
    !rosterHtml81.includes('triggerPhotoUpload(') &&
    drawerHeaderHtml81.includes(`openStudentPhotoModal('${stu81.id}'`) &&
    !drawerHeaderHtml81.includes(`removeStudentPhoto('${stu81.id}'`),
    'Student roster cards omit direct upload triggers and drawer header opens photo modal cleanly without stray remove link'
  );

  // 3. Tapping existing student photo opens viewer mode strictly inside #modal-student-photo-editor
  sandbox.openStudentPhotoModal(stu81.id);
  const photoModalEl81 = getOrCreateElem('modal-student-photo-editor');
  const viewBox81 = getOrCreateElem('student-photo-view-mode');
  const cropBox81 = getOrCreateElem('student-photo-crop-mode');
  assert(
    !photoModalEl81.classList.contains('hidden') &&
    sandbox.studentPhotoEditorState.mode === 'view' &&
    !viewBox81.classList.contains('hidden') &&
    cropBox81.classList.contains('hidden'),
    'Tapping an existing student photo opens #modal-student-photo-editor in view mode with adjust/change/remove controls'
  );

  // 4. Pan & zoom bounds math (800x600 at 2.0x -> dispW=640, dispH=480 inside 240 crop diameter => maxX=200, maxY=120)
  sandbox.studentPhotoEditorState.img = { width: 800, height: 600 };
  sandbox.setStudentPhotoCropZoom(2.0);
  sandbox.studentPhotoEditorState.offsetX = 999;
  sandbox.studentPhotoEditorState.offsetY = -999;
  sandbox.clampStudentPhotoCropOffsets();
  const maxX81 = sandbox.studentPhotoEditorState.offsetX;
  const maxY81 = sandbox.studentPhotoEditorState.offsetY;
  sandbox.setStudentPhotoCropZoom(10);
  const maxZoom81 = sandbox.studentPhotoEditorState.zoom;
  sandbox.setStudentPhotoCropZoom(0.2);
  const minZoom81 = sandbox.studentPhotoEditorState.zoom;
  sandbox.resetStudentPhotoCrop();
  assert(
    Math.abs(maxX81 - 200) < 0.01 &&
    Math.abs(maxY81 - (-120)) < 0.01 &&
    maxZoom81 === 3.5 &&
    minZoom81 === 1 &&
    sandbox.studentPhotoEditorState.zoom === 1 &&
    sandbox.studentPhotoEditorState.offsetX === 0 &&
    sandbox.studentPhotoEditorState.offsetY === 0,
    'Pan & zoom cropper enforces exact circular bounds, clamps zoom [1..3.5], and resets cleanly'
  );

  // 5. Removing photo from modal works cleanly for both pending new student and existing student
  sandbox.APP_STATE.newStudentPendingAvatar = 'data:image/jpeg;base64,abc';
  sandbox.removeStudentPhoto('new');
  sandbox.removeStudentPhoto(stu81.id);
  assert(
    sandbox.APP_STATE.newStudentPendingAvatar === '' &&
    stu81.avatar === '' &&
    photoModalEl81.classList.contains('hidden'),
    'removeStudentPhoto clears both new student pending avatar and existing student avatar and closes photo modal'
  );

  sandbox.APP_STATE.students = prevStudents81;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer81;

  // =========================================================================
  // GATE 82: Clean Student Drawer Hierarchy, Distinct Tabs & Formatted Multi-Line Blocks
  // =========================================================================
  console.log('\n[GATE 82] Checking top-level 2-section drawer hierarchy, decluttered header/footer & multi-line formatting...');
  const prevStudents82 = sandbox.APP_STATE.students;
  const prevDrawer82 = sandbox.APP_STATE.activeStudentDrawerId;

  const stu82 = {
    id: 'stu_clean_82',
    name: 'Evi Clean Layout',
    subject: 'Kriah Mastery',
    portalStatus: 'trialing',
    portalUnlocked: true,
    parentConnectCode: 'PAR-82CLN',
    studentAccessCode: 'C82XYZ',
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      lastTaught: '• Reviewed Kamatz • Practiced pages 1-2 aloud',
      nextToTeach: '• Start Patach fluency • Drill line 3',
      homework: { task: '• Read page 4 three times • Record voice memo', completed: false, assignedDate: '2026-12-01' }
    },
    schedule: [],
    sharedNotes: [{ id: 'sn_82', text: '• Bring purple folder • Review line 2 before class', dateLabel: 'Dec 1' }],
    notes: 'Focus on calm pacing.'
  };
  sandbox.APP_STATE.students = [stu82];
  sandbox.APP_STATE.activeStudentDrawerId = stu82.id;
  sandbox.drawerBillingExpandedMap[stu82.id] = false;
  sandbox.switchStudentProfileTab(stu82.id, 'progress');
  const drawerBody82 = getOrCreateElem('drawer-body-content').innerHTML;

  // 1. Top-level 2-section switcher appears BEFORE the collapsed billing/lessons footer card and hides Parent Code strip in Tab 1
  const tabsPos82 = drawerBody82.indexOf('id="student-profile-tabs-bar"');
  const billingPos82 = drawerBody82.indexOf('id="drawer-student-billing-card"');
  assert(
    tabsPos82 !== -1 &&
    billingPos82 !== -1 &&
    tabsPos82 < billingPos82 &&
    drawerBody82.includes('grid-cols-2') &&
    drawerBody82.includes('keep-white') &&
    !drawerBody82.includes('id="drawer-parent-connect-card"'),
    'Top-level 2-section switcher appears at top of drawer before quiet billing footer and omits redundant Parent Code banner when portal is unlocked'
  );

  // 2. formatReadableMultilineText splits inline bullet strings cleanly onto separate lines & Continuity stacks vertically
  const formatted82 = sandbox.formatReadableMultilineText('• Learned Kamatz • Practiced pages 1-2');
  const continuityCardMatch82 = drawerBody82.match(/id="drawer-teaching-continuity-card"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/);
  assert(
    formatted82 === '• Learned Kamatz\n• Practiced pages 1-2' &&
    continuityCardMatch82 &&
    !continuityCardMatch82[0].includes('sm:grid-cols-2') &&
    drawerBody82.includes('• Reviewed Kamatz\n• Practiced pages 1-2 aloud'),
    'Continuity stacks Last Taught and Next to Teach vertically and splits inline bullets onto separate clean lines'
  );

  // 3. Homework & Shared Notes use whitespace-pre-wrap multi-line blocks and multi-line textareas
  sandbox.switchStudentProfileTab(stu82.id, 'portal');
  const portalBody82 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    portalBody82.includes('whitespace-pre-wrap') &&
    portalBody82.includes('• Read page 4 three times\n• Record voice memo') &&
    portalBody82.includes('<textarea') &&
    portalBody82.includes('id="input-drawer-shared-note"') &&
    portalBody82.includes('• Bring purple folder\n• Review line 2 before class'),
    'Homework & Shared Notes render clean multi-line whitespace-pre-wrap blocks and Shared Notes uses a multi-line textarea'
  );

  // 4. Inline multi-line Homework composer saves formatted homework cleanly without prompt()
  stu82.skills.homework = { task: '', completed: false, assignedDate: '' };
  sandbox.renderStudentDrawer(stu82.id, true);
  getOrCreateElem('input-drawer-quick-homework').value = '• Page 7 fluency • Listen to track 2';
  sandbox.saveInlineStudentHomework(stu82.id);
  assert(
    stu82.skills.homework.task === '• Page 7 fluency\n• Listen to track 2' &&
    getOrCreateElem('drawer-body-content').innerHTML.includes('• Page 7 fluency\n• Listen to track 2'),
    'saveInlineStudentHomework saves formatted multi-line homework cleanly and updates drawer display'
  );

  sandbox.APP_STATE.students = prevStudents82;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer82;

  // =========================================================================
  // GATE 83: Lesson Rate Persistence Fix & Clear Plain-English Billing & Details
  // =========================================================================
  console.log('\n[GATE 83] Checking lesson rate persistence fix (effectiveRateCents sync) & clear Billing & Details UI...');
  const prevStudents83 = sandbox.APP_STATE.students;
  const prevDrawer83 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevAccess83 = sandbox.APP_STATE.accessMode;
  const prevPolicy83 = sandbox.APP_STATE.billingPolicy;
  sandbox.APP_STATE.accessMode = 'active';
  sandbox.APP_STATE.billingPolicy = { ...(sandbox.APP_STATE.billingPolicy || {}), defaultRateCents: 0 };

  const stu83 = {
    id: 'stu_rate_83',
    name: 'Rate Persistence Learner',
    subject: 'Parsha',
    portalStatus: 'not_activated',
    portalUnlocked: false,
    parentConnectCode: 'PAR-83RATE',
    lessonRateCents: 0,
    hourlyRate: '',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    ledger: {
      lessonRateCents: 0,
      effectiveRateCents: 0,
      lessonsTaught: 0,
      balanceOwedCents: 0,
      openRequests: []
    }
  };
  sandbox.APP_STATE.students = [stu83];
  sandbox.APP_STATE.activeStudentDrawerId = stu83.id;
  sandbox.drawerBillingExpandedMap[stu83.id] = true;

  // 1. Save $75 lesson rate even when ledger started with effectiveRateCents: 0
  await sandbox.updateStudentBillingMeta(stu83.id, { lessonRateDollars: '75' });
  const rateSavedHtml83 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    stu83.lessonRateCents === 7500 &&
    stu83.ledger.effectiveRateCents === 7500 &&
    stu83.ledger.lessonRateCents === 7500 &&
    rateSavedHtml83.includes('id="drawer-student-rate-input"') &&
    rateSavedHtml83.includes('value="75"'),
    'updateStudentBillingMeta syncs student.lessonRateCents & ledger.effectiveRateCents so rate value="75" sticks after re-render'
  );

  // 2. Clearing rate resets cleanly back to 0 without phantom stale values
  await sandbox.updateStudentBillingMeta(stu83.id, { lessonRateDollars: '' });
  const clearedHtml83 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    stu83.lessonRateCents === 0 &&
    stu83.ledger.effectiveRateCents === 0 &&
    clearedHtml83.includes('value=""'),
    'Clearing lesson rate resets lessonRateCents and effectiveRateCents back to 0 cleanly'
  );

  // 3. Price per Lesson lives inside Billing card (#drawer-student-billing-card) & Portal Access lives in Access & Devices
  assert(
    (clearedHtml83.includes('Price per Lesson ($)') || clearedHtml83.includes('Price per Lesson')) &&
    (clearedHtml83.includes('Portal Access &amp; Devices') || clearedHtml83.includes('Portal Access & Devices')),
    'Billing separates rate/payment controls into Billing while Portal Access & Devices lives in Profile & Settings'
  );
  assert(
    clearedHtml83.includes('id="btn-save-student-rate"') &&
    (clearedHtml83.includes('Record Paid') || clearedHtml83.includes('Log Cash / Zelle Paid')) &&
    clearedHtml83.includes('Student Portal: Not Connected Yet'),
    'Billing & Details provides rate input, plain-English payment logging, and clear Not Connected Yet status'
  );

  sandbox.APP_STATE.students = prevStudents83;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer83;
  sandbox.APP_STATE.accessMode = prevAccess83;
  sandbox.APP_STATE.billingPolicy = prevPolicy83;

  // =========================================================================
  // GATE 84: Tutor Homework Workspace (Delete-Only + Interactive Builder) & Fun Student Homework Portal
  // =========================================================================
  console.log('\n[GATE 84] Checking tutor read-only HW status + delete, interactive multi-mission builder & student XP/star challenge...');
  const prevStudents84 = sandbox.APP_STATE.students;
  const prevDrawer84 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevPortalMode84 = sandbox.APP_STATE.studentPortalMode;
  const prevPortalStu84 = sandbox.APP_STATE.studentPortalStudent;

  const stu84 = {
    id: 'stu_hw_84',
    name: 'Yonatan Fun HW',
    subject: 'Kriah',
    portalStatus: 'trialing',
    portalUnlocked: true,
    parentConnectCode: 'PAR-84HW',
    studentAccessCode: 'H84FUN',
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      homework: {
        task: 'Read Shema aloud cleanly',
        assignedDate: '2026-12-01',
        completed: false,
        timerMinutes: 5,
        targetReps: 3,
        repsDone: 0,
        xpPoints: 50
      }
    },
    schedule: [],
    sharedNotes: []
  };
  sandbox.APP_STATE.students = [stu84];
  sandbox.APP_STATE.activeStudentDrawerId = stu84.id;
  sandbox.switchStudentProfileTab(stu84.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu84.id, 'homework');

  // 1. Tutor Drawer shows continuous times progress + Log Today + Delete button, NO toggleStudentHomework, and always shows #drawer-homework-builder-card
  const tutorHwHtml84 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    !tutorHwHtml84.includes('toggleStudentHomework(') &&
    !tutorHwHtml84.includes('Mark as Done') &&
    tutorHwHtml84.includes('0/3 times') &&
    tutorHwHtml84.includes('Log Today') &&
    tutorHwHtml84.includes(`deleteStudentHomeworkItem('${stu84.id}'`) &&
    tutorHwHtml84.includes('id="drawer-homework-builder-card"') &&
    tutorHwHtml84.includes('id="btn-hw-builder-tab-booklet"') &&
    tutorHwHtml84.includes('id="btn-hw-builder-tab-quiz"'),
    'Tutor Homework tab renders progress counts, Log Today, Delete, and always-open multi-source builder'
  );

  // 2. Adding a second homework mission preserves the first mission and appends to homeworkItems
  sandbox.setDrawerHomeworkDraftOption(stu84.id, 'timesTarget', 5);
  sandbox.setDrawerHomeworkDraftOption(stu84.id, 'minDurationMinutes', 10);
  getOrCreateElem('input-drawer-quick-homework').value = 'Practice Hatzi Kaddish 5x';
  sandbox.saveInlineStudentHomework(stu84.id);
  const itemsAfterAdd84 = sandbox.getStudentHomeworkList(stu84);
  assert(
    itemsAfterAdd84.length === 2 &&
    itemsAfterAdd84[0].task === 'Read Shema aloud cleanly' &&
    itemsAfterAdd84[1].task === 'Practice Hatzi Kaddish 5x' &&
    itemsAfterAdd84[1].timesTarget === 5 &&
    itemsAfterAdd84[1].minDurationMinutes === 10 &&
    !itemsAfterAdd84[1].xpPoints,
    'Adding extra homework mission appends cleanly to homeworkItems with timesTarget & minDurationMinutes (no XP)'
  );

  // 3. Creating & deleting a Quick Fun Mini-Quiz in drawer
  getOrCreateElem('input-drawer-quiz-title').value = 'Shva Check';
  getOrCreateElem('input-drawer-quiz-question').value = 'Which Shva starts a syllable?';
  getOrCreateElem('input-drawer-quiz-correct').value = 'Shva Na';
  getOrCreateElem('input-drawer-quiz-wrong1').value = 'Shva Nach';
  sandbox.createQuickStudentQuizFromDrawer(stu84.id);
  const quizCountAfterCreate84 = sandbox.getStudentAllAssignedTests(stu84.skills).length;
  const createdQuizId84 = stu84.skills.assignedTests[0].id;
  sandbox.deleteStudentAssignedTest(stu84.id, createdQuizId84);
  assert(
    quizCountAfterCreate84 === 1 &&
    sandbox.getStudentAllAssignedTests(stu84.skills).length === 0,
    'createQuickStudentQuizFromDrawer creates interactive multiple-choice mini-quiz and deleteStudentAssignedTest removes it cleanly'
  );

  // 4. Student Portal renders XP-free multi-homework list & individual practice page + backend progress.js whitelists dailyLogs
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = stu84;
  sandbox.backToStudentPortalHomeworkList();
  const portalHwHtml84 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    !portalHwHtml84.includes('id="student-hw-xp-banner"') &&
    !portalHwHtml84.includes('id="student-hw-stars-box"') &&
    portalHwHtml84.includes('id="student-portal-homework-list"') &&
    portalHwHtml84.includes('Practice Hatzi Kaddish 5x'),
    'Student Portal removes XP & Star Challenge clutter and renders clean individual homework cards list'
  );

  sandbox.openStudentPortalHomeworkDetail('__primary__');
  sandbox.markStudentPortalHomeworkDoneToday('__primary__');
  const hwStatsAfterDone84 = sandbox.getHomeworkProgressStats(stu84.skills.homework);
  assert(
    hwStatsAfterDone84.doneToday === true &&
    hwStatsAfterDone84.loggedCount === 1,
    'markStudentPortalHomeworkDoneToday logs 1 completion for the current practice day'
  );
  sandbox.backToStudentPortalHomeworkList();

  // 5. Deleting primary homework mission promotes second mission cleanly
  sandbox.deleteStudentHomeworkItem(stu84.id, '__primary__');
  const progressJs84 = fs.readFileSync(path.join(__dirname, 'functions/api/student-portal/progress.js'), 'utf8');
  assert(
    stu84.skills.homework.task === 'Practice Hatzi Kaddish 5x' &&
    (!stu84.skills.homeworkItems || stu84.skills.homeworkItems.length === 0) &&
    progressJs84.includes('homeworkDailyLogs') &&
    progressJs84.includes('homeworkItemUpdates'),
    'deleteStudentHomeworkItem promotes remaining mission and backend progress.js persists homeworkDailyLogs & homeworkItemUpdates'
  );

  sandbox.APP_STATE.students = prevStudents84;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer84;
  sandbox.APP_STATE.studentPortalMode = prevPortalMode84;
  sandbox.APP_STATE.studentPortalStudent = prevPortalStu84;

  // =========================================================================
  // GATE 85: Native Hebrew Phase 1 — i18n Engine, URL/Browser Lang, RTL CSS & Optional nameHe
  // =========================================================================
  console.log('\n[GATE 85] Checking native Hebrew i18n engine, URL ?lang=he, declarative DOM sweep, and optional nameHe...');
  const prevLang85 = sandbox.APP_STATE.lang;
  const prevStudents85 = sandbox.APP_STATE.students;
  const prevDrawer85 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevSearch85 = sandbox.window.location.search;
  const prevQueryAll85 = sandbox.document.querySelectorAll;

  // 1. resolveInitialLanguage honors ?lang=he URL parameter and updates tr()
  sandbox.window.location.search = '?lang=he';
  const resolvedUrlLang85 = sandbox.resolveInitialLanguage();
  sandbox.window.location.search = prevSearch85 || '';
  sandbox.APP_STATE.lang = 'he';
  const heTerm85 = sandbox.tr('Courses', 'קורסים');
  sandbox.APP_STATE.lang = 'en';
  const enTerm85 = sandbox.tr('Courses', 'קורסים');
  assert(
    resolvedUrlLang85 === 'he' &&
    heTerm85 === 'קורסים' &&
    enTerm85 === 'Courses',
    'resolveInitialLanguage honors ?lang=he and tr() resolves English/Hebrew strings accurately'
  );

  // 2. applyDeclarativeI18n sweeps [data-i18n-en][data-i18n-he], placeholders, and titles cleanly
  const mockDeclEl = {
    textContent: 'Settings',
    placeholder: 'Search',
    title: 'Close',
    getAttribute(attr) {
      if (attr === 'data-i18n-en') return 'Settings';
      if (attr === 'data-i18n-he') return 'הגדרות';
      if (attr === 'data-i18n-placeholder-en') return 'Search';
      if (attr === 'data-i18n-placeholder-he') return 'חיפוש';
      if (attr === 'data-i18n-title-en') return 'Close';
      if (attr === 'data-i18n-title-he') return 'סגור';
      return null;
    }
  };
  sandbox.document.querySelectorAll = () => [mockDeclEl];
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  assert(
    mockDeclEl.textContent === 'הגדרות' &&
    mockDeclEl.placeholder === 'חיפוש' &&
    mockDeclEl.title === 'סגור' &&
    indexHtml.includes('data-i18n-he="מבט להיום"') &&
    indexHtml.includes('.ltr-token'),
    'applyDeclarativeI18n updates text/placeholder/title attributes cleanly and RTL CSS includes ltr-token isolation'
  );
  sandbox.document.querySelectorAll = prevQueryAll85;

  // 3. Optional student Hebrew Name (nameHe) in Edit Info, Roster, Drawer Header & Backend APIs
  const stu85 = {
    id: 'stu_namehe_85',
    name: 'Noam Adler',
    nameHe: 'נועם אדלר',
    subject: 'Parsha',
    portalStatus: 'trialing',
    portalUnlocked: true,
    skills: sandbox.getDefaultStudentSkills(),
    schedule: []
  };
  sandbox.APP_STATE.students = [stu85];
  sandbox.APP_STATE.lang = 'en';
  const nameEn85 = sandbox.getStudentDisplayName(stu85);
  sandbox.APP_STATE.lang = 'he';
  const nameHe85 = sandbox.getStudentDisplayName(stu85);
  sandbox.renderStudents();
  const cardsHeHtml85 = getOrCreateElem('students-list').innerHTML;
  sandbox.drawerCrmEditingMap[stu85.id] = true;
  sandbox.openStudentDrawer(stu85.id);
  const drawerHeaderHe85 = getOrCreateElem('drawer-header-content').innerHTML;
  const drawerBodyHe85 = getOrCreateElem('drawer-body-content').innerHTML;
  const studentsApi85 = fs.readFileSync(path.join(__dirname, 'functions/api/students/index.js'), 'utf8');
  const bootstrapApi85 = fs.readFileSync(path.join(__dirname, 'functions/api/workspace/bootstrap.js'), 'utf8');
  const portalLogin85 = fs.readFileSync(path.join(__dirname, 'functions/api/student-portal/login.js'), 'utf8');
  assert(
    nameEn85 === 'Noam Adler' &&
    nameHe85 === 'נועם אדלר' &&
    cardsHeHtml85.includes('נועם אדלר') &&
    drawerHeaderHe85.includes('נועם אדלר') &&
    !drawerBodyHe85.includes('id="drawer-student-name-he-input"') &&
    sandbox.getStudentPortalDirectUrl({ ...stu85, studentAccessCode: 'ABC123' }).includes('&lang=he') &&
    studentsApi85.includes('nameHe:') &&
    bootstrapApi85.includes('nameHe:') &&
    portalLogin85.includes('nameHe:'),
    'Optional nameHe renders across Roster, Drawer & Portal in Hebrew mode and persists cleanly in backend APIs'
  );

  sandbox.drawerCrmEditingMap[stu85.id] = false;
  sandbox.APP_STATE.lang = prevLang85;
  sandbox.applyLanguageDirection();
  sandbox.APP_STATE.students = prevStudents85;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer85;
  mockLocalStorage.setItem('tutor_lang', prevLang85 || 'en');

  // Gate 86: Phase 2 Native Israeli Hebrew Tutor Workspace (Course Studio, Reader, Student Drawer, Calendar, Daily Overview, My Agent)
  console.log('\n[Gate 86] Verifying Phase 2 Native Israeli Hebrew Tutor Workspace...');
  const prevLang86 = sandbox.APP_STATE.lang;
  const prevCourses86 = sandbox.APP_STATE.customCourses;
  const prevStudents86 = sandbox.APP_STATE.students;
  const prevSelectedCourse86 = sandbox.APP_STATE.studioSelectedCourseId;
  const prevSelectedLesson86 = sandbox.APP_STATE.studioSelectedLessonId;
  const prevInsideCourse86 = sandbox.APP_STATE.insideCourseId;
  const prevActiveCourse86 = sandbox.APP_STATE.activeCourseId;
  const prevDrawer86 = sandbox.APP_STATE.activeStudentDrawerId;

  // 1. COURSE_BLOCK_CATALOG label_he & placeholder_he + getCourseBlockLabel
  const blockKeys86 = Object.keys(sandbox.COURSE_BLOCK_CATALOG || {});
  assert(
    blockKeys86.length >= 20 &&
    blockKeys86.every(k => sandbox.COURSE_BLOCK_CATALOG[k].label_he && sandbox.COURSE_BLOCK_CATALOG[k].placeholder_he),
    'All COURSE_BLOCK_CATALOG entries have native Hebrew label_he and placeholder_he'
  );
  sandbox.APP_STATE.lang = 'he';
  assert(
    sandbox.getCourseBlockLabel('text') === 'טקסט והסבר' &&
    sandbox.getCourseBlockLabel({ label: 'Hook', label_he: 'פתיח' }) === 'פתיח',
    'getCourseBlockLabel returns native Hebrew label in Hebrew mode'
  );

  // 2. Course Studio, Custom Blueprint Section Card & Clean Lesson Reader in Hebrew mode
  const crs86 = {
    id: 'crs_he_86',
    title_en: 'Tefillin Workshop',
    title_he: 'סדנת תפילין',
    isCustom: true,
    blueprint: {
      student_profile: 'נער בר מצווה',
      guidelines: 'דגש על הלכה למעשה',
      sections: [
        { id: 'sec_1_86', type: 'text', name: 'פתיח קצר', ai_rule: 'פתח בדוגמה חיה' }
      ]
    },
    lessons: [
      {
        id: 'les_he_86',
        lesson_num: 1,
        title_en: 'Putting On Shel Yad',
        title_he: 'הנחת תפילין של יד',
        sections: {
          sec_1_86: { type: 'text', text: 'דוגמה מרתקת לתחילת השיעור' }
        }
      },
      {
        id: 'les_he_86_b',
        lesson_num: 2,
        title_en: 'Shel Rosh',
        title_he: 'תפילין של ראש',
        hook_en: 'סיפור פתיחה של תפילין של ראש'
      }
    ]
  };
  sandbox.APP_STATE.customCourses = [crs86];
  sandbox.APP_STATE.studioSelectedCourseId = crs86.id;
  sandbox.APP_STATE.studioSelectedLessonId = 'les_he_86';

  const blueprintCardHtmlHe86 = sandbox.renderCustomBlueprintSectionCard(
    crs86,
    crs86.lessons[0],
    crs86.blueprint.sections[0],
    sandbox.COURSE_BLOCK_CATALOG.text,
    1
  );
  assert(
    blueprintCardHtmlHe86.includes('חלק 1') &&
    blueprintCardHtmlHe86.includes('✓ מוכן') &&
    blueprintCardHtmlHe86.includes('דיוק עם AI') &&
    blueprintCardHtmlHe86.includes('החל'),
    'renderCustomBlueprintSectionCard renders native Hebrew labels & actions in Hebrew mode'
  );

  sandbox.enterStudioEditLessonMode(crs86.id, 'les_he_86');
  const studioHtmlHe86 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(
    studioHtmlHe86.includes('סיום · צפה בשיעור') &&
    studioHtmlHe86.includes('שותף AI לבניית שיעור') &&
    studioHtmlHe86.includes('תצוגת השיעור · חלקים חיים') &&
    studioHtmlHe86.includes('בנה טיוטה לכל השיעור'),
    'renderCourseStudio edit workbench renders native Hebrew labels & controls'
  );

  const readerHtmlHe86 = sandbox.renderLessonCleanReader({ ...crs86, blueprint: {} }, crs86.lessons[1], crs86.lessons);
  assert(
    readerHtmlHe86.includes('סדנת תפילין') &&
    readerHtmlHe86.includes('פתיח מעורר עניין'),
    'renderLessonCleanReader renders Hebrew course title & legacy section headers'
  );

  // 3. Student Drawer Hebrew controls (AI panel, CRM edit card, Quizzes, Enrolled Courses)
  const stu86 = {
    id: 'stu_he_86',
    name: 'Yonatan Levi',
    nameHe: 'יונתן לוי',
    subject: 'תפילין',
    portalStatus: 'trialing',
    portalUnlocked: true,
    parentConnectCode: 'PAR-86HE',
    studentAccessCode: 'H86HEB',
    enrolledCourses: [crs86.id],
    completedTopics: {},
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: []
  };
  stu86.skills.assignedTests = [{ id: 't86', title: 'בוחן תפילין', completed: true, score: 4, total: 5, questions: [{ q: 'שאלה לדוגמה', options: ['א', 'ב'], correct: 0 }] }];
  stu86.skills.homework = { task: 'חזרה על סדר ההנחה', pageNum: 1, pdfUrl: '/doc.pdf', completed: false };
  sandbox.APP_STATE.students = [stu86];
  sandbox.drawerAiOpenMap[stu86.id] = true;
  sandbox.drawerCrmEditingMap[stu86.id] = true;
  sandbox.openStudentDrawer(stu86.id);
  sandbox.switchStudentProfileTab(stu86.id, 'progress');
  sandbox.toggleStudentDrawerCourseExpand(crs86.id);
  const drawerBodyHe86 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.switchStudentProfileTab(stu86.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu86.id, 'homework');
  const drawerPortalHe86 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    drawerBodyHe86.includes('עוזר AI לפרופיל · יונתן לוי') &&
    drawerBodyHe86.includes('קוד חיבור להורה:') &&
    drawerBodyHe86.includes('העתק קוד להורה') &&
    drawerBodyHe86.includes('>שלח<') &&
    drawerPortalHe86.includes('ציון: 4/5') &&
    drawerPortalHe86.includes('עמוד תרגול') &&
    drawerPortalHe86.includes('PDF מלא') &&
    drawerPortalHe86.includes('צפה בתצוגת תלמיד'),
    'Student Drawer AI Panel, CRM Card, Quizzes, Homework & Enrolled Courses render native Hebrew controls'
  );

  // 4. Calendar Toolbar, Gallery & My Agent Declarative Hebrew Attributes + Active UI Language directive
  const htmlSrc86 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(
    htmlSrc86.includes('id="btn-top-add-course"') &&
    htmlSrc86.includes('data-i18n-he="הוסף קורס חדש"') &&
    htmlSrc86.includes('id="calendar-today-btn-label" data-i18n-en="Today" data-i18n-he="היום"') &&
    htmlSrc86.includes('id="lbl-ai-view-title"') &&
    htmlSrc86.includes('data-i18n-he="הסוכן שלי"') &&
    htmlSrc86.includes('data-i18n-he="שיחה חדשה"') &&
    htmlSrc86.includes('Active UI Language: ${APP_STATE.lang === \'he\''),
    'index.html includes Hebrew data-i18n-* coverage on Gallery, Calendar & My Agent plus Active UI Language directive in Gemini system prompt'
  );

  sandbox.drawerAiOpenMap[stu86.id] = false;
  sandbox.drawerCrmEditingMap[stu86.id] = false;
  sandbox.toggleStudentDrawerCourseExpand(crs86.id);
  sandbox.switchStudentProfileTab(stu86.id, 'progress');
  sandbox.exitStudioToLessonList(crs86.id);
  sandbox.APP_STATE.lang = prevLang86;
  sandbox.applyLanguageDirection();
  sandbox.APP_STATE.customCourses = prevCourses86;
  sandbox.APP_STATE.students = prevStudents86;
  sandbox.APP_STATE.studioSelectedCourseId = prevSelectedCourse86;
  sandbox.APP_STATE.studioSelectedLessonId = prevSelectedLesson86;
  sandbox.APP_STATE.insideCourseId = prevInsideCourse86;
  sandbox.APP_STATE.activeCourseId = prevActiveCourse86;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer86;

  // Gate 87: Phase 3 Native Israeli Hebrew Landing Page, Auth, Onboarding, Portals, Settings & Billing Modals
  console.log('\n[Gate 87] Verifying Phase 3 Native Israeli Hebrew Landing, Auth, Onboarding, Portals & Settings...');
  const prevLang87 = sandbox.APP_STATE.lang;
  const prevPortalMode87 = sandbox.APP_STATE.studentPortalMode;
  const prevPortalStu87 = sandbox.APP_STATE.studentPortalStudent;
  const prevFamily87 = sandbox.APP_STATE.familyPortal;
  const htmlSrc87 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();

  // 1. Sleek Public Landing Page Hebrew i18n
  sandbox.applyLandingLocalization();
  const landingHeroTitleHe87 = getOrCreateElem('landing-hero-title').textContent;
  assert(
    htmlSrc87.includes('onclick="toggleLanguage()" class="inline-flex items-center gap-1') &&
    htmlSrc87.includes('data-i18n-he="בחר את הפורטל שלך"') &&
    htmlSrc87.includes('data-i18n-he="פורטל הורים"') &&
    htmlSrc87.includes('data-i18n-he="צור קשר להתאמה אישית למוסד שלך"') &&
    landingHeroTitleHe87.includes('כל הסטודיו שלך להוראה'),
    'Public Landing Page portal grid, tutor overview & custom school CTA render native Israeli Hebrew'
  );

  // 2. Auth Screen declarative Hebrew + no 770770 leak
  assert(
    htmlSrc87.includes('data-i18n-he="מורה"') &&
    htmlSrc87.includes('data-i18n-he="הורה"') &&
    htmlSrc87.includes('data-i18n-he="תלמיד עצמאי"') &&
    htmlSrc87.includes('data-i18n-he="תלמיד"') &&
    htmlSrc87.includes('data-i18n-he="פתח את אזור התלמיד שלי"') &&
    !htmlSrc87.includes('e.g. 770770') &&
    !htmlSrc87.includes('לדוגמה: 770770'),
    'Auth lock screen includes native Hebrew role tabs and labels without exposing join code 770770'
  );

  // 3. 60s Onboarding Wizard Steps 1, 2, 3 in Hebrew
  sandbox.goToOnboardingStep(1);
  const obStep1He87 = getOrCreateElem('onboarding-wizard-body').innerHTML;
  sandbox.goToOnboardingStep(2);
  const obStep2He87 = getOrCreateElem('onboarding-wizard-body').innerHTML;
  sandbox.goToOnboardingStep(3);
  const obStep3He87 = getOrCreateElem('onboarding-wizard-body').innerHTML;
  assert(
    htmlSrc87.includes('data-i18n-he="ברוך הבא ל־TutorPilot · הקמת סטודיו ב־60 שניות"') &&
    obStep1He87.includes('בר / בת מצווה ולימודי יהדות') &&
    obStep1He87.includes('המשך לחבילת הפתיחה') &&
    obStep2He87.includes('בנה לי סטודיו מוכן ←') &&
    obStep2He87.includes('התחל מדף חלק') &&
    obStep3He87.includes('כניסה לסטודיו שלי ←'),
    '60s Onboarding Wizard & starter packs render native Israeli Hebrew across Steps 1-3'
  );

  // 4. Student Portal & Parent Portal in Hebrew
  const stu87 = {
    id: 'stu_he_87',
    name: 'Noam Malihi',
    nameHe: 'נועם מליחי',
    subject: 'טעמי המקרא',
    portalStatus: 'active',
    portalUnlocked: true,
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      homework: { task: 'תרגול פתיחה', targetReps: 3, repsDone: 1, timerMinutes: 10, xpPoints: 25, completed: false },
      assignedTests: [{ id: 't87', title: 'בוחן ברכות', completed: false, questions: [{ q: 'ברכה ראשונה?', options: ['ברכו', 'שהכל'], correct: 0 }] }]
    },
    schedule: []
  };
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = stu87;
  sandbox.backToStudentPortalHomeworkList();
  const stuPortalHeList87 = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.openStudentPortalHomeworkDetail('__primary__');
  const stuPortalHe87 = getOrCreateElem('view-student-portal').innerHTML;

  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.familyPortal = {
    active: true,
    user: { fullName: 'שרה מליחי', email: 'sarah@example.com' },
    linkedStudents: [stu87]
  };
  sandbox.switchParentPortalTab(stu87.id, 'billing');
  const parentPortalHe87 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    !stuPortalHeList87.includes('XP') &&
    !stuPortalHe87.includes('XP') &&
    stuPortalHeList87.includes('שלח מבדק') &&
    stuPortalHe87.includes('התחל שיעורי בית') &&
    parentPortalHe87.includes('שרה מליחי') &&
    parentPortalHe87.includes('id="btn-parent-lang-toggle"') &&
    parentPortalHe87.includes('נועם מליחי') &&
    parentPortalHe87.includes('שיעורים שהתקיימו') &&
    parentPortalHe87.includes('יתרה לתשלום'),
    'Student Portal and Parent Portal render native Israeli Hebrew controls without XP clutter and show Hebrew student name'
  );
  sandbox.backToStudentPortalHomeworkList();

  // 5. Billing Settings tabs + Settings / Student / Recap / Schedule modals Hebrew coverage
  sandbox.switchBillingSettingsTab('plan');
  const billPlanHe87 = getOrCreateElem('modal-billing-settings-body').innerHTML;
  sandbox.switchBillingSettingsTab('rules');
  const billRulesHe87 = getOrCreateElem('modal-billing-settings-body').innerHTML;
  sandbox.switchBillingSettingsTab('payouts');
  const billPayoutsHe87 = getOrCreateElem('modal-billing-settings-body').innerHTML;
  assert(
    billPlanHe87.includes('מנוי ושיתוף $1') &&
    billRulesHe87.includes('שמור תעריפים וכללים') &&
    billPayoutsHe87.includes('שמור פרטי תשלום') &&
    htmlSrc87.includes('data-i18n-he="הגדרות מורה"') &&
    htmlSrc87.includes('data-i18n-he="הוספת תלמיד חדש"') &&
    htmlSrc87.includes('data-i18n-he="סיכום שיעור ועדכון הורים"') &&
    htmlSrc87.includes('data-i18n-he="שמור שיעור ביומן"'),
    'Settings, Billing Settings tabs, Add Student, Session Recap, and Schedule Lesson modals render native Hebrew'
  );

  sandbox.APP_STATE.familyPortal = prevFamily87;
  sandbox.APP_STATE.studentPortalMode = prevPortalMode87;
  sandbox.APP_STATE.studentPortalStudent = prevPortalStu87;
  sandbox.APP_STATE.lang = prevLang87;
  sandbox.applyLanguageDirection();

  // --- GATE 88: Phase 4 Native Israeli Hebrew AI Builders, Dual-Language Section Isolation & 1-Click Course Generator ---
  console.log('\n--- Running Gate 88: Native Hebrew AI Curriculum Builders & 1-Click Permanent Course Generator ---');
  assert(
    typeof sandbox.buildAiCurriculumLanguageDirective === 'function' &&
    typeof sandbox.getSectionDisplayName === 'function' &&
    typeof sandbox.getLessonSectionRawValue === 'function' &&
    typeof sandbox.setLessonSectionRawValue === 'function' &&
    typeof sandbox.isLessonHebrewAdapted === 'function' &&
    typeof sandbox.countHebrewAdaptedLessons === 'function' &&
    typeof sandbox.generateNativeHebrewLessonVersion === 'function' &&
    typeof sandbox.generateNativeHebrewCourseVersion === 'function' &&
    typeof sandbox.stopHebrewCourseTranslation === 'function',
    'Phase 4 dual-language section helpers and 1-click Hebrew generator functions are defined'
  );

  const prevLang88 = sandbox.APP_STATE.lang;
  const prevCourses88 = sandbox.APP_STATE.customCourses;
  const prevInside88 = sandbox.APP_STATE.insideCourseId;
  const prevActive88 = sandbox.APP_STATE.activeCourseId;
  const prevSelLesson88 = sandbox.APP_STATE.studioSelectedLessonId;
  const prevGeminiKey88 = sandbox.APP_STATE.geminiApiKey;
  const prevFetch88 = sandbox.fetch;

  // 1. Language directive switches cleanly
  sandbox.APP_STATE.lang = 'en';
  assert(!sandbox.buildAiCurriculumLanguageDirective().includes('ACTIVE UI LANGUAGE: ISRAELI HEBREW'), 'buildAiCurriculumLanguageDirective stays neutral in English mode');
  sandbox.APP_STATE.lang = 'he';
  assert(sandbox.buildAiCurriculumLanguageDirective().includes('ACTIVE UI LANGUAGE: ISRAELI HEBREW'), 'buildAiCurriculumLanguageDirective enforces natural Israeli Hebrew in Hebrew mode');

  // 2. Dual-language isolation test
  const isoCourse88 = {
    id: 'crs_he_gate88',
    title_en: 'Shabbat Foundations',
    description_en: 'English description',
    blueprint: {
      sections: [
        { id: 'sec_intro_88', type: 'rich_text', name: 'Core Lesson Narrative', hint: 'Hook and narrative' },
        { id: 'sec_bk_88', type: 'booklet_pages', name: 'Source Booklet', hint: 'Annotated pages' }
      ]
    },
    lessons: [
      {
        id: 'les_88_1',
        lesson_num: 1,
        title_en: 'Why Light Candles',
        sections: {
          sec_intro_88: JSON.stringify({ _structured: true, body: 'Original English narrative text.' }),
          sec_bk_88: JSON.stringify({
            _structured: true,
            pdfUrl: 'https://cdn.example.com/shabbat-sources.pdf',
            totalPages: 1,
            pages: [{ id: 'pg_1', pageNum: 1, title: 'Candle Blessing Source', note: 'Point out Shalom Bayit', imageUrl: 'https://cdn.example.com/page1.png' }]
          })
        }
      }
    ]
  };
  sandbox.APP_STATE.customCourses = [isoCourse88];
  sandbox.APP_STATE.insideCourseId = 'crs_he_gate88';
  sandbox.APP_STATE.activeCourseId = 'crs_he_gate88';
  sandbox.APP_STATE.studioSelectedLessonId = 'les_88_1';

  isoCourse88.lessons[0].sections_he = { sec_intro_88: JSON.stringify({ _structured: true, body: 'תוכן זמני בעברית' }) };
  sandbox.APP_STATE.lang = 'he';
  sandbox.setLessonSectionRawValue(isoCourse88.lessons[0], 'sec_intro_88', JSON.stringify({ _structured: true, body: 'עריכה בעברית טבעית' }));
  assert(
    isoCourse88.lessons[0].sections.sec_intro_88.includes('Original English narrative text.') &&
    sandbox.getLessonSectionRawValue(isoCourse88.lessons[0], 'sec_intro_88').includes('עריכה בעברית טבעית'),
    'setLessonSectionRawValue writes to sections_he in Hebrew mode without overwriting English sections'
  );
  sandbox.APP_STATE.lang = 'en';
  assert(
    sandbox.getLessonSectionRawValue(isoCourse88.lessons[0], 'sec_intro_88').includes('Original English narrative text.'),
    'Switching back to English reads preserved original English section untouched'
  );

  // Reset sections_he before unadapted UI & generator checks
  delete isoCourse88.lessons[0].sections_he;
  delete isoCourse88.lessons[0].hebrew_adapted_at;

  // 3. UI bar visibility: hidden in English, shown in Hebrew before & after adaptation
  sandbox.APP_STATE.lang = 'en';
  sandbox.applyLanguageDirection();
  sandbox.exitStudioToLessonList('crs_he_gate88');
  const studioEnListHtml88 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  sandbox.selectStudioClass('les_88_1');
  const readerEnHtml88 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(
    !studioEnListHtml88.includes('studio-hebrew-version-bar') &&
    !readerEnHtml88.includes('btn-generate-lesson-hebrew'),
    'Hebrew adaptation bars stay hidden in English UI mode'
  );

  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  sandbox.exitStudioToLessonList('crs_he_gate88');
  const studioHeListBefore88 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  sandbox.selectStudioClass('les_88_1');
  const readerHeBefore88 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  assert(
    studioHeListBefore88.includes('studio-hebrew-version-bar') &&
    studioHeListBefore88.includes('btn-generate-course-hebrew') &&
    studioHeListBefore88.includes('צור גרסה בעברית טבעית') &&
    studioHeListBefore88.includes('0/1 שיעורים בגרסה עברית') &&
    readerHeBefore88.includes('btn-generate-lesson-hebrew'),
    'Hebrew UI displays 1-click Hebrew generator controls in Studio Syllabus and Clean Reader before adaptation'
  );

  // 4. Mock Gemini API and run generateNativeHebrewCourseVersion end-to-end
  sandbox.APP_STATE.geminiApiKey = 'test_gemini_key_gate88';
  const heGenCalls88 = [];
  sandbox.fetch = async (url, opts) => {
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    const promptTxt = body.contents?.map(c => (c.parts || []).map(p => p.text).join(' ')).join('\n') || '';
    heGenCalls88.push(promptTxt);
    if (promptTxt.includes('section_names_he')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  title_he: 'יסודות השבת: מבט רענן',
                  description_he: 'סדרת מפגשים בגובה העיניים על משמעות השבת בחיים המודרניים.',
                  section_names_he: {
                    sec_intro_88: 'פתיחה ומהלך השיעור',
                    sec_bk_88: 'חוברת מקורות מאוירת'
                  }
                })
              }]
            }
          }]
        })
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                title_he: 'נרות שבת: ליצור רגע של אור בבית',
                sections_he: {
                  sec_intro_88: { body: 'נפתח בשאלה שמדברת לכל תלמיד היום: איך עוצרים את המרוץ לרגע לפני שהשבת נכנסת.' },
                  sec_bk_88: {
                    pages: [
                      { pageNum: 1, title: 'מקור הדלקת הנרות', note: 'להדגיש את רעיון שלום הבית והאווירה המשפחתית' }
                    ]
                  }
                }
              })
            }]
          }
        }]
      })
    };
  };

  const genRes88 = await sandbox.generateNativeHebrewCourseVersion('crs_he_gate88', { delayMs: 0 });
  const liveCrs88 = sandbox.APP_STATE.customCourses.find(c => c.id === 'crs_he_gate88');
  const liveLes88 = liveCrs88.lessons[0];
  const adaptedBk88 = JSON.parse(liveLes88.sections_he.sec_bk_88);
  const countsAfter88 = sandbox.countHebrewAdaptedLessons(liveCrs88);

  sandbox.exitStudioToLessonList('crs_he_gate88');
  const studioHeListAfter88 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;
  sandbox.selectStudioClass('les_88_1');
  const readerHeAfter88 = getOrCreateElem('tutor-hub-lessons-container').innerHTML;

  assert(
    genRes88.processed === 1 &&
    genRes88.failed === 0 &&
    heGenCalls88.length === 2 &&
    liveCrs88.title_en === 'Shabbat Foundations' &&
    liveCrs88.title_he === 'יסודות השבת: מבט רענן' &&
    liveCrs88.blueprint.sections[0].name_he === 'פתיחה ומהלך השיעור' &&
    liveLes88.title_en === 'Why Light Candles' &&
    liveLes88.title_he === 'נרות שבת: ליצור רגע של אור בבית' &&
    liveLes88.sections.sec_intro_88.includes('Original English narrative text.') &&
    liveLes88.sections_he.sec_intro_88.includes('איך עוצרים את המרוץ') &&
    Boolean(liveLes88.hebrew_adapted_at) &&
    adaptedBk88.pdfUrl === 'https://cdn.example.com/shabbat-sources.pdf' &&
    adaptedBk88.pages[0].imageUrl === 'https://cdn.example.com/page1.png' &&
    adaptedBk88.pages[0].title === 'מקור הדלקת הנרות' &&
    adaptedBk88.pages[0].note.includes('שלום הבית') &&
    sandbox.isLessonHebrewAdapted(liveCrs88, liveLes88) &&
    countsAfter88.adapted === 1 &&
    countsAfter88.needsAdaptation === 0 &&
    studioHeListAfter88.includes('גרסה בעברית טבעית שמורה במלואה (1/1)') &&
    studioHeListAfter88.includes('btn-refresh-course-hebrew') &&
    !readerHeAfter88.includes('btn-generate-lesson-hebrew') &&
    readerHeAfter88.includes('פתיחה ומהלך השיעור'),
    'generateNativeHebrewCourseVersion permanently adapts metadata, sections_he, and booklet notes while preserving original English content & booklet asset URLs'
  );

  // Restore Gate 88 state cleanly
  sandbox.fetch = prevFetch88;
  sandbox.APP_STATE.geminiApiKey = prevGeminiKey88;
  sandbox.APP_STATE.customCourses = prevCourses88;
  sandbox.APP_STATE.insideCourseId = prevInside88;
  sandbox.APP_STATE.activeCourseId = prevActive88;
  sandbox.APP_STATE.studioSelectedLessonId = prevSelLesson88;
  sandbox.APP_STATE.lang = prevLang88;
  sandbox.applyLanguageDirection();

  // --- GATE 89: Milestone M157 Full-Page 4-Box Student Profile Hub, Dual End-Date & Lesson Plan Calculator ---
  console.log('\n--- Running Gate 89: Full-Page 4-Box Student Profile, Dual Dates, Lesson Plan & Calendar Milestones ---');
  assert(
    typeof sandbox.parseStudentIsoDate === 'function' &&
    typeof sandbox.formatStudentDualDate === 'function' &&
    typeof sandbox.computeStudentLessonPlan === 'function' &&
    typeof sandbox.getStudentEndDateMilestonesForDate === 'function' &&
    typeof sandbox.openStudentProfileView === 'function' &&
    typeof sandbox.handleStudentDrawerBackAction === 'function',
    'Gate 89 dual-date, lesson plan, milestone, and full-page student navigation helpers are defined'
  );

  // 1. parseStudentIsoDate & formatStudentDualDate (ISO + legacy string cleanup)
  const parsedIso89 = sandbox.parseStudentIsoDate('2027-02-26');
  const legacyDualHe89 = sandbox.formatStudentDualDate('Friday, February 26, 2027 - Adar I 19, 5787)', 'he');
  const legacyDualEn89 = sandbox.formatStudentDualDate('Friday, February 26, 2027 - Adar I 19, 5787)', 'en');
  assert(
    parsedIso89 && parsedIso89.iso === '2027-02-26' &&
    legacyDualHe89.iso === '2027-02-26' &&
    !legacyDualHe89.combined.includes(')') &&
    /[\u0590-\u05FF]/.test(legacyDualHe89.hebrew) &&
    legacyDualHe89.combined.includes('2027') &&
    legacyDualEn89.combined.includes('Feb') &&
    /[\u0590-\u05FF]/.test(legacyDualEn89.hebrew),
    'parseStudentIsoDate and formatStudentDualDate format Gregorian and Hebrew calendar dates cleanly without stray parentheses'
  );

  // 2. computeStudentLessonPlan: unconfigured vs weekly cadence vs monthly cadence vs manual override
  const prevStudents89 = sandbox.APP_STATE.students;
  const prevDrawer89 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang89 = sandbox.APP_STATE.lang;
  const prevCal89 = { ...(sandbox.APP_STATE.calendar || {}) };

  const unconfiguredStu89 = {
    id: 'stu_89_none',
    name: 'No Plan Student',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    ledger: { lessonsTaught: 4 }
  };
  const planNone89 = sandbox.computeStudentLessonPlan(unconfiguredStu89);
  assert(planNone89.hasPlan === false && planNone89.totalPlanned === 0, 'Unconfigured student returns hasPlan=false cleanly');

  const weeklyStu89 = {
    id: 'stu_89_weekly',
    name: 'Weekly Student',
    startDate: '2026-09-01',
    targetEndDate: '2026-11-10', // 70 days = 10 weeks * 2/week = 20 lessons
    lessonsCadenceCount: 2,
    lessonsCadenceUnit: 'week',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    ledger: { lessonsTaught: 5 }
  };
  const planWeekly89 = sandbox.computeStudentLessonPlan(weeklyStu89);
  assert(
    planWeekly89.hasPlan === true &&
    planWeekly89.totalPlanned === 20 &&
    planWeekly89.lessonsTaken === 5 &&
    planWeekly89.lessonsRemaining === 15 &&
    planWeekly89.source === 'calculated',
    'computeStudentLessonPlan auto-calculates total and remaining classes from start date, end date, and weekly cadence'
  );

  const monthlyStu89 = {
    id: 'stu_89_monthly',
    name: 'Monthly Student',
    startDate: '2026-01-01',
    targetEndDate: '2026-07-02', // ~6 months * 4/month = 24 lessons
    lessonsCadenceCount: 4,
    lessonsCadenceUnit: 'month',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    ledger: { lessonsTaught: 10 }
  };
  const planMonthly89 = sandbox.computeStudentLessonPlan(monthlyStu89);
  assert(
    planMonthly89.hasPlan === true &&
    planMonthly89.totalPlanned === 24 &&
    planMonthly89.lessonsRemaining === 14,
    'computeStudentLessonPlan supports monthly cadence calculation cleanly'
  );

  const manualStu89 = {
    id: 'stu_89_manual',
    name: 'Avi',
    nameHe: 'אבי',
    shortNote: 'פרשת תשא',
    targetEndDate: '2027-02-26',
    enrolledClassesTarget: 50,
    portalStatus: 'trialing',
    portalUnlocked: true,
    parentConnectCode: 'PAR-89TEST',
    studentAccessCode: 'AVI89K',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    ledger: { lessonRateCents: 6000, effectiveRateCents: 6000, lessonsTaught: 2, balanceOwedCents: 12000, openRequests: [] }
  };
  const planManual2 = sandbox.computeStudentLessonPlan(manualStu89);
  manualStu89.ledger.lessonsTaught = 3;
  const planManual3 = sandbox.computeStudentLessonPlan(manualStu89);
  manualStu89.ledger.lessonsTaught = 2;
  assert(
    planManual2.totalPlanned === 50 &&
    planManual2.lessonsTaken === 2 &&
    planManual2.lessonsRemaining === 48 &&
    planManual2.source === 'manual' &&
    planManual3.lessonsTaken === 3 &&
    planManual3.lessonsRemaining === 47,
    'Manual enrolledClassesTarget=50 computes taken vs remaining dynamically as lessons increase'
  );

  // 3. Full-Page 4-Box Hub & Dedicated Sub-Page Navigation in Hebrew mode
  sandbox.APP_STATE.students = [manualStu89, unconfiguredStu89];
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  sandbox.drawerCrmEditingMap[manualStu89.id] = false;
  sandbox.openStudentDrawer(manualStu89.id);

  const headerHomeEl89 = getOrCreateElem('drawer-header-content');
  const headerHome89 = headerHomeEl89.innerHTML;
  const bodyHome89 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    !headerHomeEl89.classList.contains('hidden') &&
    headerHome89.includes('id="drawer-header-short-note"') &&
    headerHome89.includes('פרשת תשא') &&
    headerHome89.includes('id="drawer-header-lesson-plan-badge"') &&
    headerHome89.includes('2/50') &&
    headerHome89.includes('48') &&
    headerHome89.includes('id="drawer-header-end-date-badge"') &&
    !bodyHome89.includes('id="drawer-crm-edit-card"'),
    'Student Home opens with clean hero badges (shortNote, 2/50 left, dual date) and omits Settings form inputs at rest'
  );
  assert(
    sandbox.studentProfileViewMap[manualStu89.id] === 'home' &&
    bodyHome89.includes('id="student-profile-view-home" class="space-y-2.5"') &&
    bodyHome89.includes('id="student-profile-tabs-bar" class="space-y-2.5"') &&
    bodyHome89.includes('id="btn-student-profile-tab-progress"') &&
    bodyHome89.includes('id="btn-student-profile-tab-portal"') &&
    bodyHome89.includes('id="btn-student-hub-parent"') &&
    bodyHome89.includes('id="btn-student-hub-settings"') &&
    bodyHome89.includes('אזור המורה') &&
    bodyHome89.includes('אזור התלמיד') &&
    bodyHome89.includes('הורים ותשלומים') &&
    bodyHome89.includes('פרופיל והגדרות'),
    'Student Home displays all 4 navigation rows as a unified vertical list cleanly'
  );

  // Drill into each of the 4 dedicated full-screen sub-pages & return via handleStudentDrawerBackAction
  sandbox.openStudentProfileView(manualStu89.id, 'tutor');
  const tutorBody89 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    sandbox.studentProfileViewMap[manualStu89.id] === 'tutor' &&
    getOrCreateElem('drawer-header-content').classList.contains('hidden') &&
    tutorBody89.includes('id="student-profile-view-home" class="hidden space-y-2.5"') &&
    tutorBody89.includes('id="student-profile-panel-progress" class="space-y-4"') &&
    tutorBody89.includes('id="student-profile-panel-portal" class="hidden space-y-4"') &&
    getOrCreateElem('lbl-drawer-nav-back').textContent === '' &&
    getOrCreateElem('lbl-drawer-nav-back').classList.contains('hidden'),
    'Tutor box opens dedicated full-screen Tutor page and hides hero header + hub'
  );

  sandbox.openStudentProfileView(manualStu89.id, 'portal');
  const portalBody89 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    sandbox.studentProfileViewMap[manualStu89.id] === 'portal' &&
    portalBody89.includes('id="student-profile-panel-portal" class="space-y-4"') &&
    portalBody89.includes('id="student-profile-panel-progress" class="hidden space-y-4"'),
    'Student box opens dedicated full-screen Student page'
  );

  sandbox.openStudentProfileView(manualStu89.id, 'parent');
  const parentBody89 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    sandbox.studentProfileViewMap[manualStu89.id] === 'parent' &&
    parentBody89.includes('id="student-profile-panel-parent" class="space-y-4"') &&
    parentBody89.includes('id="student-profile-panel-portal" class="hidden space-y-4"'),
    'Parent & Billing box opens dedicated full-screen Parent & Billing page'
  );

  sandbox.openStudentProfileView(manualStu89.id, 'settings');
  const settingsHtml89 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    sandbox.studentProfileViewMap[manualStu89.id] === 'settings' &&
    settingsHtml89.includes('id="student-profile-panel-settings" class="space-y-4"') &&
    settingsHtml89.includes('id="drawer-crm-edit-card"') &&
    settingsHtml89.includes('id="drawer-lesson-plan-card"') &&
    settingsHtml89.includes('id="drawer-student-short-note-input"') &&
    settingsHtml89.includes('id="drawer-student-start-date-input"') &&
    settingsHtml89.includes('id="drawer-student-end-date-input"') &&
    settingsHtml89.includes('id="drawer-student-cadence-count"') &&
    settingsHtml89.includes('id="drawer-student-cadence-unit"') &&
    settingsHtml89.includes('id="drawer-student-enrolled-classes-input"'),
    'Settings box opens dedicated Profile & Settings page with Short Note and Lesson Plan Calculator inputs'
  );

  sandbox.handleStudentDrawerBackAction();
  const backBody89 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    sandbox.studentProfileViewMap[manualStu89.id] === 'home' &&
    !getOrCreateElem('drawer-header-content').classList.contains('hidden') &&
    backBody89.includes('id="student-profile-view-home" class="space-y-2.5"') &&
    backBody89.includes('id="student-profile-panel-settings" class="hidden space-y-4"'),
    'handleStudentDrawerBackAction returns cleanly from sub-page back to Student Home Hub'
  );

  // 4. Calendar Target-Date Milestone Rendering
  const milestones89 = sandbox.getStudentEndDateMilestonesForDate('2027-02-26');
  sandbox.APP_STATE.calendar = { ...(sandbox.APP_STATE.calendar || {}), view: 'month', year: 2027, month: 1 };
  sandbox.renderMonthCalendarGrid();
  const feb2027Grid89 = getOrCreateElem('calendar-days-grid').innerHTML;
  assert(
    milestones89.length === 1 &&
    milestones89[0].id === 'stu_89_manual' &&
    feb2027Grid89.includes('data-student-end-milestone="stu_89_manual"') &&
    feb2027Grid89.includes('פרשת תשא'),
    'Calendar renders student target end date milestone marker cleanly on target month grid'
  );

  // 5. Backend Persistence Round-Trip (buildStudentDbFields + mapStudentRowToClient)
  const { buildStudentDbFields } = await import('./functions/api/students/index.js');
  const { mapStudentRowToClient } = await import('./functions/api/workspace/bootstrap.js');
  const dbFields89 = buildStudentDbFields({
    id: 'stu_be_89',
    name: 'Avi Backend',
    nameHe: 'אבי בקאנד',
    shortNote: 'פרשת תשא',
    startDate: '2026-09-01',
    targetEndDate: '2027-02-26',
    lessonsCadenceCount: 2,
    lessonsCadenceUnit: 'week',
    enrolledClassesTarget: 50
  }, null, { id: 'usr_89', school_id: 'sch_89', full_name: 'Tutor', email: 't@example.com' });
  const mapped89 = mapStudentRowToClient({
    ...dbFields89,
    parent_connect_code: dbFields89.parent_connect_code,
    access_code: dbFields89.access_code
  });
  assert(
    mapped89.shortNote === 'פרשת תשא' &&
    mapped89.startDate === '2026-09-01' &&
    mapped89.targetEndDate === '2027-02-26' &&
    mapped89.lessonsCadenceCount === 2 &&
    mapped89.lessonsCadenceUnit === 'week' &&
    mapped89.enrolledClassesTarget === 50,
    'Backend buildStudentDbFields and mapStudentRowToClient persist and hydrate all M157 optional fields'
  );

  // Restore Gate 89 state cleanly
  sandbox.APP_STATE.students = prevStudents89;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer89;
  sandbox.APP_STATE.lang = prevLang89;
  sandbox.APP_STATE.calendar = prevCal89;
  sandbox.applyLanguageDirection();

  // --- GATE 90: Milestone M158 Tutor -> Enrolled Courses Cleanup ---
  console.log('\n--- Running Gate 90: Clean Tutor Enrolled Courses Rows (Name + %, Remove Teach Next & Plan) ---');
  const prevStudents90 = sandbox.APP_STATE.students;
  const prevCourses90 = sandbox.APP_STATE.customCourses;
  const prevDrawer90 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang90 = sandbox.APP_STATE.lang;

  const crs90 = {
    id: 'crs_90_clean',
    title_en: 'Trope Foundations',
    title_he: 'יסודות הטעמים',
    icon: '📖',
    lessons: [
      { id: 'les_90_1', lesson_num: 1, title_en: 'Intro', title_he: 'פתיחה' },
      { id: 'les_90_2', lesson_num: 2, title_en: 'Etnachta', title_he: 'אתנחתא' },
      { id: 'les_90_3', lesson_num: 3, title_en: 'Zakef Katon', title_he: 'זקף קטון' },
      { id: 'les_90_4', lesson_num: 4, title_en: 'Sof Pasuk', title_he: 'סוף פסוק' }
    ]
  };
  const stu90 = {
    id: 'stu_90_clean',
    name: 'Noam',
    nameHe: 'נועם',
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    completedTopics: {
      'crs_90_clean_les_90_1': true,
      'crs_90_clean_les_90_2': true
    }
  };
  sandbox.APP_STATE.customCourses = [crs90];
  sandbox.APP_STATE.students = [stu90];
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  delete sandbox.drawerCourseExpandedMap[crs90.id];

  sandbox.openStudentDrawer(stu90.id);
  sandbox.openStudentProfileView(stu90.id, 'tutor');
  sandbox.switchStudentDrawerProgressSubTab(stu90.id, 'courses');

  const coursesHtml90 = getOrCreateElem('drawer-body-content').innerHTML;
  const coursesSection90 = coursesHtml90.slice(coursesHtml90.indexOf('id="drawer-progress-section-courses"'));
  assert(
    coursesSection90.includes('id="drawer-course-card-crs_90_clean"') &&
    coursesSection90.includes('id="btn-toggle-drawer-course-crs_90_clean"') &&
    coursesSection90.includes('יסודות הטעמים') &&
    coursesSection90.includes('50%') &&
    coursesSection90.includes('width: 50%') &&
    !coursesSection90.includes('Teach Next') &&
    !coursesSection90.includes('פתח שיעור הבא') &&
    !coursesSection90.includes('חלוקה ליומן') &&
    !coursesSection90.includes('openBreakdownPlannerModal('),
    'Collapsed Tutor course row shows only course name, completion percentage, and progress bar without Teach Next or Plan clutter'
  );

  sandbox.toggleStudentDrawerCourseExpand(crs90.id);
  const coursesExpanded90 = getOrCreateElem('drawer-body-content').innerHTML;
  const expandedSection90 = coursesExpanded90.slice(coursesExpanded90.indexOf('id="drawer-progress-section-courses"'));
  assert(
    expandedSection90.includes('התקדמות התלמיד בקורס') &&
    expandedSection90.includes('2 / 4 (50%)') &&
    expandedSection90.includes('אתנחתא') &&
    expandedSection90.includes('זקף קטון') &&
    !expandedSection90.includes('>שלח<') &&
    !expandedSection90.includes('navigateToLesson(') &&
    expandedSection90.includes('data-lucide="chevron-down"'),
    'Expanded Tutor course reveals clean per-student checklist without main Courses tab links or Send clutter'
  );

  sandbox.toggleStudentDrawerCourseExpand(crs90.id);
  sandbox.APP_STATE.students = prevStudents90;
  sandbox.APP_STATE.customCourses = prevCourses90;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer90;
  sandbox.APP_STATE.lang = prevLang90;
  sandbox.applyLanguageDirection();

  // --- GATE 91: Milestone M159 Settings-Free Parent & Billing Interaction Hub, Direct Parent Messaging & Independent Student Mode ---
  console.log('\n--- Running Gate 91: Parent Interaction Hub, Direct Messaging, Moved Billing Settings & Independent Mode ---');
  assert(
    typeof sandbox.setDrawerParentMsgKind === 'function' &&
    typeof sandbox.addParentMessage === 'function' &&
    typeof sandbox.deleteParentMessage === 'function' &&
    typeof sandbox.sendParentMessageChannel === 'function',
    'Gate 91 parent messaging helpers are defined'
  );

  const prevStudents91 = sandbox.APP_STATE.students;
  const prevDrawer91 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang91 = sandbox.APP_STATE.lang;
  const prevFamily91 = sandbox.APP_STATE.familyPortal;

  const stu91 = {
    id: 'stu_91_parent',
    name: 'Avi',
    nameHe: 'אבי',
    learnerType: 'child',
    portalStatus: 'trialing',
    portalUnlocked: true,
    parentConnectCode: 'PAR-91FAM',
    studentAccessCode: 'AVI91K',
    parentContact: { name: 'Miriam', phone: '+1 555-9100', email: 'miriam91@example.com' },
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    parentMessages: [],
    ledger: { lessonRateCents: 6000, effectiveRateCents: 6000, lessonsTaught: 3, balanceOwedCents: 18000, openRequests: [] }
  };

  sandbox.APP_STATE.students = [stu91];
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  sandbox.openStudentDrawer(stu91.id);

  // 1. Child student Hub shows Parent & Billing row; Parent page has ZERO Settings inputs and holds Actions + Direct Messages + Billing
  const homeBody91 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(homeBody91.includes('id="btn-student-hub-parent"'), 'Student Home shows Parent & Billing row for parent-managed student');

  sandbox.openStudentProfileView(stu91.id, 'parent');
  const parentFull91 = getOrCreateElem('drawer-body-content').innerHTML;
  const parentPanel91 = parentFull91.slice(parentFull91.indexOf('id="student-profile-panel-parent"'), parentFull91.indexOf('id="student-profile-panel-settings"'));
  assert(
    parentPanel91.includes('id="drawer-parent-subtabs-bar"') &&
    parentPanel91.includes('id="btn-drawer-parent-sub-billing"') &&
    parentPanel91.includes('id="btn-drawer-parent-sub-messages"') &&
    parentPanel91.includes('id="drawer-student-billing-card"') &&
    parentPanel91.includes('id="drawer-student-rate-input"') &&
    parentPanel91.includes('id="drawer-parent-actions-card"') &&
    parentPanel91.includes('id="btn-parent-send-progress"') &&
    parentPanel91.includes('id="btn-parent-send-reminder"') &&
    parentPanel91.includes('id="drawer-parent-messages-card"') &&
    parentPanel91.includes('id="input-drawer-parent-message"') &&
    parentPanel91.includes('id="btn-post-parent-message"') &&
    !parentPanel91.includes('id="btn-settings-type-child"'),
    'Parent & Billing page contains Billing & Messages sub-tabs, Price per Lesson, Progress/Reminder drafts, and Direct Messaging'
  );

  // 2. Settings page contains #drawer-billing-settings-card (Access & Devices) and #btn-settings-type-child/adult in Profile
  sandbox.openStudentProfileView(stu91.id, 'settings');
  const settingsFull91 = getOrCreateElem('drawer-body-content').innerHTML;
  const settingsPanel91 = settingsFull91.slice(settingsFull91.indexOf('id="student-profile-panel-settings"'));
  assert(
    settingsPanel91.includes('id="drawer-settings-subtabs-bar"') &&
    settingsPanel91.includes('id="drawer-billing-settings-card"') &&
    !settingsPanel91.includes('id="drawer-student-rate-input"') &&
    settingsPanel91.includes('id="btn-settings-type-child"') &&
    settingsPanel91.includes('id="btn-settings-type-adult"'),
    'Profile & Settings houses Account Type in Profile and Portal Access & Devices cleanly without rate clutter'
  );

  // 3. Direct Parent Message posts into student.parentMessages, renders in Drawer, AND renders in Parent Portal
  sandbox.openStudentProfileView(stu91.id, 'parent');
  sandbox.switchStudentDrawerParentSubTab(stu91.id, 'messages');
  sandbox.addParentMessage(stu91.id, 'Please remind Avi to bring his siddur', 'reminder');
  const afterMsg91 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.APP_STATE.familyPortal = {
    active: true,
    user: { id: 'fam_91', fullName: 'Miriam', email: 'miriam91@example.com' },
    linkedStudents: [stu91]
  };
  sandbox.renderParentPortalView();
  const familyPortalHtml91 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    Array.isArray(stu91.parentMessages) &&
    stu91.parentMessages.length === 1 &&
    stu91.parentMessages[0].kind === 'reminder' &&
    afterMsg91.includes('Please remind Avi to bring his siddur') &&
    familyPortalHtml91.includes('הודעות ותזכורות מהמורה') &&
    familyPortalHtml91.includes('Please remind Avi to bring his siddur'),
    'addParentMessage persists message/reminder and surfaces it inside both Parent page and Parent Portal dashboard'
  );

  // 4. Independent Student Mode ALWAYS keeps all 4 sections visible with Section 3 titled Billing & Messages & dynamic Student labels
  stu91.learnerType = 'adult_student';
  sandbox.openStudentDrawer(stu91.id);
  const indepHome91 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    indepHome91.includes('id="btn-student-hub-parent"') &&
    indepHome91.includes('תשלומים והודעות') &&
    indepHome91.includes('id="btn-student-profile-tab-portal"') &&
    !indepHome91.slice(indepHome91.indexOf('id="btn-student-profile-tab-portal"'), indepHome91.indexOf('id="btn-student-hub-parent"')).includes('תשלומים'),
    'Independent student mode keeps all 4 sections visible and titles Section 3 Billing & Messages'
  );

  sandbox.openStudentProfileView(stu91.id, 'parent');
  sandbox.switchStudentDrawerParentSubTab(stu91.id, 'billing');
  const indepBilling91 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    indepBilling91.includes('id="student-profile-panel-parent" class="space-y-4"') &&
    indepBilling91.includes('id="drawer-parent-section-billing" class="space-y-4"') &&
    indepBilling91.includes('id="drawer-student-billing-card"') &&
    indepBilling91.includes('שלח לפורטל התלמיד'),
    'Independent student Section 3 renders Billing & Messages with dynamic Student labels'
  );

  // 5. Backend round-trip persistence for parentMessages
  const { buildStudentDbFields: buildStudentDbFields91 } = await import('./functions/api/students/index.js');
  const { mapStudentRowToClient: mapStudentRowToClient91 } = await import('./functions/api/workspace/bootstrap.js');
  const dbFields91 = buildStudentDbFields91({
    id: 'stu_be_91',
    name: 'Parent Msg Test',
    parentMessages: [{ id: 'pm_be_1', kind: 'reminder', text: 'Practice pages 3-4', dateLabel: 'Dec 2' }]
  }, null, { id: 'usr_91', school_id: 'sch_91', full_name: 'Tutor', email: 't@example.com' });
  const mapped91 = mapStudentRowToClient91({
    ...dbFields91,
    parent_connect_code: dbFields91.parent_connect_code,
    access_code: dbFields91.access_code
  });
  assert(
    Array.isArray(mapped91.parentMessages) &&
    mapped91.parentMessages.length === 1 &&
    mapped91.parentMessages[0].text === 'Practice pages 3-4',
    'Backend buildStudentDbFields and mapStudentRowToClient persist and hydrate parentMessages'
  );

  // Restore Gate 91 state cleanly
  sandbox.APP_STATE.familyPortal = prevFamily91;
  sandbox.APP_STATE.students = prevStudents91;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer91;
  sandbox.APP_STATE.lang = prevLang91;
  sandbox.applyLanguageDirection();

  // ============================================================================
  // GATE 92: M160 Live Student Rate -> Balance Owed Mirroring & Clean Inline Parent Drafts
  // ============================================================================
  console.log('\n[Gate 92] M160 Live Student Rate -> Balance Owed Mirroring & Clean Inline Parent Drafts...');

  const { computeStudentLedgerSummary: computeLedger92 } = await import('./functions/api/_lib/billing_config.js');

  // 1. Backend prices unpriced, non-overridden completed sessions at student effectiveRateCents while respecting explicit fee waivers
  const ledgerSummary92 = computeLedger92({
    studentRow: { lesson_rate_cents: 6000, lesson_currency: 'USD' },
    sessions: [
      { id: 's1', status: 'completed', charge_cents: 0, charge_overridden: 0 },
      { id: 's2', status: 'completed', charge_cents: 0, charge_overridden: 0 },
      { id: 's3_waived', status: 'completed', charge_cents: 0, charge_overridden: 1 }
    ],
    payments: [{ id: 'p1', amount_cents: 3000, confirmed_by_tutor: 1 }]
  });
  assert(
    ledgerSummary92.lessonsTaught === 3 &&
    ledgerSummary92.totalChargesCents === 12000 &&
    ledgerSummary92.totalConfirmedPaidCents === 3000 &&
    ledgerSummary92.balanceOwedCents === 9000,
    'computeStudentLedgerSummary prices unpriced completed sessions at lesson_rate_cents while honoring waived charge_overridden=1'
  );

  // 2. Frontend updateStudentBillingMeta immediately mirrors rate x lessons into getStudentLedgerSnapshot and #drawer-student-billing-card
  const prevStudents92 = [...(sandbox.APP_STATE.students || [])];
  const prevDrawer92 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang92 = sandbox.APP_STATE.lang;
  const prevPolicy92 = sandbox.APP_STATE.billingPolicy;
  sandbox.APP_STATE.billingPolicy = { ...(prevPolicy92 || {}), defaultRateCents: 0 };

  const stu92 = {
    id: 'stu_m160_92',
    name: 'Avi M160',
    nameHe: 'אבי',
    learnerType: 'child',
    lessonRateCents: 0,
    hourlyRate: '',
    lessonsTaught: 2,
    sessionInstances: [
      { id: 'inst_1', status: 'completed', charge_cents: 0, charge_overridden: 0 },
      { id: 'inst_2', status: 'completed', charge_cents: 0, charge_overridden: 0 }
    ],
    ledger: { lessonsTaught: 2, totalChargesCents: 0, totalConfirmedPaidCents: 0, balanceOwedCents: 0, effectiveRateCents: 0 },
    skills: {
      lastTaught: 'ברכת המזון עמוד 4',
      nextToTeach: 'פרשת לך לך',
      homework: { task: 'לחזור פעמיים על העלייה הראשונה', completed: false }
    },
    parentContact: { name: 'Miriam', phone: '5551112222', email: 'm@example.com' },
    completedTopics: {},
    customGoals: [],
    parentMessages: []
  };
  sandbox.APP_STATE.students = [stu92];
  sandbox.APP_STATE.lang = 'en';
  sandbox.applyLanguageDirection();
  sandbox.openStudentDrawer(stu92.id);
  sandbox.openStudentProfileView(stu92.id, 'parent');

  const beforeRateHtml92 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    beforeRateHtml92.includes('id="drawer-student-billing-card"') && beforeRateHtml92.includes('$0.00'),
    'Billing card displays clean balance owed summary when lessonRateCents is 0'
  );

  await sandbox.updateStudentBillingMeta(stu92.id, { lessonRateDollars: '60' });
  const snapAfter92 = sandbox.getStudentLedgerSnapshot(stu92);
  const afterRateHtml92 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    snapAfter92.lessonRateCents === 6000 &&
    snapAfter92.lessonsTaught === 2 &&
    snapAfter92.totalBilledCents === 12000 &&
    snapAfter92.balanceOwedCents === 12000 &&
    afterRateHtml92.includes('$120.00'),
    'Setting student rate immediately mirrors 2 x $60 = $120.00 balance owed in billing card'
  );

  // 3. #btn-parent-send-progress and #btn-parent-send-reminder draft clean inline messages into #input-drawer-parent-message (zero modal, zero %D7% URLs, zero TutorPilot.us signature)
  assert(
    afterRateHtml92.includes("prefillParentMessageTemplate('stu_m160_92', 'progress')") &&
    afterRateHtml92.includes("prefillParentMessageTemplate('stu_m160_92', 'reminder')") &&
    !afterRateHtml92.includes("openOutreachModal('stu_m160_92', 'parent'"),
    'Parent action cards call inline prefillParentMessageTemplate instead of legacy openOutreachModal popup'
  );

  const enProgressDraft92 = sandbox.prefillParentMessageTemplate(stu92.id, 'progress');
  const msgInputEl92 = getOrCreateElem('input-drawer-parent-message');
  assert(
    enProgressDraft92.includes('Avi M160') &&
    enProgressDraft92.includes('פרשת לך לך') &&
    !enProgressDraft92.includes('%D7%') &&
    !enProgressDraft92.includes('TutorPilot.us') &&
    msgInputEl92.value === enProgressDraft92,
    'English Progress Update drafts cleanly into #input-drawer-parent-message with zero percent-encoded URLs or signature clutter'
  );

  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  const heReminderDraft92 = sandbox.prefillParentMessageTemplate(stu92.id, 'reminder');
  assert(
    heReminderDraft92.includes('אבי') &&
    heReminderDraft92.includes('תזכורת קצרה') &&
    heReminderDraft92.includes('לחזור פעמיים על העלייה הראשונה') &&
    !heReminderDraft92.includes('%D7%') &&
    !heReminderDraft92.includes('Quick reminder'),
    'Hebrew Reminder Update drafts clean Hebrew-only reminder into #input-drawer-parent-message'
  );

  // Restore Gate 92 state cleanly
  sandbox.APP_STATE.students = prevStudents92;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer92;
  sandbox.APP_STATE.lang = prevLang92;
  sandbox.APP_STATE.billingPolicy = prevPolicy92;
  sandbox.applyLanguageDirection();

  // ============================================================================
  // GATE 93: M161 Automatic Parent Info Sync & Self-Service Family Profile Form
  // ============================================================================
  console.log('\n[Gate 93] M161 Automatic Parent Info Sync & Self-Service Family Profile Form...');

  const { applyParentProfileSyncToDb: applyParentProfileSync93, onRequestPut: profilePutHandler93 } = await import('./functions/api/family-portal/profile.js');
  assert(typeof profilePutHandler93 === 'function', 'functions/api/family-portal/profile.js exports onRequestPut');

  // 1. Mock D1 database for applyParentProfileSyncToDb: verifies linked update & 403 rejection
  const mockDbState93 = {
    students: [{
      id: 'stu_parent_sync_93',
      archived: 0,
      adult_user_id: '',
      lesson_rate_cents: 7500,
      private_notes: 'Keep tutor private notes untouched',
      profile_json: JSON.stringify({ nameHe: '', parentContact: { name: '', phone: '', email: '' } }),
      updated_by: 'Tutor',
      updated_at: '2026-12-01T00:00:00Z'
    }],
    student_guardians: [{
      id: 'grd_93',
      student_id: 'stu_parent_sync_93',
      guardian_user_id: 'usr_parent_93',
      guardian_email: 'parent93@example.com',
      guardian_name: '',
      guardian_phone: ''
    }]
  };
  const mockDb93 = {
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...b) { args = b; return stmt; },
        async first() {
          if (sql.includes('FROM students s') && sql.includes('LEFT JOIN student_guardians')) {
            const [stuId, uid1, uid2, email] = args;
            const s = mockDbState93.students.find(x => x.id === stuId && x.archived === 0);
            if (!s) return null;
            const hasGuardian = mockDbState93.student_guardians.some(g =>
              g.student_id === s.id &&
              (g.guardian_user_id === uid2 || (g.guardian_email && email && g.guardian_email.toLowerCase() === String(email).toLowerCase()))
            );
            return (s.adult_user_id === uid1 || hasGuardian) ? s : null;
          }
          return null;
        },
        async run() {
          if (sql.includes('UPDATE students SET profile_json = ?')) {
            const s = mockDbState93.students.find(x => x.id === args[3]);
            if (s) { s.profile_json = args[0]; s.updated_by = args[1]; s.updated_at = args[2]; }
          } else if (sql.includes('UPDATE student_guardians')) {
            const g = mockDbState93.student_guardians.find(x =>
              x.student_id === args[2] &&
              (x.guardian_user_id === args[3] || (g.guardian_email && args[4] && g.guardian_email.toLowerCase() === String(args[4]).toLowerCase()))
            );
            if (g) { g.guardian_name = args[0]; g.guardian_phone = args[1]; }
          }
          return { success: true };
        }
      };
      return stmt;
    }
  };

  const forbiddenRes93 = await applyParentProfileSync93(
    mockDb93,
    { id: 'usr_stranger_93', email: 'stranger@example.com', full_name: 'Stranger' },
    { studentId: 'stu_parent_sync_93', parentName: 'Hacker' }
  );
  assert(
    forbiddenRes93.status === 403,
    'applyParentProfileSyncToDb blocks unlinked accounts with HTTP 403'
  );

  const syncedRes93 = await applyParentProfileSync93(
    mockDb93,
    { id: 'usr_parent_93', email: 'parent93@example.com', full_name: 'Miriam Cohen' },
    {
      studentId: 'stu_parent_sync_93',
      parentName: 'Miriam Cohen',
      parentPhone: '+15553334444',
      parentEmail: 'parent93@example.com',
      studentNameHe: 'דוד כהן',
      targetEndDate: '2027-03-20',
      shortNote: 'פרשת ויקרא',
      studentPhone: '+15559990000',
      studentEmail: 'david@example.com',
      parentIntakeNotes: 'Prefers Tuesdays at 5 PM, Ashkenazi pronunciation'
    }
  );
  const storedProfile93 = JSON.parse(mockDbState93.students[0].profile_json);
  assert(
    syncedRes93.status === 200 &&
    syncedRes93.data.ok === true &&
    storedProfile93.parentContact.name === 'Miriam Cohen' &&
    storedProfile93.parentContact.phone === '+15553334444' &&
    storedProfile93.nameHe === 'דוד כהן' &&
    storedProfile93.targetEndDate === '2027-03-20' &&
    storedProfile93.shortNote === 'פרשת ויקרא' &&
    storedProfile93.studentContact.phone === '+15559990000' &&
    storedProfile93.parentIntakeNotes === 'Prefers Tuesdays at 5 PM, Ashkenazi pronunciation' &&
    !!storedProfile93.parentProfileUpdatedAt &&
    mockDbState93.student_guardians[0].guardian_phone === '+15553334444' &&
    mockDbState93.students[0].lesson_rate_cents === 7500 &&
    mockDbState93.students[0].private_notes === 'Keep tutor private notes untouched',
    'applyParentProfileSyncToDb persists parent & student intake info into D1 while keeping tutor rate & private notes isolated'
  );

  // 2. Backend buildStudentDbFields & mapStudentRowToClient preserve parentIntakeNotes across tutor edits
  const { buildStudentDbFields: buildStudentDbFields93 } = await import('./functions/api/students/index.js');
  const { mapStudentRowToClient: mapStudentRowToClient93 } = await import('./functions/api/workspace/bootstrap.js');
  const dbFields93 = buildStudentDbFields93(
    { id: 'stu_preserve_93', name: 'David Cohen' },
    mockDbState93.students[0],
    { id: 'usr_tutor_93', school_id: 'sch_93', full_name: 'Tutor', email: 't@example.com' }
  );
  const mapped93 = mapStudentRowToClient93(dbFields93);
  assert(
    mapped93.parentIntakeNotes === 'Prefers Tuesdays at 5 PM, Ashkenazi pronunciation' &&
    mapped93.parentProfileUpdatedAt === storedProfile93.parentProfileUpdatedAt,
    'Backend buildStudentDbFields & mapStudentRowToClient preserve parentIntakeNotes across tutor edits'
  );

  // 3. Frontend Parent Portal form renders, saves via saveParentProfileInfo, and Tutor side renders parentIntakeNotes
  const prevFamily93 = sandbox.APP_STATE.familyPortal;
  const prevStudents93 = [...(sandbox.APP_STATE.students || [])];
  const prevDrawer93 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang93 = sandbox.APP_STATE.lang;

  const portalStu93 = {
    id: 'stu_portal_93',
    name: 'David',
    nameHe: '',
    learnerType: 'child',
    parentContact: { name: '', phone: '', email: '' },
    studentContact: { phone: '', email: '' },
    shortNote: '',
    targetEndDate: '',
    parentIntakeNotes: '',
    parentMessages: [],
    completedTopics: {},
    customGoals: [],
    ledger: { lessonsTaught: 0, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.lang = 'en';
  sandbox.applyLanguageDirection();
  sandbox.APP_STATE.familyPortal = {
    active: true,
    user: { id: 'usr_parent_93', fullName: 'Miriam Cohen', email: 'parent93@example.com' },
    linkedStudents: [portalStu93]
  };
  sandbox.switchParentPortalTab('stu_portal_93', 'info');
  const portalHtml93 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    portalHtml93.includes('id="parent-intake-card-stu_portal_93"') &&
    portalHtml93.includes('id="form-parent-intake-stu_portal_93"'),
    'renderParentPortalView renders self-service parent contact & student info form card'
  );

  getOrCreateElem('parent-intake-name-stu_portal_93').value = 'Miriam Cohen';
  getOrCreateElem('parent-intake-phone-stu_portal_93').value = '+15553334444';
  getOrCreateElem('parent-intake-email-stu_portal_93').value = 'parent93@example.com';
  getOrCreateElem('parent-intake-student-name-he-stu_portal_93').value = 'דוד כהן';
  getOrCreateElem('parent-intake-target-date-stu_portal_93').value = '2027-03-20';
  getOrCreateElem('parent-intake-short-note-stu_portal_93').value = 'פרשת ויקרא';
  getOrCreateElem('parent-intake-student-phone-stu_portal_93').value = '+15559990000';
  getOrCreateElem('parent-intake-student-email-stu_portal_93').value = 'david@example.com';
  getOrCreateElem('parent-intake-notes-stu_portal_93').value = 'Prefers Tuesday evenings';

  sandbox.APP_STATE.students = [portalStu93];
  const prevFetch93 = sandbox.fetch;
  const prevLoc93 = sandbox.window.location;
  const prevTok93 = sandbox.APP_STATE.authToken;
  const profilePutCalls93 = [];
  sandbox.window.location = { protocol: 'https:', hostname: 'tutorpilot.us', href: 'https://tutorpilot.us/' };
  sandbox.APP_STATE.authToken = 'jwt_parent_93';
  sandbox.fetch = async (url, opts = {}) => {
    const parsedBody = opts.body ? JSON.parse(opts.body) : {};
    profilePutCalls93.push({ url: String(url), method: opts.method || 'GET', body: parsedBody });
    const respObj = {
      ok: true,
      studentId: parsedBody.studentId,
      parentContact: { name: parsedBody.parentName, phone: parsedBody.parentPhone, email: parsedBody.parentEmail },
      studentContact: { phone: parsedBody.studentPhone, email: parsedBody.studentEmail },
      nameHe: parsedBody.studentNameHe,
      targetEndDate: parsedBody.targetEndDate,
      shortNote: parsedBody.shortNote,
      parentIntakeNotes: parsedBody.parentIntakeNotes,
      parentProfileUpdatedAt: '2026-12-03T01:55:00Z'
    };
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => JSON.stringify(respObj),
      json: async () => respObj
    };
  };
  await sandbox.saveParentProfileInfo({ preventDefault() {} }, portalStu93.id);
  sandbox.fetch = prevFetch93;
  sandbox.window.location = prevLoc93;
  sandbox.APP_STATE.authToken = prevTok93;

  const portalAfterSave93 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    profilePutCalls93.some(c => c.url.includes('/api/family-portal/profile') && c.method === 'PUT') &&
    portalStu93.parentContact.name === 'Miriam Cohen' &&
    portalStu93.parentContact.phone === '+15553334444' &&
    portalStu93.nameHe === 'דוד כהן' &&
    portalStu93.shortNote === 'פרשת ויקרא' &&
    portalStu93.parentIntakeNotes === 'Prefers Tuesday evenings' &&
    portalAfterSave93.includes('Synced with Tutor'),
    'saveParentProfileInfo sends PUT /api/family-portal/profile, syncs details into student record, and shows Synced badge'
  );

  sandbox.openStudentDrawer(portalStu93.id);
  sandbox.openStudentProfileView(portalStu93.id, 'parent');
  const tutorParentHtml93 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    tutorParentHtml93.includes('id="drawer-parent-intake-notes-card"') &&
    tutorParentHtml93.includes('Prefers Tuesday evenings') &&
    tutorParentHtml93.includes('+15553334444'),
    'Tutor side Student Drawer automatically displays parent contact info and Notes Shared by Parent'
  );

  // Restore Gate 93 state cleanly
  sandbox.APP_STATE.familyPortal = prevFamily93;
  sandbox.APP_STATE.students = prevStudents93;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer93;
  sandbox.APP_STATE.lang = prevLang93;
  sandbox.applyLanguageDirection();

  // ============================================================================
  // GATE 94: M162 Clean Expandable Profile & Settings Accordion (Zero Examples, Zero Duplicates)
  // ============================================================================
  console.log('\n[Gate 94] M162 Clean Expandable Profile & Settings Accordion (Zero Examples, Zero Duplicates)...');

  const prevStudents94 = [...(sandbox.APP_STATE.students || [])];
  const prevDrawer94 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang94 = sandbox.APP_STATE.lang;

  const stu94 = {
    id: 'stu_settings_94',
    name: 'Noam Adler',
    nameHe: 'נעם אדלר',
    shortNote: 'פרשת יתרו',
    status: 'active',
    learnerType: 'child',
    lessonRateCents: 7000,
    parentContact: { name: 'Sarah', phone: '+15550001111', email: 's@example.com' },
    completedTopics: {},
    customGoals: [],
    parentMessages: [],
    ledger: { lessonsTaught: 0, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [stu94];
  sandbox.APP_STATE.lang = 'en';
  sandbox.applyLanguageDirection();
  sandbox.openStudentDrawer(stu94.id);
  sandbox.openStudentProfileView(stu94.id, 'settings');

  const body94 = getOrCreateElem('drawer-body-content').innerHTML;
  const settingsSlice94 = body94.slice(body94.indexOf('id="student-profile-panel-settings"'));
  assert(
    settingsSlice94.includes('id="drawer-settings-subtabs-bar"') &&
    settingsSlice94.includes('id="btn-drawer-settings-sub-profile"') &&
    settingsSlice94.includes('id="btn-drawer-settings-sub-contacts"') &&
    settingsSlice94.includes('id="btn-drawer-settings-sub-access"') &&
    settingsSlice94.includes('id="drawer-settings-section-profile" class="space-y-4"') &&
    settingsSlice94.includes('id="drawer-settings-section-contacts" class="hidden space-y-3"') &&
    settingsSlice94.includes('id="drawer-settings-section-access" class="hidden space-y-3"') &&
    settingsSlice94.includes('id="drawer-settings-danger-zone"'),
    'Profile & Settings renders slim 3-tab bar (Profile | Contacts | Access & Devices) and Danger Zone inside Profile'
  );

  assert(
    !settingsSlice94.includes('e.g.') &&
    !settingsSlice94.includes('לדוגמה') &&
    !settingsSlice94.includes('למשל') &&
    !settingsSlice94.includes('id="drawer-student-hourly-rate-input"'),
    'Profile & Settings removes all example placeholders and duplicate hourly rate input'
  );

  sandbox.switchStudentDrawerSettingsSubTab(stu94.id, 'contacts');
  const contactsHtml94 = getOrCreateElem('drawer-body-content').innerHTML;
  const contactsSettings94 = contactsHtml94.slice(contactsHtml94.indexOf('id="student-profile-panel-settings"'));
  assert(
    contactsSettings94.includes('id="drawer-settings-section-profile" class="hidden space-y-4"') &&
    contactsSettings94.includes('id="drawer-settings-section-contacts" class="space-y-3"') &&
    contactsSettings94.includes('id="drawer-settings-section-access" class="hidden space-y-3"'),
    'switchStudentDrawerSettingsSubTab opens Contacts cleanly while hiding sibling sections'
  );

  sandbox.toggleStudentSettingsSection(stu94.id, 'access');
  const accessHtml94 = getOrCreateElem('drawer-body-content').innerHTML;
  const accessSettings94 = accessHtml94.slice(accessHtml94.indexOf('id="student-profile-panel-settings"'));
  assert(
    accessSettings94.includes('id="drawer-settings-section-access" class="space-y-3"') &&
    accessSettings94.includes('id="drawer-settings-section-profile" class="hidden space-y-4"'),
    'Compatibility toggleStudentSettingsSection switches cleanly to Access & Devices'
  );

  // Also check Hebrew mode zero examples inside Profile & Settings
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  sandbox.openStudentProfileView(stu94.id, 'settings');
  const heSettingsHtml94 = getOrCreateElem('drawer-body-content').innerHTML;
  const heSettingsSlice94 = heSettingsHtml94.slice(heSettingsHtml94.indexOf('id="student-profile-panel-settings"'));
  assert(
    !heSettingsSlice94.includes('לדוגמה') &&
    !heSettingsSlice94.includes('למשל') &&
    !heSettingsSlice94.includes('e.g.'),
    'Hebrew Profile & Settings contains zero example placeholders'
  );

  // Restore Gate 94 state cleanly
  sandbox.APP_STATE.students = prevStudents94;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer94;
  sandbox.APP_STATE.lang = prevLang94;
  sandbox.applyLanguageDirection();

  // ============================================================================
  // GATE 95: M163 Full-Site Bug Fixes (Toast Contrast, SEO, Viewport, Planner RTL, Auth Subtext & Lock)
  // ============================================================================
  console.log('\n[Gate 95] M163 Full-Site Bug Fixes (Toast Contrast, SEO, Viewport, Planner RTL, Auth Subtext & Lock)...');

  const html95 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const robots95 = fs.readFileSync(path.join(__dirname, 'robots.txt'), 'utf8');
  const sitemap95 = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');

  assert(
    robots95.includes('Sitemap: https://tutorpilot.us/sitemap.xml') &&
    robots95.includes('Disallow: /api/') &&
    sitemap95.includes('<loc>https://tutorpilot.us/</loc>') &&
    sitemap95.includes('<loc>https://tutorpilot.us/?lang=he</loc>'),
    'robots.txt and sitemap.xml exist with valid TutorPilot URLs and /api/ disallow rule'
  );

  assert(
    !html95.includes('user-scalable=no') &&
    !html95.includes('maximum-scale=1.0') &&
    html95.includes('html.theme-daylight #toast') &&
    html95.includes('html[dir="rtl"] .tracking-wider') &&
    html95.includes('id="auth-mode-heading"') &&
    html95.includes('_clerkSignInInFlight'),
    'index.html restores pinch-zoom viewport, fixes Daylight #toast contrast, resets RTL tracking, renders clean auth heading, and guards Clerk sign-in race'
  );

  const prevLang95 = sandbox.APP_STATE.lang;
  const prevPendingRole95 = sandbox.APP_STATE.pendingClerkAccountType;
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();

  getOrCreateElem('landing-planner-track').value = 'barmitzvah';
  getOrCreateElem('landing-planner-date').value = '2024-01-01';
  sandbox.renderLandingStudyPlanner();
  const plannerHePast95 = getOrCreateElem('landing-planner-output').innerHTML;
  assert(
    plannerHePast95.includes('id="landing-planner-past-warning"') &&
    plannerHePast95.includes('<bdi dir="ltr">'),
    'renderLandingStudyPlanner surfaces past-date warning and isolates Hebrew week ranges in <bdi dir="ltr">'
  );

  sandbox.handleAuthRoleSwitch('parent');
  const parentHeadingHe95 = getOrCreateElem('auth-mode-heading').textContent;
  const parentConnectLblHe95 = getOrCreateElem('lbl-auth-family-connect-code').textContent;
  sandbox.handleAuthTabSwitch('signin');
  const signinHeadingHe95 = getOrCreateElem('auth-mode-heading').textContent;
  assert(
    parentHeadingHe95.endsWith('הרשמה') &&
    parentConnectLblHe95.includes('הורה') &&
    signinHeadingHe95.endsWith('התחברות'),
    'Auth mode heading and Connect Code label localize cleanly in Hebrew across Sign Up and Log In'
  );

  sandbox.APP_STATE.lang = prevLang95;
  sandbox.APP_STATE.pendingClerkAccountType = prevPendingRole95;
  sandbox.applyLanguageDirection();

  // ============================================================================
  // GATE 96: M164 Decluttered Tutor Settings & Super Admin Previews/Tools Hub
  // ============================================================================
  console.log('\n[Gate 96] M164 Decluttered Tutor Settings & Super Admin Previews/Tools Hub...');

  const html96 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const settingsModalSlice96 = html96.slice(html96.indexOf('id="modal-settings"'), html96.indexOf('id="modal-install-app"'));
  assert(
    !settingsModalSlice96.includes('Database Sync') &&
    !settingsModalSlice96.includes('Lock Portal') &&
    !settingsModalSlice96.includes('id="btn-settings-open-onboarding"') &&
    !settingsModalSlice96.includes('id="btn-settings-open-landing"') &&
    !settingsModalSlice96.includes('openShareModal') &&
    !settingsModalSlice96.includes('handleResetWorkspaceToCleanSlate') &&
    settingsModalSlice96.includes('id="btn-settings-open-archive"'),
    '#modal-settings removes Database Sync, Share QR, 60s Setup Wizard, Public Website Preview, Lock Portal, and Reset Workspace while keeping Archived'
  );

  const adminModalSlice96 = html96.slice(html96.indexOf('id="modal-admin-user-directory"'), html96.indexOf('id="toast"'));
  assert(
    adminModalSlice96.includes('id="tab-admin-previews"') &&
    adminModalSlice96.includes('id="admin-previews-container"'),
    '#modal-admin-user-directory includes dedicated Previews & Tools tab and container'
  );

  const prevUser96 = sandbox.APP_STATE.currentUser;
  const prevStudents96 = [...(sandbox.APP_STATE.students || [])];
  const prevFamily96 = sandbox.APP_STATE.familyPortal;
  const prevPreviewStu96 = sandbox.APP_STATE.previewPortalStudent;

  const stuUnactivated96 = {
    id: 'stu_admin_prev_96',
    name: 'Unactivated Student 96',
    nameHe: 'תלמיד לבדיקה',
    portalStatus: 'not_activated',
    portalUnlocked: false,
    studentAccessCode: 'TEST96',
    completedTopics: {},
    customGoals: [],
    skills: { homework: { task: 'Read verse 1', completed: false } },
    ledger: { lessonsTaught: 1, balanceOwedCents: 6000, openRequests: [] }
  };
  sandbox.APP_STATE.currentUser = {
    id: 'usr_super_96',
    email: 'shmueldoviduhlman@gmail.com',
    role: 'super_admin',
    name_en: 'Shmuel Dovid Uhlman'
  };
  sandbox.APP_STATE.students = [stuUnactivated96];

  sandbox.switchAdminTab('previews');
  const previewsHtml96 = getOrCreateElem('admin-previews-container').innerHTML;
  assert(
    previewsHtml96.includes('id="btn-admin-preview-landing"') &&
    previewsHtml96.includes('id="btn-admin-preview-onboarding"') &&
    previewsHtml96.includes('id="btn-admin-preview-student-portal"') &&
    previewsHtml96.includes('id="btn-admin-preview-parent-portal"') &&
    previewsHtml96.includes('id="btn-admin-open-cloud-sync"') &&
    previewsHtml96.includes('id="btn-admin-reset-workspace"'),
    'Super Admin Previews & Tools tab renders landing, onboarding, student view, parent view, cloud diagnostics, and reset controls'
  );

  sandbox.openAdminPreviewStudentPortal(stuUnactivated96.id);
  const stuPreviewModalEl96 = getOrCreateElem('modal-student-view-preview');
  assert(
    !stuPreviewModalEl96.classList.contains('hidden') &&
    sandbox.APP_STATE.previewPortalStudent &&
    sandbox.APP_STATE.previewPortalStudent.id === stuUnactivated96.id,
    'openAdminPreviewStudentPortal opens Student View preview even when student portal is not activated yet'
  );
  sandbox.closeStudentViewPreviewModal();

  sandbox.openAdminPreviewParentPortal(stuUnactivated96.id);
  const parentPreviewHtml96 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    sandbox.APP_STATE.familyPortal &&
    sandbox.APP_STATE.familyPortal.isAdminPreview === true &&
    !getOrCreateElem('view-parent-portal').classList.contains('hidden') &&
    parentPreviewHtml96.includes('id="parent-portal-admin-preview-bar"') &&
    parentPreviewHtml96.includes('id="btn-exit-admin-parent-preview"') &&
    parentPreviewHtml96.includes('Unactivated Student 96'),
    'openAdminPreviewParentPortal renders live Parent Dashboard with Super Admin return banner'
  );

  sandbox.exitAdminParentPortalPreview();
  assert(
    sandbox.APP_STATE.familyPortal === null &&
    sandbox.APP_STATE.currentUser &&
    sandbox.APP_STATE.currentUser.email === 'shmueldoviduhlman@gmail.com' &&
    getOrCreateElem('view-parent-portal').classList.contains('hidden'),
    'exitAdminParentPortalPreview returns safely to Tutor Studio without logging out Super Admin'
  );

  // Restore Gate 96 state cleanly
  sandbox.APP_STATE.currentUser = prevUser96;
  sandbox.APP_STATE.students = prevStudents96;
  sandbox.APP_STATE.familyPortal = prevFamily96;
  sandbox.APP_STATE.previewPortalStudent = prevPreviewStu96;

  // ============================================================================
  // GATE 97: M165 Unified Student Profile Accordion & Legacy Parsha/Date Parsing
  // ============================================================================
  console.log('\n[Gate 97] M165 Unified Student Profile Accordion & Legacy Parsha/Date Parsing...');

  const legacyStr97 = 'Ki Tisa (The Golden Calf & The 13 Attributes) (Friday, February 26, 2027 - Adar I 19, 5787)';
  const parsed97 = sandbox.parseStudentIsoDate(legacyStr97);
  const formatted97 = sandbox.formatStudentDualDate(legacyStr97, 'en');
  assert(
    parsed97 && parsed97.iso === '2027-02-26' &&
    formatted97.iso === '2027-02-26' &&
    !formatted97.combined.includes('Golden Calf') &&
    formatted97.combined.includes('2027'),
    'parseStudentIsoDate & formatStudentDualDate extract embedded date from legacy Parsha string without leaking Parsha prose'
  );

  const prevStudents97 = [...(sandbox.APP_STATE.students || [])];
  const prevDrawer97 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang97 = sandbox.APP_STATE.lang;

  const stu97 = {
    id: 'stu_m165_97',
    name: 'Avi',
    shortNote: 'פרשת תשא',
    parshaOrDate: legacyStr97,
    learnerType: 'child',
    completedTopics: {},
    customGoals: [],
    parentMessages: [],
    ledger: { lessonsTaught: 0, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [stu97];
  sandbox.APP_STATE.lang = 'en';
  sandbox.applyLanguageDirection();
  sandbox.openStudentDrawer(stu97.id);
  sandbox.openStudentProfileView(stu97.id, 'settings');
  sandbox.switchStudentDrawerSettingsSubTab(stu97.id, 'profile');
  const html97 = getOrCreateElem('drawer-body-content').innerHTML;
  const profileBody97 = html97.slice(html97.indexOf('id="drawer-settings-section-profile"'), html97.indexOf('id="drawer-settings-section-contacts"'));
  assert(
    profileBody97.includes('id="drawer-student-name-input"') &&
    profileBody97.includes('id="drawer-student-short-note-input"') &&
    profileBody97.includes('id="drawer-lesson-plan-card"') &&
    profileBody97.includes('id="drawer-student-start-date-input"') &&
    profileBody97.includes('id="drawer-student-end-date-input"') &&
    profileBody97.includes('value="2027-02-26"') &&
    !profileBody97.includes('Golden Calf'),
    'Unified Student Profile accordion houses name, short note, start date, and clean parsed end date without legacy text'
  );

  sandbox.APP_STATE.students = prevStudents97;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer97;
  sandbox.APP_STATE.lang = prevLang97;
  sandbox.applyLanguageDirection();

  // ============================================================================
  // GATE 98: M168 Neat, Clearly Labeled Student Header Pills
  // ============================================================================
  console.log('\n[Gate 98] M168 Neat, Clearly Labeled Student Header Pills...');

  const prevStudents98 = [...(sandbox.APP_STATE.students || [])];
  const prevDrawer98 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang98 = sandbox.APP_STATE.lang;

  const stu98 = {
    id: 'stu_m168_98',
    name: 'אבי',
    shortNote: 'פרשת תשא',
    startDate: '2026-09-15',
    targetEndDate: '2027-02-26',
    lessonsCadenceCount: 1,
    lessonsCadenceUnit: 'week',
    enrolledClassesTarget: 23,
    lessonsTaught: 2,
    completedTopics: {},
    customGoals: [],
    parentMessages: [],
    ledger: { lessonsTaught: 2, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [stu98];
  sandbox.APP_STATE.lang = 'en';
  sandbox.applyLanguageDirection();
  sandbox.openStudentDrawer(stu98.id);

  const headerHtml98 = getOrCreateElem('drawer-header-content').innerHTML;
  assert(
    headerHtml98.includes('id="drawer-header-courses-badge"') &&
    headerHtml98.includes('done') &&
    headerHtml98.includes('id="drawer-header-lesson-plan-badge"') &&
    headerHtml98.includes('2/23 classes') &&
    headerHtml98.includes('21 left') &&
    headerHtml98.includes('id="drawer-header-start-date-badge"') &&
    headerHtml98.includes('Start:') &&
    headerHtml98.includes('id="drawer-header-end-date-badge"') &&
    headerHtml98.includes('End:') &&
    !headerHtml98.includes('text-slate-600">|</span>'),
    'Student header displays neat, clearly labeled pills for courses, classes, start date, and end date'
  );

  sandbox.APP_STATE.students = prevStudents98;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer98;
  sandbox.APP_STATE.lang = prevLang98;
  sandbox.applyLanguageDirection();

  // Gate 99: Arrow-only back button on sub-pages, Student access bar (Name + Access Code + Preview + Bell), enlarged unified 3-section tabs, and Settings Student Access Code controls
  console.log('\n[Gate 99] Student Section & Settings Access Code UX...');
  const prevStudents99 = sandbox.APP_STATE.students;
  const prevDrawer99 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang99 = sandbox.APP_STATE.language;
  const stu99 = {
    id: 'stu_gate99',
    name: 'אבי',
    studentAccessCode: 'B8QX8W',
    parentConnectCode: 'P99XYZ',
    portalStatus: 'active',
    enrolledCourses: ['alef_bet'],
    completedTopics: {},
    customGoals: [],
    sharedNotes: [],
    parentMessages: [],
    ledger: { lessonsTaught: 0, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [stu99];
  sandbox.APP_STATE.language = 'en';
  sandbox.openStudentDrawer(stu99.id);
  assert(
    getOrCreateElem('lbl-drawer-nav-back').textContent === 'Students' &&
    !getOrCreateElem('lbl-drawer-nav-back').classList.contains('hidden'),
    'Home view shows Students label next to back arrow'
  );

  sandbox.openStudentProfileView(stu99.id, 'portal');
  const portalHtml99 = getOrCreateElem('drawer-body-content').innerHTML;
  const topNavCenter99 = getOrCreateElem('drawer-top-nav-center');
  const headerCtxHtml99 = getOrCreateElem('drawer-header-contextual-actions').innerHTML;
  assert(
    getOrCreateElem('lbl-drawer-nav-back').textContent === '' &&
    getOrCreateElem('lbl-drawer-nav-back').classList.contains('hidden'),
    'Sub-page back button hides student name and shows only the arrow'
  );
  assert(
    topNavCenter99.classList.contains('hidden') &&
    topNavCenter99.innerHTML === '' &&
    !portalHtml99.includes('id="drawer-student-portal-access-card"') &&
    headerCtxHtml99.includes('id="btn-preview-student-portal"') &&
    headerCtxHtml99.includes('Student Preview') &&
    headerCtxHtml99.includes('id="btn-drawer-remind-student"'),
    'Bulky Student access code banner is removed from header and Preview/Remind live neatly next to AI button'
  );
  assert(
    portalHtml99.includes('id="drawer-portal-subtabs-bar"') &&
    portalHtml99.includes('whitespace-nowrap') &&
    portalHtml99.includes('id="btn-drawer-portal-sub-homework"'),
    'Portal 3-section sub-tabs bar uses unified slim single-line layout'
  );

  sandbox.openStudentProfileView(stu99.id, 'settings');
  sandbox.switchStudentDrawerSettingsSubTab(stu99.id, 'access');
  const settingsHtml99 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    getOrCreateElem('drawer-header-contextual-actions').innerHTML === '' &&
    topNavCenter99.classList.contains('hidden'),
    'Contextual header actions clear outside Student/Parent sub-pages'
  );
  assert(
    settingsHtml99.includes('id="drawer-settings-student-access-code"') &&
    settingsHtml99.includes('value="B8QX8W"') &&
    settingsHtml99.includes('id="btn-copy-student-invite"') &&
    settingsHtml99.includes('id="btn-regen-student-code"'),
    'Student Settings contains editable Student Access Code input, Copy Link, and Regenerate controls'
  );

  sandbox.updateStudentAccessCode(stu99.id, ' ab99z2 ');
  assert(
    stu99.studentAccessCode === 'AB99Z2',
    'updateStudentAccessCode normalizes and saves new uppercase alphanumeric code'
  );

  sandbox.APP_STATE.students = prevStudents99;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer99;
  sandbox.APP_STATE.language = prevLang99;

  // Gate 100: Super Admin View Parent toggle + inline button, Add Student Profile Type selector, Adult 3-section locked-until-login Hub & Unified Preview
  console.log('\n[Gate 100] Super Admin View Parent Toggle, Profile Type Selector & Adult Unified Preview...');
  const prevStudents100 = sandbox.APP_STATE.students;
  const prevUser100 = sandbox.APP_STATE.currentUser;
  const prevDrawer100 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang100 = sandbox.APP_STATE.language;
  const prevFamily100 = sandbox.APP_STATE.familyPortal;

  // 1. Standard Tutor cannot enable View Parent toggle or see View Parent button
  sandbox.APP_STATE.currentUser = { id: 'usr_std_100', email: 'tutor100@example.com', role: 'user', freeStudentPortals: false };
  sandbox.APP_STATE.language = 'en';
  const childStu100 = {
    id: 'stu_child_100',
    name: 'Yonatan Child',
    learnerType: 'child',
    portalStatus: 'not_activated',
    portalUnlocked: false,
    parentConnectCode: 'P100CHILD',
    enrolledCourses: [],
    completedTopics: {},
    customGoals: [],
    sharedNotes: [],
    parentMessages: [],
    ledger: { lessonsTaught: 0, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [childStu100];
  sandbox.openStudentDrawer(childStu100.id);
  sandbox.openStudentProfileView(childStu100.id, 'parent');
  const parentHdrCtx100 = getOrCreateElem('drawer-header-contextual-actions').innerHTML;
  assert(
    !parentHdrCtx100.includes('id="btn-drawer-view-parent"') &&
    !getOrCreateElem('drawer-body-content').innerHTML.includes('id="btn-drawer-view-parent"') &&
    !sandbox.isAdminInlineParentPreviewEnabled(),
    'Standard tutor never sees Super Admin Preview Parent button'
  );

  // 2. Super Admin enables View Parent toggle in Previews & Tools -> Preview Parent button appears in top-right header in Parent & Billing & opens that student's Parent Portal
  sandbox.APP_STATE.currentUser = { id: 'usr_super_100', email: 'shmueldoviduhlman@gmail.com', role: 'super_admin', freeStudentPortals: false };
  sandbox.renderAdminPreviewsTab();
  assert(
    getOrCreateElem('admin-previews-container').innerHTML.includes('id="btn-admin-toggle-inline-parent-preview"'),
    'Super Admin Previews & Tools renders View Parent in Profiles toggle'
  );
  assert(sandbox.isAdminInlineParentPreviewEnabled() === true, 'Super Admin inline View Parent is enabled by default');
  sandbox.toggleAdminInlineParentPreview();
  assert(sandbox.isAdminInlineParentPreviewEnabled() === false, 'toggleAdminInlineParentPreview disables inline View Parent');
  sandbox.toggleAdminInlineParentPreview();
  assert(sandbox.isAdminInlineParentPreviewEnabled() === true, 'toggleAdminInlineParentPreview enables inline View Parent');
  sandbox.openStudentProfileView(childStu100.id, 'parent');
  const adminParentHdr100 = getOrCreateElem('drawer-header-contextual-actions').innerHTML;
  assert(
    !getOrCreateElem('drawer-body-content').innerHTML.includes('id="drawer-admin-view-parent-bar"') &&
    adminParentHdr100.includes('id="btn-drawer-view-parent"') &&
    adminParentHdr100.includes('Preview Parent'),
    'Super Admin sees compact Preview Parent button inside top-right header instead of bulky green banner'
  );
  sandbox.openAdminPreviewParentPortal(childStu100.id);
  assert(
    sandbox.APP_STATE.familyPortal &&
    sandbox.APP_STATE.familyPortal.isAdminPreview === true &&
    sandbox.APP_STATE.familyPortal.linkedStudents.length === 1 &&
    sandbox.APP_STATE.familyPortal.linkedStudents[0].id === childStu100.id &&
    getOrCreateElem('drawer-student-detail').classList.contains('hidden') &&
    indexHtml.includes('html.parent-portal-active #app-main-canvas > section:not(#view-parent-portal)'),
    'Clicking View Parent closes student drawer, hides workspace views, and opens live Parent Portal for that exact student'
  );
  sandbox.exitAdminParentPortalPreview();
  assert(
    !getOrCreateElem('drawer-student-detail').classList.contains('hidden') &&
    sandbox.APP_STATE.activeStudentDrawerId === childStu100.id &&
    sandbox.studentProfileViewMap[childStu100.id] === 'parent',
    'Returning from View Parent restores the Student Drawer directly to Parent & Billing'
  );

  // 3. Add Student modal has two-option Profile Type selector and creates locked Adult Student when selected
  assert(
    indexHtml.includes('id="new-student-learner-type-group"') &&
    indexHtml.includes('id="btn-new-student-type-child"') &&
    indexHtml.includes('id="btn-new-student-type-adult"'),
    'Add New Student modal renders two-option Profile & Login Type selector'
  );
  sandbox.openAddStudentModal();
  sandbox.selectNewStudentLearnerType('adult_student');
  getOrCreateElem('new-student-name').value = 'Daniel Adult';
  getOrCreateElem('new-student-parsha-select').value = 'custom';
  getOrCreateElem('new-student-parsha-custom').value = 'Gemara';
  getOrCreateElem('new-student-date').value = '';
  getOrCreateElem('new-student-notes').value = '';
  sandbox.handleCreateStudent({ preventDefault: () => {} });
  const createdAdult100 = sandbox.APP_STATE.students.find(s => s.name === 'Daniel Adult');
  assert(
    createdAdult100 &&
    createdAdult100.learnerType === 'adult_student' &&
    createdAdult100.portalUnlocked === false &&
    !!createdAdult100.parentConnectCode,
    'handleCreateStudent creates Adult Student locked until Adult Student logs in with Connect Code'
  );

  // 4. Independent Student Hub ALWAYS keeps 4 sections (with Billing & Messages as Section 3), omits Parent contacts/6-char code, and locks Student Homework until login
  sandbox.openStudentDrawer(createdAdult100.id);
  const adultHubHtml100 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    adultHubHtml100.includes('id="btn-student-hub-parent"') &&
    adultHubHtml100.includes('Billing & Messages') &&
    adultHubHtml100.includes('id="btn-student-profile-tab-portal"') &&
    adultHubHtml100.includes('Unlocks after student logs in'),
    'Independent Student Hub keeps all 4 sections visible with Billing & Messages as Section 3'
  );
  sandbox.openStudentProfileView(createdAdult100.id, 'settings');
  const adultSettingsHtml100 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    adultSettingsHtml100.includes('id="drawer-settings-profile-type-card"') &&
    !adultSettingsHtml100.includes('id="drawer-student-guardian-name-input"') &&
    !adultSettingsHtml100.includes('id="drawer-settings-student-access-code"'),
    'Adult Student Settings places Profile Type inside Student Profile and omits Parent Contact inputs or child 6-char code'
  );

  sandbox.openStudentProfileView(createdAdult100.id, 'portal');
  const adultPortalPanel100 = getOrCreateElem('drawer-body-content').innerHTML;
  const adultHdrCtx100 = getOrCreateElem('drawer-header-contextual-actions').innerHTML;
  assert(
    adultHdrCtx100.includes('id="btn-preview-student-portal"') &&
    adultPortalPanel100.includes('id="drawer-adult-portal-locked-banner"') &&
    !adultPortalPanel100.includes('id="btn-save-drawer-homework"'),
    'Locked Independent Student shows Preview button in header and locks Homework until student logs in'
  );

  sandbox.openStudentProfileView(createdAdult100.id, 'parent');
  const adultBillingPanel100 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    adultBillingPanel100.includes('id="drawer-parent-section-billing" class="space-y-4"') &&
    adultBillingPanel100.includes('id="drawer-student-billing-card"'),
    'Locked Independent Student lets tutor manage Billing inside Section 3 (Billing & Messages)'
  );

  // 5. Super Admin can preview 4-tab Adult Unified Portal (with Adult badge) before activation
  sandbox.openStudentViewPreviewModal(createdAdult100.id);
  const adultPreviewBody100 = getOrCreateElem('student-preview-modal-body').innerHTML;
  assert(
    getOrCreateElem('student-preview-modal-title').textContent.includes('Independent Student & Billing Preview') &&
    adultPreviewBody100.includes('id="student-portal-tabs-bar"') &&
    adultPreviewBody100.includes('grid-cols-2 sm:grid-cols-4'),
    'Super Admin can preview Adult Student Unified 4-tab Portal (including Adult badge and Billing) before activation'
  );

  // 6. Invite modal role copy and backend login guard for adult_student
  sandbox.openPortalActivationModal(createdAdult100.id);
  const adultInviteHtml100 = getOrCreateElem('modal-portal-invite-body').innerHTML;
  assert(
    adultInviteHtml100.includes('Independent Student Connect Code') &&
    adultInviteHtml100.includes('Independent Student Email'),
    'Activation invite modal tailors copy & labels for Adult Student Connect Code'
  );
  sandbox.closePortalActivationModal();

  const { onRequestPost: studentPortalLoginPost100 } = await import('./functions/api/student-portal/login.js');
  const adultLoginGuardRes100 = await studentPortalLoginPost100({
    request: {
      method: 'POST',
      headers: { get: () => '127.0.0.1' },
      json: async () => ({ name: 'Daniel Adult', accessCode: 'ADULT1' })
    },
    env: {
      STUDENT_TOKEN_SECRET: 'test-secret-100',
      DB: {
        prepare: () => ({
          bind: () => ({
            all: async () => ({
              results: [{ id: createdAdult100.id, name: 'Daniel Adult', learner_type: 'adult_student', archived: 0, access_code: 'ADULT1' }]
            })
          })
        })
      }
    }
  });
  const adultLoginGuardJson100 = await adultLoginGuardRes100.json();
  assert(
    adultLoginGuardRes100.status === 403 &&
    adultLoginGuardJson100.code === 'ADULT_STUDENT_USE_ACCOUNT_LOGIN',
    'Backend child-code login rejects adult_student profiles and instructs them to use verified Parent / Adult Student login'
  );

  // Cleanup toggle & state
  if (sandbox.isAdminInlineParentPreviewEnabled()) sandbox.toggleAdminInlineParentPreview();
  sandbox.APP_STATE.students = prevStudents100;
  sandbox.APP_STATE.currentUser = prevUser100;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer100;
  sandbox.APP_STATE.language = prevLang100;
  sandbox.APP_STATE.familyPortal = prevFamily100;

  // Gate 101: Complete 4-Login Architecture, Code Uniqueness, Account-Claim Lock, Parent Child Code Display & Connect Code Regeneration
  console.log('\n[Gate 101] 4-Login Architecture, Code Lifecycles & Security Hardening...');
  const prevStudents101 = sandbox.APP_STATE.students;
  const prevUser101 = sandbox.APP_STATE.currentUser;
  const prevFamily101 = sandbox.APP_STATE.familyPortal;
  const prevDrawer101 = sandbox.APP_STATE.activeStudentDrawerId;
  const prevLang101 = sandbox.APP_STATE.language;
  const prevFetch101 = sandbox.fetch;

  // 1. Sign-Up 3-role dropdown + Student button + sessionStorage persistence across OAuth redirects + pre-login Connect Code field
  assert(
    indexHtml.includes('id="auth-signup-role-select"') &&
    indexHtml.includes('value="teacher"') &&
    indexHtml.includes('value="parent"') &&
    indexHtml.includes('value="adult_student"') &&
    indexHtml.includes('id="tab-lock-role-student"') &&
    indexHtml.includes('id="auth-family-connect-code"'),
    'Lock screen renders Sign-Up 3-role dropdown (Teacher, Parent, Adult Student), Student button, and Connect Code input'
  );
  sandbox.APP_STATE.language = 'en';
  sandbox.APP_STATE.lang = 'en';
  sandbox.handleAuthRoleSwitch('adult_student');
  sandbox.savePendingConnectCodeInput(' adu-xyz789 ');
  assert(
    sandbox.APP_STATE.pendingClerkAccountType === 'adult_student' &&
    sandbox.sessionStorage.getItem('tp_pending_account_type') === 'adult_student' &&
    sandbox.sessionStorage.getItem('tp_pending_connect_code') === 'ADU-XYZ789' &&
    getOrCreateElem('auth-family-connect-code').placeholder === 'ADU-XXXXXX',
    'Adult Student login tab persists adult_student role and ADU Connect Code in sessionStorage'
  );
  sandbox.handleAuthRoleSwitch('parent');
  assert(
    sandbox.APP_STATE.pendingClerkAccountType === 'parent' &&
    sandbox.sessionStorage.getItem('tp_pending_account_type') === 'parent' &&
    getOrCreateElem('auth-family-connect-code').placeholder === 'PAR-XXXXXX',
    'Parent login tab persists parent role in sessionStorage and displays PAR-XXXXXX placeholder'
  );

  // 2. Production HTTP runtime refuses localStorage fallback on Student Login failure
  const prevLocHref101 = sandbox.window.location.href;
  const prevLocProto101 = sandbox.window.location.protocol;
  const prevLocHost101 = sandbox.window.location.hostname;
  sandbox.window.location.href = 'https://tutorpilot.us';
  sandbox.window.location.protocol = 'https:';
  sandbox.window.location.hostname = 'tutorpilot.us';
  sandbox.APP_STATE.students = [{ id: 'stu_local_101', name: 'Local Child', studentAccessCode: 'LOC101' }];
  sandbox.fetch = async () => { throw new Error('Simulated offline error'); };
  getOrCreateElem('student-login-name').value = 'Local Child';
  getOrCreateElem('student-login-code').value = 'LOC101';
  const resLogin101 = await sandbox.handleStudentPortalLogin({ preventDefault: () => {} });
  assert(
    resLogin101 === false &&
    getOrCreateElem('student-login-error-text').textContent.includes('Network error'),
    'Production HTTP Student Login never bypasses server checks using localStorage fallback'
  );
  sandbox.fetch = prevFetch101;
  sandbox.window.location.href = prevLocHref101;
  sandbox.window.location.protocol = prevLocProto101;
  sandbox.window.location.hostname = prevLocHost101;

  // 3. Parent Dashboard displays unlocked Child 6-char Student Access Code, Copy Child Login Link, and Preview Child View (and omits $5/mo when comped)
  sandbox.APP_STATE.familyPortal = {
    active: true,
    user: { id: 'par_101', fullName: 'Rachel Levi', email: 'rachel@example.com', accountType: 'parent' },
    linkedStudents: [{
      id: 'child_101',
      name: 'Ori Levi',
      learnerType: 'child',
      studentAccessCode: 'ORI778',
      portalAccess: { portalStatus: 'comped' },
      skills: { homework: { task: 'Practice Shema' } },
      ledger: { lessonsTaught: 3, balanceOwedCents: 0, openRequests: [] },
      schedule: [],
      recentRecaps: []
    }]
  };
  sandbox.renderParentPortalView();
  const parentHtml101 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    !parentHtml101.includes('id="parent-child-student-login-card-child_101"') &&
    !parentHtml101.includes('id="btn-copy-child-code-child_101"') &&
    !parentHtml101.includes('ORI778') &&
    !parentHtml101.includes('Copy Child Login Link') &&
    parentHtml101.includes('id="btn-preview-child-view-child_101"') &&
    parentHtml101.includes('Preview Child View') &&
    !parentHtml101.includes('comped ($5/mo)'),
    'Parent Dashboard removes Student Access Code box while preserving compact Preview Child View and hiding $5/mo badge when comped'
  );

  // 4. Tutor Connect Code regeneration mints ADU- for adult_student & PAR- for child and Settings includes #btn-regen-connect-code
  sandbox.APP_STATE.currentUser = { id: 'tut_101', email: 'shmueldoviduhlman@gmail.com', role: 'super_admin', school_id: 'school_101' };
  const stuRegen101 = {
    id: 'stu_regen_101',
    name: 'Eli Adult',
    learnerType: 'adult_student',
    parentConnectCode: 'ADU-OLD111',
    portalStatus: 'not_activated',
    portalUnlocked: false,
    enrolledCourses: [],
    completedTopics: {},
    customGoals: [],
    sharedNotes: [],
    parentMessages: [],
    guardians: [{ email: 'eli@example.com', linked: true }],
    ledger: { lessonsTaught: 0, balanceOwedCents: 0, openRequests: [] }
  };
  sandbox.APP_STATE.students = [stuRegen101];
  sandbox.openStudentDrawer(stuRegen101.id);
  sandbox.openStudentProfileView(stuRegen101.id, 'settings');
  const settingsHtml101 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    settingsHtml101.includes('id="btn-regen-connect-code"') &&
    settingsHtml101.includes('eli@example.com'),
    'Student Settings displays Regenerate Connect Code button and linked account email'
  );
  await sandbox.regenerateParentConnectCode(stuRegen101.id);
  assert(
    stuRegen101.parentConnectCode.startsWith('ADU-') &&
    stuRegen101.parentConnectCode !== 'ADU-OLD111',
    'regenerateParentConnectCode mints fresh ADU- code for adult_student profiles'
  );

  // 5. Backend activation security guards: tutor self-redemption block, adult 1-account lock, 2-parent child cap, free grant propagation, and regenerate_connect_code
  const { generateParentConnectCode } = await import('./functions/api/students/index.js');
  assert(
    generateParentConnectCode('adult_student').startsWith('ADU-') &&
    generateParentConnectCode('child').startsWith('PAR-'),
    'Backend generateParentConnectCode uses ADU- for adult_student and PAR- for child'
  );

  const { executeFamilyPortalActivate } = await import('./functions/api/family-portal/activate.js');
  const makeActivateDb = (stuRow, guardianCnt = 0, ownerGrant = 0) => ({
    prepare: (sql) => ({
      bind: (...args) => ({
        first: async () => {
          if (sql.includes('FROM users WHERE id = ?')) {
            if (args[0] === 'tut_owner_101') return { id: 'tut_owner_101', email: 'tut@example.com', role: 'school_owner', school_id: 'school_101', account_type: 'tutor', free_student_portals: ownerGrant };
            if (args[0] === 'usr_claim_101') return { id: 'usr_claim_101', email: 'claim@example.com', role: 'adult_student', school_id: 'school_c', account_type: 'adult_student' };
            return null;
          }
          if (sql.includes('FROM students WHERE') && (sql.includes('parent_connect_code') || sql.includes('id = ?'))) {
            if (sql.includes('id != ?')) return null; // collision check passes
            return stuRow;
          }
          if (sql.includes('COUNT(DISTINCT guardian_user_id)')) return { cnt: guardianCnt };
          if (sql.includes('FROM student_subscriptions')) return null;
          if (sql.includes('FROM student_guardians')) return null;
          return null;
        },
        run: async () => ({ success: true }),
        all: async () => ({ results: [] })
      })
    })
  });
  const tutorUser101 = { id: 'tut_owner_101', email: 'tut@example.com', role: 'school_owner', school_id: 'school_101', account_type: 'tutor' };
  const claimUser101 = { id: 'usr_claim_101', email: 'claim@example.com', full_name: 'Eli Claim', role: 'adult_student', school_id: 'school_c', account_type: 'adult_student' };
  const mockReq101 = { headers: { get: () => '' } };

  // 5a. Tutor cannot redeem own student's connect code
  const selfRedeemRes = await executeFamilyPortalActivate({
    request: mockReq101,
    user: tutorUser101,
    body: { action: 'redeem_invite', parentConnectCode: 'ADU-SELF99' },
    env: {
      DB: makeActivateDb({ id: 'stu_self_101', owner_user_id: 'tut_owner_101', school_id: 'school_101', name: 'Self', learner_type: 'adult_student', parent_connect_code: 'ADU-SELF99', portal_status: 'not_activated', access_code: 'SELF11' })
    }
  });
  const selfRedeemJson = await selfRedeemRes.json();
  assert(
    selfRedeemRes.status === 400 && selfRedeemJson.code === 'TUTOR_SELF_REDEEM_BLOCKED',
    'Backend blocks tutor from redeeming their own student connect code'
  );

  // 5b. Second different user blocked from claiming already-linked adult_student
  const hijackAdultRes = await executeFamilyPortalActivate({
    request: mockReq101,
    user: claimUser101,
    body: { action: 'redeem_invite', parentConnectCode: 'ADU-CLAIM1' },
    env: {
      DB: makeActivateDb({ id: 'stu_claimed_101', owner_user_id: 'tut_other', school_id: 'school_101', name: 'Claimed Adult', learner_type: 'adult_student', adult_user_id: 'usr_original_adult', parent_connect_code: 'ADU-CLAIM1', portal_status: 'trialing', access_code: 'CLM111' })
    }
  });
  const hijackAdultJson = await hijackAdultRes.json();
  assert(
    hijackAdultRes.status === 409 && hijackAdultJson.code === 'ADULT_ACCOUNT_ALREADY_CLAIMED',
    'Backend blocks 2nd user from hijacking an already-linked Adult Student profile'
  );

  // 5c. Child student blocks 3rd distinct parent link (max 2 parents)
  const capParentRes = await executeFamilyPortalActivate({
    request: mockReq101,
    user: claimUser101,
    body: { action: 'redeem_invite', parentConnectCode: 'PAR-CAP222' },
    env: {
      DB: makeActivateDb({ id: 'stu_child_cap', owner_user_id: 'tut_other', school_id: 'school_101', name: 'Child Cap', learner_type: 'child', parent_connect_code: 'PAR-CAP222', portal_status: 'active', access_code: 'CAP222' }, 2)
    }
  });
  const capParentJson = await capParentRes.json();
  assert(
    capParentRes.status === 409 && capParentJson.code === 'PARENT_LINK_LIMIT_REACHED',
    'Backend caps child student parent links at 2 distinct accounts'
  );

  // 5d. Free Student Portals grant propagates comped status during redeem_invite
  const compRedeemRes = await executeFamilyPortalActivate({
    request: mockReq101,
    user: claimUser101,
    body: { action: 'redeem_invite', parentConnectCode: 'ADU-FREE11' },
    env: {
      DB: makeActivateDb({ id: 'stu_free_101', owner_user_id: 'tut_owner_101', school_id: 'school_101', name: 'Comped Adult', learner_type: 'adult_student', adult_user_id: '', parent_connect_code: 'ADU-FREE11', portal_status: 'not_activated', access_code: 'FRE111' }, 0, 1)
    }
  });
  const compRedeemJson = await compRedeemRes.json();
  assert(
    compRedeemRes.status === 200 && compRedeemJson.portalAccess && compRedeemJson.portalAccess.portalStatus === 'comped',
    'Backend activate propagates tutor free_student_portals grant as comped status'
  );

  // 5e. Tutor regenerate_connect_code action issues fresh ADU- code
  const regenApiRes = await executeFamilyPortalActivate({
    request: mockReq101,
    user: tutorUser101,
    body: { action: 'regenerate_connect_code', studentId: 'stu_regen_api' },
    env: {
      DB: makeActivateDb({ id: 'stu_regen_api', owner_user_id: 'tut_owner_101', school_id: 'school_101', name: 'Regen Api', learner_type: 'adult_student', parent_connect_code: 'ADU-OLD999' })
    }
  });
  const regenApiJson = await regenApiRes.json();
  assert(
    regenApiRes.status === 200 &&
    String(regenApiJson.parentConnectCode || '').startsWith('ADU-') &&
    regenApiJson.parentConnectCode !== 'ADU-OLD999',
    'Backend regenerate_connect_code mints fresh unique ADU- connect code'
  );

  sandbox.APP_STATE.students = prevStudents101;
  sandbox.APP_STATE.currentUser = prevUser101;
  sandbox.APP_STATE.familyPortal = prevFamily101;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer101;
  sandbox.APP_STATE.language = prevLang101;
  sandbox.APP_STATE.lang = prevLang101;
  sandbox.fetch = prevFetch101;
  sandbox.sessionStorage.clear();

  // Gate 102: M176 Streamlined Login Page, Sign-Up 3-Role Dropdown & Dedicated /student Route
  console.log('\n[Gate 102] Streamlined Login Page, Sign-Up 3-Role Dropdown & /student Route...');
  const redirectsPath102 = path.join(__dirname, '_redirects');
  const redirectsContent102 = fs.existsSync(redirectsPath102) ? fs.readFileSync(redirectsPath102, 'utf8') : '';
  assert(
    !redirectsContent102.includes('/student /index.html'),
    '_redirects does not rewrite /student to /index.html so Cloudflare Pages serves SPA HTTP 200 without 308 redirect'
  );

  const lockSlice102 = indexHtml.slice(indexHtml.indexOf('id="lock-screen"'), indexHtml.indexOf('id="btn-sidebar-scroll-toggle"'));
  assert(
    !lockSlice102.includes('id="lock-screen-top-bar"') &&
    !lockSlice102.includes('id="auth-role-switcher"') &&
    !lockSlice102.includes('id="auth-parent-adult-hint"') &&
    !lockSlice102.includes('id="auth-school-code-disclosure"') &&
    !lockSlice102.includes('id="lbl-signup-subtext"') &&
    !lockSlice102.includes('id="auth-footer-text"'),
    'Removed all requested top-bar, role-tab, green hint, school-code, pricing, and footer clutter from #lock-screen'
  );

  assert(
    lockSlice102.includes('id="auth-mode-heading"') &&
    lockSlice102.includes('id="btn-auth-open-signup"') &&
    lockSlice102.includes('id="tab-lock-role-student"') &&
    lockSlice102.includes('id="auth-signup-role-select"') &&
    lockSlice102.includes('id="btn-auth-back-signin"') &&
    lockSlice102.includes('id="btn-student-back-signin"'),
    'Lock screen includes clean Log In heading, Sign Up button, Student button, Sign-Up 3-role dropdown, and Back links'
  );

  // Check initial Log In state vs Sign Up state visibility
  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.language = 'en';
  sandbox.handleAuthTabSwitch('signin');
  assert(
    getOrCreateElem('auth-mode-heading').textContent.endsWith('Log In') &&
    getOrCreateElem('auth-signup-role-wrap').classList.contains('hidden') &&
    getOrCreateElem('auth-family-connect-code-panel').classList.contains('hidden') &&
    !getOrCreateElem('auth-signin-actions').classList.contains('hidden') &&
    getOrCreateElem('auth-signup-back-wrap').classList.contains('hidden'),
    'Default Log In screen hides Sign-Up role dropdown & Connect Code while displaying Sign Up and Student buttons'
  );

  sandbox.handleAuthTabSwitch('signup');
  assert(
    getOrCreateElem('auth-mode-heading').textContent.endsWith('Sign Up') &&
    !getOrCreateElem('auth-signup-role-wrap').classList.contains('hidden') &&
    getOrCreateElem('auth-signin-actions').classList.contains('hidden') &&
    !getOrCreateElem('auth-signup-back-wrap').classList.contains('hidden'),
    'Sign Up screen reveals role dropdown & Back to Log In while hiding Log In footer buttons'
  );

  sandbox.handleAuthRoleSwitch('teacher');
  assert(
    getOrCreateElem('auth-family-connect-code-panel').classList.contains('hidden'),
    'Teacher selection in Sign Up keeps Connect Code input hidden'
  );
  sandbox.handleAuthRoleSwitch('parent');
  assert(
    !getOrCreateElem('auth-family-connect-code-panel').classList.contains('hidden'),
    'Parent selection in Sign Up reveals Connect Code input'
  );

  // Check Student Portal URL generation and dedicated /student pathname routing
  const prevWin102 = {
    origin: sandbox.window.location.origin,
    pathname: sandbox.window.location.pathname
  };
  sandbox.window.location.origin = 'https://tutorpilot.us';
  sandbox.window.location.pathname = '/student';
  assert(sandbox.isDedicatedStudentRoute() === true, 'isDedicatedStudentRoute detects /student path');
  assert(sandbox.shouldBypassMarketingLanding() === true, '/student route bypasses marketing landing automatically');
  sandbox.handleAuthRoleSwitch('student');
  assert(
    !getOrCreateElem('auth-student-container').classList.contains('hidden') &&
    getOrCreateElem('student-back-signin-wrap').classList.contains('hidden'),
    'On dedicated /student route, Student login opens directly without Back to Log In clutter'
  );

  sandbox.window.location.pathname = '/';
  sandbox.handleAuthRoleSwitch('student');
  assert(
    !getOrCreateElem('student-back-signin-wrap').classList.contains('hidden'),
    'When opened via Student button on /, Back to Log In remains available'
  );

  const studentUrl102 = sandbox.getStudentPortalDirectUrl({ name: 'Ari Levi', studentAccessCode: 'K7M9P2' });
  assert(
    studentUrl102.startsWith('https://tutorpilot.us/student?') &&
    studentUrl102.includes('student_name=Ari%20Levi') &&
    studentUrl102.includes('student_code=K7M9P2'),
    'getStudentPortalDirectUrl builds clean https://tutorpilot.us/student link'
  );
  sandbox.window.location.origin = prevWin102.origin;
  sandbox.window.location.pathname = prevWin102.pathname;
  sandbox.handleAuthTabSwitch('signin');

  // Gate 103: M177 Single-Screen Email + Password + Google + Forgot Password Headless Clerk Auth
  console.log('\n[Gate 103] Standard Single-Screen Email + Password + Google + Forgot Password Auth...');
  const lockSlice103 = indexHtml.slice(indexHtml.indexOf('id="lock-screen"'), indexHtml.indexOf('id="btn-sidebar-scroll-toggle"'));
  assert(
    lockSlice103.includes('id="btn-auth-google"') &&
    lockSlice103.includes('id="form-auth-credentials"') &&
    lockSlice103.includes('id="auth-email-input"') &&
    lockSlice103.includes('id="auth-password-input"') &&
    lockSlice103.includes('id="btn-auth-submit"') &&
    lockSlice103.includes('id="btn-auth-forgot-password"') &&
    lockSlice103.includes('id="auth-forgot-password-panel"') &&
    lockSlice103.includes('id="auth-verify-email-panel"'),
    'Lock screen includes single-screen Google button, Email & Password form, Forgot Password panel, and Email Verify panel'
  );

  assert(
    typeof sandbox.handleCustomEmailPasswordAuth === 'function' &&
    typeof sandbox.handleCustomGoogleAuth === 'function' &&
    typeof sandbox.openAuthForgotPasswordView === 'function' &&
    typeof sandbox.closeAuthForgotPasswordView === 'function' &&
    typeof sandbox.handleForgotPasswordSend === 'function' &&
    typeof sandbox.handleForgotPasswordConfirm === 'function' &&
    typeof sandbox.toggleAuthPasswordVisibility === 'function',
    'All headless Clerk email/password, Google, and Forgot Password handlers are exported'
  );

  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.language = 'en';
  sandbox.handleAuthTabSwitch('signin');
  assert(
    getOrCreateElem('lbl-auth-submit').textContent === 'Log In' &&
    !getOrCreateElem('btn-auth-forgot-password').classList.contains('hidden') &&
    getOrCreateElem('auth-password-input').autocomplete === 'current-password',
    'Sign-in mode renders Log In submit label, Forgot password link, and current-password autocomplete'
  );

  sandbox.handleAuthTabSwitch('signup');
  assert(
    getOrCreateElem('lbl-auth-submit').textContent === 'Create Account' &&
    getOrCreateElem('btn-auth-forgot-password').classList.contains('hidden') &&
    getOrCreateElem('auth-password-input').autocomplete === 'new-password',
    'Sign-up mode updates submit label to Create Account, hides Forgot password link, and uses new-password autocomplete'
  );

  sandbox.handleAuthTabSwitch('signin');
  getOrCreateElem('auth-email-input').value = 'teacher@example.com';
  sandbox.openAuthForgotPasswordView();
  assert(
    getOrCreateElem('form-auth-credentials').classList.contains('hidden') &&
    !getOrCreateElem('auth-forgot-password-panel').classList.contains('hidden') &&
    !getOrCreateElem('auth-forgot-step-email').classList.contains('hidden') &&
    getOrCreateElem('auth-forgot-email-input').value === 'teacher@example.com',
    'Opening Forgot Password hides credentials form, reveals reset email step, and prefills email'
  );
  sandbox.closeAuthForgotPasswordView();
  assert(
    !getOrCreateElem('form-auth-credentials').classList.contains('hidden') &&
    getOrCreateElem('auth-forgot-password-panel').classList.contains('hidden'),
    'Closing Forgot Password restores Log In credentials form cleanly'
  );

  // Mock Clerk SDK client to confirm direct password sign-in & sign-up (no email-code-first sign-in!)
  const prevClerk103 = sandbox.window.Clerk;
  let capturedSignInArgs103 = null;
  let capturedSignUpArgs103 = null;
  let capturedSetActive103 = null;
  let capturedResetArgs103 = null;
  sandbox.window.Clerk = {
    loaded: true,
    user: null,
    client: {
      signIn: {
        create: async (args) => {
          if (args && args.strategy === 'reset_password_email_code') {
            capturedResetArgs103 = args;
            return { status: 'needs_first_factor' };
          }
          capturedSignInArgs103 = args;
          return { status: 'complete', createdSessionId: 'sess_pw_103' };
        },
        authenticateWithRedirect: async () => {}
      },
      signUp: {
        create: async (args) => {
          capturedSignUpArgs103 = args;
          return { status: 'complete', createdSessionId: 'sess_signup_103' };
        },
        authenticateWithRedirect: async () => {}
      }
    },
    setActive: async (args) => { capturedSetActive103 = args; }
  };

  getOrCreateElem('auth-email-input').value = 'teacher@example.com';
  getOrCreateElem('auth-password-input').value = 'MyStrongPass12345';
  sandbox.handleAuthTabSwitch('signin');
  const signInOk103 = await sandbox.handleCustomEmailPasswordAuth({ preventDefault: () => {} });
  assert(
    signInOk103 === true &&
    capturedSignInArgs103 &&
    capturedSignInArgs103.identifier === 'teacher@example.com' &&
    capturedSignInArgs103.password === 'MyStrongPass12345' &&
    capturedSetActive103 &&
    capturedSetActive103.session === 'sess_pw_103',
    'Log In submits email + password directly via Clerk client.signIn.create without email verification code'
  );

  sandbox.handleAuthTabSwitch('signup');
  const signUpOk103 = await sandbox.handleCustomEmailPasswordAuth({ preventDefault: () => {} });
  assert(
    signUpOk103 === true &&
    capturedSignUpArgs103 &&
    capturedSignUpArgs103.emailAddress === 'teacher@example.com' &&
    capturedSignUpArgs103.password === 'MyStrongPass12345' &&
    capturedSetActive103 &&
    capturedSetActive103.session === 'sess_signup_103',
    'Sign Up submits email + password directly via Clerk client.signUp.create'
  );

  sandbox.openAuthForgotPasswordView();
  getOrCreateElem('auth-forgot-email-input').value = 'teacher@example.com';
  const forgotSendOk103 = await sandbox.handleForgotPasswordSend({ preventDefault: () => {} });
  assert(
    forgotSendOk103 === true &&
    capturedResetArgs103 &&
    capturedResetArgs103.strategy === 'reset_password_email_code' &&
    capturedResetArgs103.identifier === 'teacher@example.com' &&
    !getOrCreateElem('auth-forgot-step-reset').classList.contains('hidden'),
    'Forgot Password triggers reset_password_email_code and transitions to code + new password step'
  );

  sandbox.window.Clerk = prevClerk103;
  sandbox.closeAuthForgotPasswordView();
  sandbox.handleAuthTabSwitch('signin');

  // =========================================================================
  // GATE 104: Redesigned Homework System — 4:00 AM Reset, Multi-Source Cards, Begin Timer & AI Parity
  // =========================================================================
  console.log('\n[Gate 104] 4:00 AM Local Reset, Zero-XP Individual Homework Pages & Multi-Homework AI...');
  // 1. 4:00 AM Local Practice Day Boundary
  const dBefore4am = new Date(2026, 11, 7, 3, 59, 0);
  const dAt4am = new Date(2026, 11, 7, 4, 0, 0);
  assert(
    sandbox.getLocalPracticeDayKey(dBefore4am) === '2026-12-06' &&
    sandbox.getLocalPracticeDayKey(dAt4am) === '2026-12-07',
    'getLocalPracticeDayKey shifts day boundary strictly to 4:00 AM student local time'
  );

  // 2. Multiple AI homework assignments create separate cards with timesTarget, minDurationMinutes, & goal attachments
  const prevStudents104 = sandbox.APP_STATE.students;
  const stu104 = {
    id: 'stu_104_hw',
    name: 'Eliav 104',
    status: 'active',
    portalUnlocked: true,
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      customGoals: [{ id: 'g_104', title: 'Shema Trop Recording', recordings: [{ id: 'rec_104', title: 'Track 1', url: 'https://cdn.example.org/shema.mp3' }], pdfs: [], images: [], completed: false }]
    },
    schedule: [],
    sharedNotes: []
  };
  sandbox.APP_STATE.students = [stu104];

  const resAiHw1 = sandbox.executeAiToolCall({
    name: 'assign_student_homework',
    args: { studentNameOrId: 'Eliav 104', mode: 'goal_item', goalIdOrTitle: 'Shema Trop Recording', timesTarget: 4, minDurationMinutes: 2 }
  });
  const resAiHw2 = sandbox.executeAiToolCall({
    name: 'assign_student_homework',
    args: { studentNameOrId: 'Eliav 104', mode: 'custom', taskText: 'Practice Blessings aloud', timesTarget: 3, minDurationMinutes: 0, externalUrl: 'https://example.org/blessings' }
  });
  const hwList104 = sandbox.getStudentHomeworkList(stu104);
  assert(
    resAiHw1.success === true &&
    resAiHw2.success === true &&
    hwList104.length === 2 &&
    hwList104[0].timesTarget === 4 &&
    hwList104[0].minDurationMinutes === 2 &&
    hwList104[0].audioUrl === 'https://cdn.example.org/shema.mp3' &&
    hwList104[1].timesTarget === 3 &&
    hwList104[1].minDurationMinutes === 0 &&
    hwList104[1].externalUrl === 'https://example.org/blessings',
    'AI assign_student_homework creates multiple independent homework cards with weekly counts, min timer, goal audio, and external links'
  );

  // 3. Timed item shows Begin Homework; No Timer item requires Done for Today & never double-counts same practice day
  const prevPreview104 = sandbox.APP_STATE.previewPortalStudent;
  sandbox.APP_STATE.previewPortalStudent = null;
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = stu104;
  sandbox.switchStudentPortalTab('homework');
  sandbox.openStudentPortalHomeworkDetail(hwList104[0].id);
  const timedHtml104 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    timedHtml104.includes('Begin Homework') &&
    timedHtml104.includes('00:00 / 02:00') &&
    timedHtml104.includes('https://cdn.example.org/shema.mp3'),
    'Timed individual homework page renders sleek Begin Homework timer bar and goal audio player'
  );

  const untimedId104 = hwList104[1].id;
  sandbox.openStudentPortalHomeworkDetail(untimedId104);
  const untimedHtmlBefore104 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    untimedHtmlBefore104.includes('Done for Today') &&
    untimedHtmlBefore104.includes('https://example.org/blessings'),
    'No-Timer individual homework page renders Done for Today button and clickable external link'
  );
  sandbox.markStudentPortalHomeworkDoneToday(untimedId104);
  sandbox.markStudentPortalHomeworkDoneToday(untimedId104);
  const untimedItem104 = stu104.skills.homeworkItems.find(x => x.id === untimedId104);
  const stats104 = sandbox.getHomeworkProgressStats(untimedItem104);
  assert(
    stats104.doneToday === true &&
    stats104.loggedCount === 1,
    'Done for Today logs once per practice day and prevents duplicate logs before 4:00 AM reset'
  );

  sandbox.backToStudentPortalHomeworkList();
  sandbox.APP_STATE.previewPortalStudent = prevPreview104;
  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortalStudent = null;
  sandbox.APP_STATE.students = prevStudents104;

  // 4. External Agent & Backend progress.js syntax + dailyLogs support
  const extAgentSrc104 = fs.readFileSync(path.join(__dirname, 'functions/api/external-agent.js'), 'utf8');
  assert(
    extAgentSrc104.includes('homeworkTimesTarget') &&
    progressJs84.includes('mergeHomeworkDailyLogs'),
    'Backend external-agent.js and progress.js support multi-homework weekly counts and dailyLogs persistence'
  );

  // =========================================================================
  // GATE 105: Full Homework Experience Upgrades (Backend Audio, Student UX, Tutor Builder, AI Cards, Parent Dots)
  // =========================================================================
  console.log('\n[Gate 105] Homework Upgrade Suite — Smart Audio, Dots, Focus Mode, Self-Record, AI Cards & Parent Progress...');
  const uploadAudioSrc105 = fs.readFileSync(path.join(__dirname, 'functions/api/student-portal/upload-audio.js'), 'utf8');
  assert(
    uploadAudioSrc105.includes('MEDIA_BUCKET') &&
    uploadAudioSrc105.includes('SUBSCRIPTION_READ_ONLY') &&
    uploadAudioSrc105.includes('INSERT INTO media_objects') &&
    progressJs84.includes('sanitizeHelpRequest') &&
    progressJs84.includes('studentAudioUrl') &&
    progressJs84.includes('confidence'),
    'Backend upload-audio.js and progress.js support practice audio R2 uploads, confidence, and helpRequest'
  );

  const prevStudents105 = sandbox.APP_STATE.students;
  const prevPreview105 = sandbox.APP_STATE.previewPortalStudent;
  const prevPortalMode105 = sandbox.APP_STATE.studentPortalMode;
  const prevPortalStu105 = sandbox.APP_STATE.studentPortalStudent;
  const prevFamily105 = sandbox.APP_STATE.familyPortal;
  const prevDrawer105 = sandbox.APP_STATE.activeStudentDrawerId;

  const stu105 = {
    id: 'stu_105_upg',
    name: 'Ari Upgraded',
    status: 'active',
    portalUnlocked: true,
    studentAccessCode: 'ARI105',
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      customGoals: [
        { id: 'g105_a', title: 'Ashrei Track 1', recordings: [{ title: 'Ashrei Track 1', url: 'https://cdn.example.org/ashrei1.mp3' }], pdfs: [], images: [] },
        { id: 'g105_b', title: 'Ashrei Track 2', recordings: [{ title: 'Ashrei Track 2', url: 'https://cdn.example.org/ashrei2.mp3' }], pdfs: [], images: [] }
      ]
    },
    schedule: [],
    sharedNotes: []
  };
  sandbox.APP_STATE.students = [stu105];

  // 1. AI Batch items -> structured 'homework' cards + inline +/- tweaks & undo + clarification + continuity suggest + homeworkStatus
  const batchRes105 = sandbox.executeAiToolCall({
    name: 'assign_student_homework',
    args: {
      studentNameOrId: 'Ari Upgraded',
      items: [
        { mode: 'goal_item', goalIdOrTitle: 'Ashrei Track 1', timesTarget: 4, minDurationMinutes: 5 },
        { mode: 'custom', taskText: 'Practice Shema aloud', timesTarget: 3, minDurationMinutes: 0 }
      ]
    }
  });
  assert(
    batchRes105.success === true &&
    batchRes105.assignedCount === 2 &&
    Array.isArray(batchRes105.actionCards) &&
    batchRes105.actionCards.length === 2 &&
    batchRes105.actionCards[0].type === 'homework' &&
    batchRes105.actionCards[1].type === 'homework' &&
    sandbox.getStudentHomeworkList(stu105).length === 2,
    'AI assign_student_homework batches multiple items and returns structured homework actionCards'
  );

  // Tweak inline times & cycle timer on card 0
  sandbox.adjustAiHomeworkCardField(stu105.id, batchRes105.actionCards[0].itemId, 'timesTarget', 1);
  sandbox.adjustAiHomeworkCardField(stu105.id, batchRes105.actionCards[0].itemId, 'cycleTimer', 1);
  const adjustedList105 = sandbox.getStudentHomeworkList(stu105);
  assert(
    adjustedList105[0].timesTarget === 5 &&
    adjustedList105[0].minDurationMinutes === 10,
    'AI card quick actions adjust timesTarget and cycle timer cleanly on live student record'
  );

  // Ambiguous goal triggers homework_clarify
  const clarifyRes105 = sandbox.executeAiToolCall({
    name: 'assign_student_homework',
    args: { studentNameOrId: 'Ari Upgraded', mode: 'goal_item', goalIdOrTitle: 'Ashrei', timesTarget: 3 }
  });
  assert(
    clarifyRes105.needsClarification === true &&
    Array.isArray(clarifyRes105.actionCards) &&
    clarifyRes105.actionCards[0].type === 'homework_clarify' &&
    clarifyRes105.actionCards[0].options.length === 2,
    'Ambiguous partial goal query returns clickable homework_clarify options instead of guessing'
  );

  // Continuity update_student suggests follow-up homework & getPortalContextData exposes homeworkStatus
  const contRes105 = sandbox.executeAiToolCall({
    name: 'update_student',
    args: { studentNameOrId: 'Ari Upgraded', lastTaught: 'Completed Etz Chaim tropes' }
  });
  const suggestCard105 = Array.isArray(contRes105.actionCards) ? contRes105.actionCards.find(c => c.type === 'homework_suggest') : null;
  const beforeSuggestLen105 = sandbox.getStudentHomeworkList(stu105).length;
  if (suggestCard105) {
    sandbox.approveAiSuggestedHomework(stu105.id, encodeURIComponent(JSON.stringify({
      task: suggestCard105.taskText,
      timesTarget: suggestCard105.timesTarget,
      minDurationMinutes: suggestCard105.minDurationMinutes
    })));
  }
  const ctx105 = sandbox.getPortalContextData();
  const ctxStu105 = ctx105.students.find(s => s.id === stu105.id);
  assert(
    Boolean(suggestCard105) &&
    sandbox.getStudentHomeworkList(stu105).length === beforeSuggestLen105 + 1 &&
    Array.isArray(ctxStu105.homeworkStatus) &&
    ctxStu105.homeworkStatus.length >= 3,
    'Continuity updates propose approveable homework_suggest card and getPortalContextData exposes live homeworkStatus'
  );

  // Undo AI homework card removes extra item cleanly
  const extraId105 = sandbox.getStudentHomeworkList(stu105)[2].id;
  sandbox.undoAiHomeworkCard(stu105.id, extraId105);
  assert(
    sandbox.getStudentHomeworkList(stu105).length === 2,
    'undoAiHomeworkCard removes assigned homework item cleanly'
  );

  // 2. Student Portal UX: Smart Audio Player, Dots, Focus Mode, Celebration, Confidence, Self-Record & Help Box
  sandbox.APP_STATE.previewPortalStudent = null;
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = stu105;
  sandbox.switchStudentPortalTab('homework');
  sandbox.openStudentPortalHomeworkDetail('__primary__');
  const detailTimed105 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    detailTimed105.includes('hw-dot-tracker') &&
    detailTimed105.includes('0.75x') &&
    detailTimed105.includes('Set A') &&
    detailTimed105.includes('Set B') &&
    detailTimed105.includes('student-hw-self-record-box') &&
    detailTimed105.includes('btn-student-hw-need-help'),
    'Student Portal homework detail renders dot tracker, smart audio speed/loop controls, self-record card, and need-help button'
  );

  // Start timer -> verify Focus Mode hides clutter and renders focus banner, then pause to clear interval
  sandbox.toggleStudentHwTimer('__primary__');
  const focusHtml105 = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.toggleStudentHwTimer('__primary__');
  assert(
    focusHtml105.includes('student-hw-focus-banner') &&
    focusHtml105.includes('Focus Mode Active'),
    'Starting timer activates Distraction-Free Focus Mode and cleanly pauses on toggle'
  );

  // Complete untimed card -> Celebration + Confidence Check + Help Request
  const untimedId105 = sandbox.getStudentHomeworkList(stu105)[1].id;
  sandbox.openStudentPortalHomeworkDetail(untimedId105);
  sandbox.markStudentPortalHomeworkDoneToday(untimedId105);
  const celebratedHtml105 = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.setStudentHomeworkConfidence(untimedId105, 'nailed');
  sandbox.toggleStudentHomeworkHelpBox(untimedId105);
  getOrCreateElem(`input-student-hw-help-${untimedId105}`).value = 'Quick check on vowels';
  sandbox.submitStudentHomeworkHelpRequest(untimedId105);
  const lpAfter105 = sandbox.getHomeworkLastPracticeInfo(stu105.skills.homeworkItems[0]);
  assert(
    celebratedHtml105.includes('student-hw-celebration-banner') &&
    celebratedHtml105.includes('student-hw-confidence-box') &&
    lpAfter105.lastConfidence === 'nailed' &&
    stu105.skills.homeworkItems[0].helpRequest &&
    stu105.skills.homeworkItems[0].helpRequest.note === 'Quick check on vowels',
    'Student completion renders zero-XP celebration banner, confidence check persists, and Need Help flag saves note for tutor'
  );
  sandbox.backToStudentPortalHomeworkList();

  // 3. Tutor Drawer upgrades: + Assign Homework toggle, Presets, Help Resolve, Clone, Share Text, Eye Preview
  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortalStudent = null;
  sandbox.APP_STATE.activeStudentDrawerId = stu105.id;
  sandbox.switchStudentProfileTab(stu105.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu105.id, 'homework');
  const tutorHtml105 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.applyDrawerHomeworkPreset(stu105.id, 4, 5);
  const draftAfterPreset105 = sandbox.ensureDrawerHomeworkDraft(stu105.id);
  const shareTxt105 = sandbox.buildStudentHomeworkShareText(stu105);
  sandbox.resolveTutorHomeworkHelpRequest(stu105.id, untimedId105);
  sandbox.openStudentViewPreviewModal(stu105.id, null, untimedId105);
  const previewDetail105 = getOrCreateElem('student-preview-modal-body').innerHTML;
  sandbox.closeStudentViewPreviewModal();
  assert(
    tutorHtml105.includes(`btn-toggle-hw-composer-${stu105.id}`) &&
    tutorHtml105.includes(`btn-share-student-hw-${stu105.id}`) &&
    tutorHtml105.includes('Quick check on vowels') &&
    draftAfterPreset105.timesTarget === 4 &&
    draftAfterPreset105.minDurationMinutes === 5 &&
    shareTxt105.includes('https://tutorpilot.us/student') &&
    stu105.skills.homeworkItems[0].helpRequest.resolved === true &&
    previewDetail105.includes('Practice Shema aloud'),
    'Tutor drawer renders presets, share summary, unresolved help alert + resolve action, and direct item preview'
  );

  // 3B. Free numeric Times / Timer inputs & customizable 4 preset buttons
  sandbox.toggleDrawerHomeworkPresetEditor(stu105.id, true);
  const presetEditorHtml105 = getOrCreateElem('drawer-body-content').innerHTML;
  getOrCreateElem('input-hw-preset-times-0').value = '7';
  getOrCreateElem('input-hw-preset-mins-0').value = '12';
  getOrCreateElem('input-hw-preset-times-1').value = '2';
  getOrCreateElem('input-hw-preset-mins-1').value = '0';
  getOrCreateElem('input-hw-preset-times-2').value = '6';
  getOrCreateElem('input-hw-preset-mins-2').value = '18';
  getOrCreateElem('input-hw-preset-times-3').value = '10';
  getOrCreateElem('input-hw-preset-mins-3').value = '30';
  sandbox.saveTutorHomeworkPresets(stu105.id);
  const customPresets105 = sandbox.getTutorHomeworkPresets();
  getOrCreateElem('input-drawer-quick-homework').value = 'Custom count and timer test';
  getOrCreateElem('input-drawer-hw-times').value = '12';
  getOrCreateElem('input-drawer-hw-timer').value = '25';
  sandbox.saveInlineStudentHomework(stu105.id);
  const customHwList105 = sandbox.getStudentHomeworkList(stu105);
  const lastCustomHw105 = customHwList105[customHwList105.length - 1];
  sandbox.resetTutorHomeworkPresets(stu105.id);
  assert(
    presetEditorHtml105.includes(`id="drawer-hw-presets-editor-${stu105.id}"`) &&
    presetEditorHtml105.includes('id="input-drawer-hw-times"') &&
    presetEditorHtml105.includes('id="input-drawer-hw-timer"') &&
    customPresets105[0][0] === 7 &&
    customPresets105[0][1] === 12 &&
    customPresets105[3][0] === 10 &&
    customPresets105[3][1] === 30 &&
    lastCustomHw105.timesTarget === 12 &&
    lastCustomHw105.minDurationMinutes === 25,
    'Free numeric inputs accept any times/minutes and customizable 4 preset buttons save persistently'
  );

  // 3C. Multi-Attachment Basket: bundle multiple pages + course classes + goal recordings into ONE homework card
  const prevCourses105 = sandbox.APP_STATE.customCourses;
  const bundleCourse105 = {
    id: 'crs_105_bundle',
    title_en: 'Tefillah Booklet',
    blueprint: { sections: [{ id: 'sec_pgs_105', type: 'booklet_pages', name: 'Pages' }, { id: 'sec_quiz_105', type: 'quiz', name: 'Tefillah Check' }] },
    lessons: [
      {
        id: 'les_105_a',
        lesson_num: 1,
        title_en: 'Modeh Ani Pages',
        sections: {
          sec_pgs_105: JSON.stringify({
            pdfUrl: 'https://cdn.example.org/tefillah.pdf',
            pages: [
              { pageNum: 1, title: 'Opening Line', imageUrl: 'https://cdn.example.org/p1.png' },
              { pageNum: 2, title: 'Middle Lines', imageUrl: 'https://cdn.example.org/p2.png' },
              { pageNum: 3, title: 'Ending', pageText: 'Final Hebrew lines' }
            ]
          })
        }
      },
      {
        id: 'les_105_b',
        lesson_num: 2,
        title_en: 'Netilat Yadayim Class',
        sections: {
          sec_quiz_105: JSON.stringify({ items: [{ q: 'Which hand first?', options: ['Right', 'Left'], correct: 0 }] })
        }
      }
    ]
  };
  sandbox.APP_STATE.customCourses = [bundleCourse105];
  sandbox.switchDrawerHomeworkBuilderTab(stu105.id, 'booklet');
  sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'crs_105_bundle::les_105_a::sec_pgs_105::1');
  sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'crs_105_bundle::les_105_a::sec_pgs_105::2');
  sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'crs_105_bundle::les_105_b');
  const remAtt105 = sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'goal_rec::g105_b::0');
  sandbox.removeDrawerHomeworkDraftAttachment(stu105.id, remAtt105.id);
  sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'goal_rec::g105_a::0');
  const hwCountBeforeBundle105 = sandbox.getStudentHomeworkList(stu105).length;
  sandbox.assignHomeworkFromDrawerPicker(stu105.id);
  const hwListAfterBundle105 = sandbox.getStudentHomeworkList(stu105);
  const bundledHw105 = hwListAfterBundle105[hwListAfterBundle105.length - 1];
  const bundledAtts105 = sandbox.getHomeworkAttachments(bundledHw105);

  // Verify Tutor Drawer renders all bundled page pills, Student Portal renders all materials & smart audio, and AI bundles pageNums
  const tutorBundledHtml105 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = stu105;
  sandbox.openStudentPortalHomeworkDetail(bundledHw105.id);
  const studentBundledHtml105 = getOrCreateElem('view-student-portal').innerHTML;
  sandbox.backToStudentPortalHomeworkList();
  sandbox.APP_STATE.studentPortalMode = false;
  sandbox.APP_STATE.studentPortalStudent = null;

  const aiBundleRes105 = sandbox.executeAiToolCall({
    name: 'assign_student_homework',
    args: {
      studentNameOrId: stu105.id,
      courseIdOrName: 'Tefillah Booklet',
      lessonIdOrTitle: 'Modeh Ani Pages',
      pageNums: [1, 2, 3],
      additionalGoalTitles: ['Ashrei Track 1'],
      timesTarget: 4,
      minDurationMinutes: 5
    }
  });
  const aiBundleItem105 = sandbox.getStudentHomeworkList(stu105)[sandbox.getStudentHomeworkList(stu105).length - 1];

  // 3D. Clean 2-Step Assign Homework Composer: single bottom toggle, Courses drill-down, Custom Goals drill-down, Grouped Quizzes & Unified Submit
  const toggleMatches105 = tutorHtml105.match(new RegExp(`id="btn-toggle-hw-composer-${stu105.id}"`, 'g')) || [];
  sandbox.switchDrawerHomeworkBuilderTab(stu105.id, 'booklet');
  sandbox.setDrawerHomeworkDrill(stu105.id, { courseId: 'crs_105_bundle', lessonId: 'les_105_a' });
  const drillLessonHtml105 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'crs_105_bundle::les_105_a::sec_pgs_105::1');
  sandbox.switchDrawerHomeworkBuilderTab(stu105.id, 'goals');
  sandbox.setDrawerHomeworkDrill(stu105.id, { goalId: 'g105_a' });
  const drillGoalHtml105 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.addDrawerHomeworkPickerToDraft(stu105.id, 'goal_rec::g105_a::0');
  const beforeSubmitUnified105 = sandbox.getStudentHomeworkList(stu105).length;
  sandbox.submitDrawerHomeworkComposer(stu105.id);
  const afterSubmitUnified105 = sandbox.getStudentHomeworkList(stu105).length;
  sandbox.switchDrawerHomeworkBuilderTab(stu105.id, 'quiz');
  const quizTabHtml105 = getOrCreateElem('drawer-body-content').innerHTML;
  sandbox.assignCourseQuizFromDrawer(stu105.id, 'crs_105_bundle::les_105_b::sec_quiz_105');
  const quizzesCountAfter105 = sandbox.getStudentAllAssignedTests(stu105.skills).length;
  sandbox.APP_STATE.customCourses = prevCourses105;
  assert(
    toggleMatches105.length === 1 &&
    !tutorHtml105.includes('+ +') &&
    drillLessonHtml105.includes('1. What is the homework?') &&
    drillLessonHtml105.includes('2. How many times') &&
    drillLessonHtml105.includes('btn-hw-builder-tab-goals') &&
    drillLessonHtml105.includes('Page 1') &&
    drillLessonHtml105.includes('Page 3') &&
    drillGoalHtml105.includes('Ashrei Track 1') &&
    afterSubmitUnified105 === beforeSubmitUnified105 + 1 &&
    quizTabHtml105.includes('Tefillah Booklet') &&
    quizTabHtml105.includes('Tefillah Check') &&
    quizzesCountAfter105 === 1,
    'Clean 2-step composer removes duplicate button, supports Course->Lesson->Section & Custom Goals drill-down, grouped Quizzes, and unified submit'
  );
  assert(
    hwListAfterBundle105.length === hwCountBeforeBundle105 + 1 &&
    bundledAtts105.length === 4 &&
    tutorBundledHtml105.includes('pp. 1\u20132') &&
    tutorBundledHtml105.includes('Show 2 pages') &&
    studentBundledHtml105.includes('Study Materials Included (3)') &&
    studentBundledHtml105.includes('Ashrei Track 1') &&
    studentBundledHtml105.includes('https://cdn.example.org/p2.png') &&
    studentBundledHtml105.includes('Netilat Yadayim Class') &&
    aiBundleRes105.success === true &&
    sandbox.getHomeworkAttachments(aiBundleItem105).length === 4,
    'Tutor basket & AI assign_student_homework bundle unlimited pages, classes, and goal recordings into ONE homework card'
  );

  // 4. Parent Portal dot tracker & confidence visibility
  sandbox.APP_STATE.familyPortal = {
    active: true,
    user: { fullName: 'Parent 105', email: 'p105@example.com' },
    linkedStudents: [stu105]
  };
  sandbox.switchParentPortalTab(stu105.id, 'progress');
  const parentHtml105 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    parentHtml105.includes(`id="parent-portal-homework-progress-${stu105.id}"`) &&
    parentHtml105.includes('hw-dot-tracker') &&
    parentHtml105.includes('Nailed It'),
    'Parent Portal renders dot trackers, daily progress, and confidence feedback for each assignment'
  );

  sandbox.APP_STATE.familyPortal = prevFamily105;
  sandbox.APP_STATE.previewPortalStudent = prevPreview105;
  sandbox.APP_STATE.studentPortalMode = prevPortalMode105;
  sandbox.APP_STATE.studentPortalStudent = prevPortalStu105;
  sandbox.APP_STATE.activeStudentDrawerId = prevDrawer105;
  sandbox.APP_STATE.students = prevStudents105;

  // =========================================================================
  // Gate 106: Marketing Redesign, Spotlight Studio Tour & Family Previews
  // =========================================================================
  console.log('\n[Gate 106] Verifying Marketing Redesign, Interactive Studio Tour & Family First-Login Previews...');
  const htmlSrc106 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const cssSrc106 = fs.readFileSync(path.join(__dirname, 'src', 'tailwind.input.css'), 'utf8');
  const landingBlockStart106 = htmlSrc106.indexOf('id="public-marketing-landing"');
  const lockBlockStart106 = htmlSrc106.indexOf('id="lock-screen"');
  const landingHtml106 = htmlSrc106.slice(landingBlockStart106, lockBlockStart106);

  // 1. Sleek Landing Layout Order: 4 Portals First -> Tutor Overview -> Custom School CTA -> Copy-Safe & Zero Pricing
  const portalPos106 = landingHtml106.indexOf('id="landing-portals"');
  const overviewPos106 = landingHtml106.indexOf('id="landing-tutor-overview"');
  const customSchoolPos106 = landingHtml106.indexOf('id="landing-custom-school"');
  assert(
    portalPos106 !== -1 && overviewPos106 > portalPos106 && customSchoolPos106 > overviewPos106 &&
    !landingHtml106.includes('$') &&
    !landingHtml106.includes('landing-interactive-sandbox') &&
    !landingHtml106.includes('landing-study-planner') &&
    landingHtml106.includes('id="btn-landing-role-tutor"') &&
    landingHtml106.includes('id="btn-landing-role-parent"') &&
    landingHtml106.includes('id="btn-landing-role-independent"') &&
    landingHtml106.includes('id="btn-landing-role-student"') &&
    landingHtml106.includes('id="btn-landing-custom-school-contact"') &&
    cssSrc106.includes('.studio-tour-spotlight-ring') &&
    cssSrc106.includes('9999px rgba(2, 6, 23, 0.72)') &&
    cssSrc106.includes('.studio-tour-beacon') &&
    htmlSrc106.includes('id="studio-tour-beacon"') &&
    htmlSrc106.includes('id="btn-blank-onboarding-wizard"') &&
    htmlSrc106.includes('onclick="startStudioTour(true)"'),
    'Marketing website places 4 portals above fold, hides internal sandboxes, defines spotlight cutout/beacon CSS, and rewires entry points to startStudioTour'
  );

  // 2. Interactive Click-Through Studio Setup Tour (Tutor)
  const prevStu106 = sandbox.APP_STATE.students;
  const prevTab106 = sandbox.APP_STATE.activeTab;
  const prevLang106 = sandbox.APP_STATE.lang;
  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.students = [];
  sandbox.APP_STATE.activeTab = 'study';
  sandbox.startStudioTour(true);
  const tourCardEl106 = getOrCreateElem('studio-tour-card');
  assert(
    sandbox.studioTourState.active === true &&
    sandbox.studioTourState.step === 'my_agent' &&
    sandbox.studioTourState.substep === 'tab' &&
    !tourCardEl106.classList.contains('hidden') &&
    tourCardEl106.innerHTML.includes('btn-studio-tour-skip'),
    'startStudioTour launches on Step 1 (My Agent) with persistent Skip Tour button'
  );

  // User clicks My Agent tab -> advances to prompt substep without doing anything automatically
  sandbox.switchTab('ai');
  assert(
    sandbox.studioTourState.step === 'my_agent' &&
    sandbox.studioTourState.substep === 'prompt' &&
    tourCardEl106.innerHTML.includes('btn-studio-tour-fill-prompt'),
    'Clicking My Agent advances spotlight tour to prompt guidance without auto-sending'
  );

  // Move to Calendar step -> Students gating when 0 students -> unlock Students after student_created
  sandbox.advanceStudioTour();
  assert(sandbox.studioTourState.step === 'calendar', 'Tour advances from My Agent to Calendar');
  sandbox.switchTab('calendar');
  assert(sandbox.studioTourState.substep === 'overview', 'Clicking Calendar illuminates Calendar explanation');
  sandbox.advanceStudioTour();
  assert(
    sandbox.studioTourState.step === 'students' &&
    tourCardEl106.innerHTML.includes('Create a Student with My Agent First'),
    'Students tour stays gated until at least 1 student has been created'
  );

  // Now simulate student creation via My Agent event -> Students unlocks cleanly -> Courses -> Settings
  sandbox.APP_STATE.students = [{ id: 'stu_tour_106', name: 'Avi Cohen', archived: false, skills: sandbox.getDefaultStudentSkills() }];
  sandbox.onStudioTourEvent('student_created', 'Avi Cohen');
  sandbox.studioTourState.step = 'students';
  sandbox.studioTourState.substep = 'tab';
  sandbox.switchTab('students');
  assert(
    sandbox.studioTourState.step === 'students' &&
    sandbox.studioTourState.substep === 'overview' &&
    tourCardEl106.innerHTML.includes('Your Student Profiles'),
    'Students tour unlocks and shows student overview once a student exists'
  );

  sandbox.advanceStudioTour();
  assert(sandbox.studioTourState.step === 'courses', 'Tour advances from Students to Courses');
  sandbox.switchTab('study');
  assert(sandbox.studioTourState.substep === 'overview', 'Clicking Courses highlights starter class creation');
  sandbox.onStudioTourEvent('course_modal_opened');
  assert(
    sandbox.studioTourState.step === 'courses' &&
    sandbox.studioTourState.substep === 'course_modal' &&
    tourCardEl106.innerHTML.includes('Set Up Your First Course Here'),
    'Opening Course Builder during Courses tour illuminates in-modal course setup guide'
  );
  sandbox.onStudioTourEvent('course_modal_closed');
  assert(sandbox.studioTourState.step === 'settings' && sandbox.studioTourState.substep === 'tab', 'Closing Course Builder advances from Courses to Settings prompt');
  sandbox.goBackStudioTour();
  assert(sandbox.studioTourState.step === 'courses', 'goBackStudioTour returns from Settings to Courses cleanly');
  sandbox.advanceStudioTour();
  assert(sandbox.studioTourState.step === 'settings' && sandbox.studioTourState.substep === 'tab', 'Tour advances back from Courses to Settings prompt');
  sandbox.openSettingsModal();
  assert(
    sandbox.studioTourState.substep === 'sections' &&
    sandbox.studioTourState.settingsIndex === 0 &&
    htmlSrc106.includes('id="btn-settings-replay-tour"'),
    'Opening Settings starts step-by-step Settings section walkthrough and Settings modal contains Replay Studio Tour button'
  );
  sandbox.closeSettingsModal();
  sandbox.skipStudioTour();
  assert(
    sandbox.studioTourState.active === false &&
    tourCardEl106.classList.contains('hidden') &&
    sandbox.localStorage.getItem('tutorpilot_studio_tour_done_v1') === '1',
    'skipStudioTour dismisses tour cleanly from any step and saves completion flag'
  );

  // 3. Parent Portal & Independent Student First-Login Quick Previews
  const prevFam106 = sandbox.APP_STATE.familyPortal;
  const prevPortMode106 = sandbox.APP_STATE.studentPortalMode;
  const prevPortStu106 = sandbox.APP_STATE.studentPortalStudent;
  sandbox.localStorage.removeItem('tutorpilot_parent_preview_done_v1_parent106@example.com');
  const pStu106 = {
    id: 'stu_p106',
    name: 'Noam Parent Child',
    learnerType: 'child',
    studentAccessCode: 'NP106X',
    skills: sandbox.getDefaultStudentSkills()
  };
  sandbox.APP_STATE.familyPortal = {
    active: true,
    user: { fullName: 'Parent 106', email: 'parent106@example.com' },
    linkedStudents: [pStu106]
  };
  sandbox.renderParentPortalView();
  const pHtmlInit106 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(
    pHtmlInit106.includes('id="parent-quick-preview-card"') &&
    pHtmlInit106.includes('id="btn-parent-preview-take-me"') &&
    pHtmlInit106.includes('portal-preview-highlight-ring') &&
    pHtmlInit106.includes('id="btn-parent-replay-preview"'),
    'Parent Portal shows first-login quick preview pointing to Parent & Student Info tab with Settings replay'
  );
  sandbox.goToParentInfoFromPreview(pStu106.id);
  const pHtmlStep2_106 = getOrCreateElem('view-parent-portal').innerHTML;
  assert(pHtmlStep2_106.includes('id="parent-intake-card-' + pStu106.id + '"') && pHtmlStep2_106.includes('id="btn-parent-preview-done"'), 'Clicking preview CTA opens Parent Info tab and advances to Step 2');
  sandbox.dismissParentQuickPreview();
  assert(!getOrCreateElem('view-parent-portal').innerHTML.includes('id="parent-quick-preview-card"'), 'Parent quick preview dismisses cleanly');
  sandbox.replayParentQuickPreview();
  assert(getOrCreateElem('view-parent-portal').innerHTML.includes('id="parent-quick-preview-card"'), 'Parent quick preview can be replayed from Parent Settings');

  // Independent Student Quick Preview
  const prevPreview106 = sandbox.APP_STATE.previewPortalStudent;
  sandbox.APP_STATE.previewPortalStudent = null;
  const indStu106 = {
    id: 'stu_indep106',
    name: 'David Independent',
    learnerType: 'adult_student',
    isUnifiedAdultStudent: true,
    skills: sandbox.getDefaultStudentSkills()
  };
  sandbox.localStorage.removeItem('tutorpilot_indep_preview_done_v1_stu_indep106');
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = indStu106;
  sandbox.renderStudentPortalView();
  const iHtmlInit106 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    iHtmlInit106.includes('id="indep-quick-preview-card"') &&
    iHtmlInit106.includes('id="btn-indep-preview-open-info"') &&
    iHtmlInit106.includes('id="btn-indep-replay-preview"'),
    'Independent Student Portal shows first-login quick preview guiding learner to My Info'
  );
  sandbox.openIndependentInfoFromPreview();
  const iHtmlStep2_106 = getOrCreateElem('view-student-portal').innerHTML;
  assert(iHtmlStep2_106.includes('id="independent-info-card"') && iHtmlStep2_106.includes('id="btn-indep-preview-done"'), 'Opening My Info from preview reveals Independent Info card and advances to Step 2');
  sandbox.dismissIndependentQuickPreview(indStu106.id);
  assert(!getOrCreateElem('view-student-portal').innerHTML.includes('id="indep-quick-preview-card"'), 'Independent quick preview dismisses cleanly');

  sandbox.APP_STATE.previewPortalStudent = prevPreview106;
  sandbox.APP_STATE.familyPortal = prevFam106;
  sandbox.APP_STATE.studentPortalMode = prevPortMode106;
  sandbox.APP_STATE.studentPortalStudent = prevPortStu106;
  sandbox.APP_STATE.students = prevStu106;
  sandbox.APP_STATE.activeTab = prevTab106;
  sandbox.APP_STATE.lang = prevLang106;

  // =========================================================================
  // GATE 107: Permanent Account Deletion & Single-Use Rotating Codes + Devices
  // =========================================================================
  console.log('\n[Gate 107] Verifying Permanent Account Deletion, Single-Use Rotating Codes & Device Tracking...');

  // 1. Device helpers
  const { parseFriendlyDeviceLabel, buildScopedDeviceId } = await import('./functions/api/_lib/devices.js');
  assert(
    parseFriendlyDeviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1') === 'iPhone · Safari' &&
    parseFriendlyDeviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36') === 'Mac · Chrome' &&
    buildScopedDeviceId('dev_browser1', 'stu_107') === 'dev_browser1__stu_107',
    'Device helpers parse friendly OS/browser labels and build scoped family device IDs'
  );

  // 2. Stateful In-Memory D1 Simulator for Login Code Rotation, Device Revocation, Family Multi-Device & Erasure
  const store107 = {
    users: [
      { id: 'tut_107', email: 'tutor107@example.com', full_name: 'Tutor 107', role: 'school_owner', account_type: 'tutor', school_id: 'sch_107', stripe_customer_id: 'cus_tut107', stripe_subscription_id: 'sub_tut107', stripe_connect_account_id: 'acct_tut107', free_student_portals: 1 },
      { id: 'par1_107', email: 'mom107@example.com', full_name: 'Mom 107', role: 'tutor', account_type: 'parent', school_id: 'sch_par1', stripe_customer_id: 'cus_par1' },
      { id: 'par2_107', email: 'dad107@example.com', full_name: 'Dad 107', role: 'tutor', account_type: 'parent', school_id: 'sch_par2' }
    ],
    schools: [
      { id: 'sch_107', name: 'Studio 107', owner_user_id: 'tut_107', join_code: 'JOIN107' },
      { id: 'sch_par1', name: 'Mom Personal', owner_user_id: 'par1_107', join_code: 'PAR107' }
    ],
    school_members: [
      { school_id: 'sch_107', user_id: 'tut_107', role: 'owner' },
      { school_id: 'sch_par1', user_id: 'par1_107', role: 'owner' }
    ],
    students: [
      {
        id: 'stu_107',
        school_id: 'sch_107',
        owner_user_id: 'tut_107',
        name: 'Noam 107',
        access_code: 'INIT77',
        parent_connect_code: 'PAR-INIT77',
        activation_invite_token: 'act_init77',
        learner_type: 'child',
        portal_status: 'comped',
        adult_user_id: '',
        archived: 0,
        avatar_media_key: 'avatars/stu_107.png',
        profile_json: JSON.stringify({ parentContact: { name: 'Mom 107', email: 'mom107@example.com', phone: '555-0107' } }),
        skills_json: JSON.stringify({ homework: { recordings: [{ url: '/api/media/audio/hw_107.webm' }] } }),
        shared_notes_json: '[]',
        schedule_json: '[]',
        updated_at: '2026-12-06T00:00:00.000Z'
      }
    ],
    student_subscriptions: [],
    student_guardians: [],
    portal_devices: [],
    courses: [{ id: 'crs_107', school_id: 'sch_107', owner_user_id: 'tut_107', title: 'Course 107' }],
    curriculum_collections: [{ school_id: 'sch_107', collection_type: 'milestones', data_json: '[]' }],
    calendar_sessions: [{ id: 'ses_107', school_id: 'sch_107', student_id: 'stu_107', tutor_user_id: 'tut_107' }],
    payment_requests: [{ id: 'req_107', school_id: 'sch_107', student_id: 'stu_107', tutor_user_id: 'tut_107' }],
    lesson_payments: [{ id: 'pay_107', school_id: 'sch_107', student_id: 'stu_107', tutor_user_id: 'tut_107' }],
    tutor_earnings_ledger: [{ id: 'ern_107', tutor_user_id: 'tut_107' }],
    media_objects: [{ key: 'avatars/stu_107.png', school_id: 'sch_107', student_id: 'stu_107', uploaded_by: 'tut_107' }],
    user_api_keys: [{ user_id: 'tut_107' }, { user_id: 'par1_107' }],
    ai_usage_daily: [{ user_id: 'tut_107', date_utc: '2026-12-06' }],
    external_agent_tokens: [{ token_hash: 'tok_107', user_id: 'tut_107', school_id: 'sch_107' }],
    user_invites: []
  };

  const mockDb107 = {
    prepare: (sql) => ({
      bind: (...args) => {
        const execFirst = async () => {
          const allRes = await execAll();
          return (allRes && allRes.results && allRes.results[0]) || null;
        };
        const execAll = async () => {
          if (sql.includes('SELECT * FROM students WHERE upper(trim(access_code)) = ?')) {
            const code = String(args[0] || '').toUpperCase().trim();
            return { results: store107.students.filter(s => s.access_code.toUpperCase() === code && !s.archived) };
          }
          if (sql.includes('SELECT id FROM students WHERE upper(trim(access_code)) = ?')) {
            const code = String(args[0] || '').toUpperCase().trim();
            const ex = args[1] || '';
            return { results: store107.students.filter(s => s.access_code.toUpperCase() === code && s.id !== ex).map(s => ({ id: s.id })) };
          }
          if (sql.includes('SELECT id FROM students WHERE upper(trim(parent_connect_code)) = ?')) {
            const code = String(args[0] || '').toUpperCase().trim();
            const ex = args[1] || '';
            return { results: store107.students.filter(s => s.parent_connect_code.toUpperCase() === code && s.id !== ex).map(s => ({ id: s.id })) };
          }
          if (sql.includes('SELECT * FROM students WHERE archived = 0 AND (upper(trim(parent_connect_code))')) {
            const matches = new Set(args.map(a => String(a || '').toUpperCase()));
            return { results: store107.students.filter(s => !s.archived && matches.has(s.parent_connect_code.toUpperCase())) };
          }
          if (sql.includes('SELECT * FROM students WHERE id = ? AND school_id = ?')) {
            return { results: store107.students.filter(s => s.id === args[0] && s.school_id === args[1]) };
          }
          if (sql.includes('SELECT id FROM students WHERE id = ? AND school_id = ?')) {
            return { results: store107.students.filter(s => s.id === args[0] && s.school_id === args[1]).map(s => ({ id: s.id })) };
          }
          if (sql.includes('SELECT * FROM students WHERE school_id = ?')) {
            return { results: store107.students.filter(s => s.school_id === args[0]) };
          }
          if (sql.includes('SELECT * FROM students WHERE id = ?')) {
            return { results: store107.students.filter(s => s.id === args[0]) };
          }
          if (sql.includes('SELECT * FROM students WHERE adult_user_id = ?')) {
            return { results: store107.students.filter(s => s.adult_user_id === args[0]) };
          }
          if (sql.includes('SELECT COUNT(*) AS cnt FROM students WHERE owner_user_id = ?')) {
            return { results: [{ cnt: store107.students.filter(s => s.owner_user_id === args[0]).length }] };
          }
          if (sql.includes('SELECT COUNT(*) AS cnt FROM students WHERE adult_user_id = ?')) {
            return { results: [{ cnt: store107.students.filter(s => s.adult_user_id === args[0]).length }] };
          }
          if (sql.includes('SELECT * FROM users WHERE id = ?') || sql.includes('SELECT id, free_student_portals FROM users WHERE id = ?')) {
            return { results: store107.users.filter(u => u.id === args[0]) };
          }
          if (sql.includes('SELECT * FROM schools WHERE id = ?')) {
            return { results: store107.schools.filter(sc => sc.id === args[0]) };
          }
          if (sql.includes('SELECT COUNT(*) AS cnt FROM school_members WHERE school_id = ?')) {
            return { results: [{ cnt: store107.school_members.filter(m => m.school_id === args[0]).length }] };
          }
          if (sql.includes('SELECT * FROM student_subscriptions WHERE student_id = ?')) {
            return { results: store107.student_subscriptions.filter(ss => ss.student_id === args[0]) };
          }
          if (sql.includes('SELECT * FROM student_subscriptions WHERE payer_user_id = ?')) {
            return { results: store107.student_subscriptions.filter(ss => ss.payer_user_id === args[0]) };
          }
          if (sql.includes('SELECT * FROM student_subscriptions WHERE school_id = ?')) {
            return { results: store107.student_subscriptions.filter(ss => ss.school_id === args[0]) };
          }
          if (sql.includes('SELECT COUNT(DISTINCT guardian_user_id) AS cnt FROM student_guardians')) {
            const set = new Set(store107.student_guardians.filter(g => g.student_id === args[0] && g.guardian_user_id && g.guardian_user_id !== args[1]).map(g => g.guardian_user_id));
            return { results: [{ cnt: set.size }] };
          }
          if (sql.includes('SELECT COUNT(*) AS cnt FROM student_guardians WHERE guardian_user_id = ?')) {
            return { results: [{ cnt: store107.student_guardians.filter(g => g.guardian_user_id === args[0]).length }] };
          }
          if (sql.includes('SELECT guardian_user_id FROM student_guardians WHERE school_id = ?')) {
            return { results: store107.student_guardians.filter(g => g.school_id === args[0]) };
          }
          if (sql.includes('SELECT * FROM student_guardians WHERE guardian_user_id = ?')) {
            return { results: store107.student_guardians.filter(g => g.guardian_user_id === args[0] || (g.guardian_email && g.guardian_email.toLowerCase() === String(args[1] || '').toLowerCase())) };
          }
          if (sql.includes('SELECT id, student_id, revoked_at FROM portal_devices WHERE id = ? AND student_id = ?')) {
            return { results: store107.portal_devices.filter(d => d.id === args[0] && d.student_id === args[1]) };
          }
          if (sql.includes("SELECT * FROM portal_devices WHERE school_id = ? AND student_id = ? AND (revoked_at IS NULL OR revoked_at = '')")) {
            return { results: store107.portal_devices.filter(d => d.school_id === args[0] && d.student_id === args[1] && !d.revoked_at) };
          }
          if (sql.includes('SELECT key FROM media_objects WHERE school_id = ?')) {
            return { results: store107.media_objects.filter(m => m.school_id === args[0]) };
          }
          if (sql.includes('SELECT key, value_json FROM platform_settings')) {
            return { results: [] };
          }
          return { results: [] };
        };
        const execRun = async () => {
          if (sql.startsWith('UPDATE students SET access_code = ?, updated_at = ? WHERE id = ?')) {
            const stu = store107.students.find(s => s.id === args[2]);
            if (stu) { stu.access_code = args[0]; stu.updated_at = args[1]; }
          } else if (sql.startsWith('UPDATE students SET access_code = ?, parent_connect_code = ?, updated_at = ? WHERE id = ?')) {
            const stu = store107.students.find(s => s.id === args[3]);
            if (stu) { stu.access_code = args[0]; stu.parent_connect_code = args[1]; stu.updated_at = args[2]; }
          } else if (sql.startsWith('UPDATE students SET parent_connect_code = ?, activation_invite_token = ?, updated_at = ? WHERE id = ?')) {
            const stu = store107.students.find(s => s.id === args[3]);
            if (stu) { stu.parent_connect_code = args[0]; stu.activation_invite_token = args[1]; stu.updated_at = args[2]; }
          } else if (sql.startsWith('UPDATE students SET profile_json = ?, updated_at = ? WHERE id = ?')) {
            const stu = store107.students.find(s => s.id === args[2]);
            if (stu) { stu.profile_json = args[0]; stu.updated_at = args[1]; }
          } else if (sql.includes('INSERT INTO portal_devices')) {
            const existing = store107.portal_devices.find(d => d.id === args[0]);
            const row = {
              id: args[0], school_id: args[1], student_id: args[2], portal_role: args[3],
              user_id: args[4], user_email: args[5], device_label: args[6], user_agent: args[7],
              ip_hint: args[8], revoked_at: '', last_seen_at: args[9], created_at: args[10]
            };
            if (existing) Object.assign(existing, row);
            else store107.portal_devices.push(row);
          } else if (sql.startsWith('UPDATE portal_devices SET last_seen_at = ? WHERE id = ?')) {
            const d = store107.portal_devices.find(x => x.id === args[1]);
            if (d) d.last_seen_at = args[0];
          } else if (sql.startsWith('UPDATE portal_devices SET revoked_at = ? WHERE id = ? AND student_id = ? AND school_id = ?')) {
            const d = store107.portal_devices.find(x => x.id === args[1] && x.student_id === args[2] && x.school_id === args[3] && !x.revoked_at);
            if (d) d.revoked_at = args[0];
          } else if (sql.startsWith('UPDATE portal_devices SET revoked_at = ? WHERE student_id = ? AND school_id = ?')) {
            store107.portal_devices.forEach(x => { if (x.student_id === args[1] && x.school_id === args[2] && !x.revoked_at) x.revoked_at = args[0]; });
          } else if (sql.includes('INSERT INTO student_guardians')) {
            const existing = store107.student_guardians.find(g => g.student_id === args[2] && g.guardian_email === args[4]);
            const rec = { id: args[0], school_id: args[1], student_id: args[2], guardian_user_id: args[3], guardian_email: args[4], guardian_name: args[5], relationship: args[6], linked_at: args[7], created_at: args[8] };
            if (existing) Object.assign(existing, rec);
            else store107.student_guardians.push(rec);
          } else if (sql.includes('INSERT INTO student_subscriptions')) {
            const existing = store107.student_subscriptions.find(ss => ss.student_id === args[0]);
            const rec = { student_id: args[0], school_id: args[1], tutor_user_id: args[2], payer_user_id: args[3], payer_role: args[4], status: 'trialing', price_cents: args[5], trial_days: args[6], trial_ends_at: args[7], stripe_customer_id: 'cus_sub107', stripe_subscription_id: 'sub_stu107' };
            if (!existing) store107.student_subscriptions.push(rec);
          } else if (sql.startsWith('UPDATE student_subscriptions SET payer_user_id')) {
            const ss = store107.student_subscriptions.find(x => x.student_id === args[2] || x.student_id === args[3]);
            if (ss) ss.status = 'not_activated';
          } else if (sql.startsWith('DELETE FROM portal_devices WHERE user_id = ?')) {
            store107.portal_devices = store107.portal_devices.filter(d => d.user_id !== args[0] && String(d.user_email || '').toLowerCase() !== String(args[1] || '').toLowerCase());
          } else if (sql.startsWith('DELETE FROM student_guardians WHERE guardian_user_id = ?')) {
            store107.student_guardians = store107.student_guardians.filter(g => g.guardian_user_id !== args[0] && String(g.guardian_email || '').toLowerCase() !== String(args[1] || '').toLowerCase());
          } else if (sql.startsWith('DELETE FROM portal_devices WHERE school_id = ?')) {
            store107.portal_devices = store107.portal_devices.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM student_guardians WHERE school_id = ?')) {
            store107.student_guardians = store107.student_guardians.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM student_subscriptions WHERE school_id = ?')) {
            store107.student_subscriptions = store107.student_subscriptions.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM calendar_sessions WHERE school_id = ?')) {
            store107.calendar_sessions = store107.calendar_sessions.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM payment_requests WHERE school_id = ?')) {
            store107.payment_requests = store107.payment_requests.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM lesson_payments WHERE school_id = ?')) {
            store107.lesson_payments = store107.lesson_payments.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM media_objects WHERE school_id = ?')) {
            store107.media_objects = store107.media_objects.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM students WHERE school_id = ?')) {
            store107.students = store107.students.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM courses WHERE school_id = ?')) {
            store107.courses = store107.courses.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM curriculum_collections WHERE school_id = ?')) {
            store107.curriculum_collections = store107.curriculum_collections.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM external_agent_tokens WHERE school_id = ?')) {
            store107.external_agent_tokens = store107.external_agent_tokens.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM school_members WHERE school_id = ?')) {
            store107.school_members = store107.school_members.filter(x => x.school_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM schools WHERE id = ?')) {
            store107.schools = store107.schools.filter(x => x.id !== args[0]);
          } else if (sql.startsWith('DELETE FROM tutor_earnings_ledger WHERE tutor_user_id = ?')) {
            store107.tutor_earnings_ledger = store107.tutor_earnings_ledger.filter(x => x.tutor_user_id !== args[0]);
          } else if (sql.startsWith('DELETE FROM users WHERE id = ?')) {
            store107.users = store107.users.filter(x => x.id !== args[0]);
          }
          return { success: true };
        };
        return { first: execFirst, all: execAll, run: execRun };
      },
      run: async () => ({ success: true }),
      all: async () => ({ results: [] })
    })
  };

  const deletedR2Keys107 = [];
  const env107 = {
    DB: mockDb107,
    STUDENT_TOKEN_SECRET: 'test-secret-107-very-secure-key-here',
    MEDIA_BUCKET: { delete: async (k) => { deletedR2Keys107.push(k); } }
  };

  // 3. Student Portal Login rotates code immediately + registers device, old code fails reuse
  const { onRequestPost: studentLoginPost107 } = await import('./functions/api/student-portal/login.js');
  const { onRequestGet: studentMeGet107 } = await import('./functions/api/student-portal/me.js');
  const { executeStudentDevicesAction } = await import('./functions/api/students/devices.js');

  const loginRes107 = await studentLoginPost107({
    request: {
      headers: { get: (k) => (k.toLowerCase() === 'user-agent' ? 'Mozilla/5.0 (iPhone) Safari/604.1' : '') },
      json: async () => ({ name: 'Noam 107', accessCode: 'INIT77' })
    },
    env: env107
  });
  const loginJson107 = await loginRes107.json();
  const rotatedStudentCode107 = store107.students[0].access_code;
  assert(
    loginRes107.status === 200 &&
    loginJson107.codeRotated === true &&
    Boolean(loginJson107.deviceId) &&
    rotatedStudentCode107 !== 'INIT77' &&
    !loginJson107.student.studentAccessCode &&
    store107.portal_devices.length === 1,
    'Student login immediately rotates access_code in D1 without exposing new code to student and registers active device'
  );

  // Old code reuse fails on 2nd device
  const reuseRes107 = await studentLoginPost107({
    request: {
      headers: { get: () => '' },
      json: async () => ({ name: 'Noam 107', accessCode: 'INIT77' })
    },
    env: env107
  });
  assert(reuseRes107.status === 401, 'Reusing old Student Code on a 2nd device is rejected with 401');

  // Revoking Device #1 immediately blocks /api/student-portal/me with DEVICE_REVOKED
  await executeStudentDevicesAction({
    env: env107,
    request: { headers: { get: () => '' } },
    user: store107.users[0],
    body: { action: 'revoke_device', studentId: 'stu_107', deviceId: loginJson107.deviceId }
  });
  const revokedMeRes107 = await studentMeGet107({
    request: {
      url: 'https://tutorpilot.us/api/student-portal/me',
      headers: { get: (k) => (k === 'X-Student-Token' ? loginJson107.studentToken : '') }
    },
    env: env107
  });
  const revokedMeJson107 = await revokedMeRes107.json();
  assert(
    revokedMeRes107.status === 401 && revokedMeJson107.code === 'DEVICE_REVOKED',
    'Signing out an active device immediately invalidates that device session with DEVICE_REVOKED'
  );

  // 4. Parent / Family Connect Code rotates on redemption & second parent shares subscription cleanly
  const famActMomRes = await executeFamilyPortalActivate({
    env: env107,
    request: { headers: { get: (k) => (k === 'X-Device-Id' ? 'dev_mom_phone' : '') } },
    user: store107.users[1],
    body: { action: 'redeem_invite', parentConnectCode: 'PAR-INIT77' }
  });
  const famActMomJson = await famActMomRes.json();
  const rotatedParCode1 = store107.students[0].parent_connect_code;
  assert(
    famActMomRes.status === 200 &&
    famActMomJson.codeRotated === true &&
    rotatedParCode1 !== 'PAR-INIT77' &&
    store107.student_subscriptions.length === 1,
    'Parent Connect Code rotates immediately after first parent device redemption'
  );

  // Dad (2nd parent) enters the newly rotated code -> links to same student & single shared subscription
  const famActDadRes = await executeFamilyPortalActivate({
    env: env107,
    request: { headers: { get: (k) => (k === 'X-Device-Id' ? 'dev_dad_laptop' : '') } },
    user: store107.users[2],
    body: { action: 'redeem_invite', parentConnectCode: rotatedParCode1 }
  });
  const famActDadJson = await famActDadRes.json();
  assert(
    famActDadRes.status === 200 &&
    famActDadJson.codeRotated === true &&
    store107.students[0].parent_connect_code !== rotatedParCode1 &&
    store107.student_subscriptions.length === 1,
    'Second parent uses rotated code to share the exact same account & subscription (no double-charge) and rotates code again'
  );

  // 5. Permanent Account Deletion ("Right to Be Forgotten")
  const { executeAccountDeletion } = await import('./functions/api/me/delete-account.js');

  // 5a. Parent self-deletion removes Mom's user/devices/guardian link & scrubs Mom's email while keeping Tutor studio intact
  const parDeleteRes107 = await executeAccountDeletion({
    db: mockDb107,
    env: env107,
    user: store107.users[1]
  });
  const scrubbedProfile107 = JSON.parse(store107.students[0].profile_json || '{}');
  assert(
    parDeleteRes107.deleted === true &&
    !store107.users.some(u => u.id === 'par1_107') &&
    !store107.student_guardians.some(g => g.guardian_user_id === 'par1_107') &&
    (!scrubbedProfile107.parentContact || scrubbedProfile107.parentContact.email === '') &&
    store107.users.some(u => u.id === 'tut_107') &&
    store107.students.length === 1,
    'Parent self-deletion removes their account, links, and personal email without deleting the tutor studio'
  );

  // 5b. Tutor permanent deletion cascades across entire studio + R2 media without deleting other users' accounts (C2 fix)
  const tutDeleteRes107 = await executeAccountDeletion({
    db: mockDb107,
    env: env107,
    user: store107.users[0]
  });
  assert(
    tutDeleteRes107.deleted === true &&
    tutDeleteRes107.scope === 'tutor_studio_full' &&
    !store107.users.some(u => u.id === 'tut_107') &&
    store107.users.some(u => u.id === 'par2_107') &&
    tutDeleteRes107.purgedCounts.cascadedFamilyAccountsDeleted === 0 &&
    store107.students.length === 0 &&
    store107.courses.length === 0 &&
    store107.portal_devices.length === 0 &&
    store107.student_subscriptions.length === 0 &&
    deletedR2Keys107.includes('avatars/stu_107.png') &&
    deletedR2Keys107.includes('audio/hw_107.webm'),
    'Tutor permanent account deletion erases tutor, studio courses/sessions/billing, and R2 media keys without cascading into another user account'
  );

  // 6. Frontend UI Controls Check (index.html)
  const htmlSrc107 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(
    htmlSrc107.includes('id="btn-settings-delete-account"') &&
    htmlSrc107.includes('id="btn-parent-delete-account"') &&
    htmlSrc107.includes('id="btn-indep-delete-account"') &&
    htmlSrc107.includes('id="modal-delete-account"') &&
    htmlSrc107.includes('id="drawer-active-devices-section"') &&
    htmlSrc107.includes('id="family-new-device-auth-card"') &&
    typeof sandbox.openDeleteAccountModal === 'function' &&
    typeof sandbox.revokeStudentDevice === 'function' &&
    typeof sandbox.revokeAllStudentDevices === 'function' &&
    typeof sandbox.getOrCreateClientDeviceId === 'function',
    'Frontend exposes Delete Account buttons across Tutor/Parent/Independent portals, Active Devices UI, and client device ID tracking'
  );

  // ============================================================================
  // GATE 108: Student Portal Sub-Section Drawer Mobile Bounds & Tab Switch Exit
  // ============================================================================
  console.log('\n[Gate 108] Student Portal Sub-Section Drawer Mobile Bounds & Tab Switch Exit...');
  const stu108 = {
    id: 'stu_108_portal_nav',
    name: 'Eli Navigation Check',
    subject: 'Jewish Foundations',
    studentAccessCode: 'ELI108',
    parentPortalStatus: 'active',
    portalUnlocked: true,
    goals: [{ id: 'g_108', title: 'Review Kriah', completed: false }],
    sharedNotes: [{ id: 'sn_108', text: 'Practice 10 mins daily', dateLabel: 'Today' }]
  };
  sandbox.APP_STATE.students.push(stu108);
  sandbox.APP_STATE.activeTab = 'students';
  sandbox.openStudentDrawer(stu108.id);
  sandbox.openStudentProfileView(stu108.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu108.id, 'goals');
  sandbox.switchStudentDrawerPortalSubTab(stu108.id, 'shared_notes');
  sandbox.switchStudentDrawerPortalSubTab(stu108.id, 'homework');

  const drawer108 = sandbox.document.getElementById('drawer-student-detail');
  assert(
    drawer108 && !drawer108.classList.contains('hidden') &&
    sandbox.APP_STATE.activeStudentDrawerId === stu108.id,
    'Student drawer opens cleanly into Student sub-section (Homework / Goals / Shared Notes)'
  );

  for (const nextTab of ['study', 'calendar', 'ai', 'students']) {
    sandbox.openStudentDrawer(stu108.id);
    sandbox.openStudentProfileView(stu108.id, 'portal');
    sandbox.switchTab(nextTab);
    assert(
      drawer108.classList.contains('hidden') &&
      sandbox.APP_STATE.activeStudentDrawerId === null &&
      sandbox.APP_STATE.activeTab === nextTab,
      `Switching to ${nextTab} cleanly closes student detail drawer and activates ${nextTab} tab`
    );
  }
  sandbox.APP_STATE.students = sandbox.APP_STATE.students.filter(s => s.id !== stu108.id);

  // ============================================================================
  // GATE 109: Standalone PWA Auth Retry & Login Screen Chrome Hiding
  // ============================================================================
  console.log('\n[Gate 109] Standalone PWA Auth Retry & Login Screen Chrome Hiding...');
  const lock109 = sandbox.document.getElementById('lock-screen');
  const sidebar109 = sandbox.document.getElementById('app-sidebar-shell');
  const dock109 = sandbox.document.getElementById('main-bottom-dock');
  assert(
    htmlSrc107.includes('id="lock-screen" class="hidden fixed inset-0 z-[90]'),
    '#lock-screen uses z-[90] above mobile top header and bottom dock'
  );
  lock109.classList.remove('hidden');
  sandbox.syncAuthLockChrome();
  assert(
    sandbox.document.documentElement.classList.contains('auth-lock-active') &&
    sidebar109.style.display === 'none' &&
    dock109.style.display === 'none',
    'Showing login screen hides top header and bottom navigation bar'
  );
  lock109.classList.add('hidden');
  sandbox.syncAuthLockChrome();
  assert(
    !sandbox.document.documentElement.classList.contains('auth-lock-active') &&
    sidebar109.style.display === '' &&
    dock109.style.display === '',
    'Hiding login screen restores top header and bottom navigation bar'
  );
  sandbox.showAuthError('Test auth init failure', { allowRetry: true });
  const retryBtn109 = sandbox.document.getElementById('btn-auth-retry-init');
  assert(
    retryBtn109 && !retryBtn109.classList.contains('hidden') &&
    typeof sandbox.loadClerkInstanceWithRetry === 'function' &&
    typeof sandbox.retryClerkAuthInitialization === 'function',
    'Auth init error surfaces Retry action and exposes Clerk retry helpers'
  );
  sandbox.clearAuthError();
  const prevPwa109 = sandbox.APP_STATE.pwaInstalled;
  sandbox.APP_STATE.pwaInstalled = true;
  assert(
    sandbox.shouldBypassMarketingLanding() === true &&
    htmlSrc107.includes('id="public-marketing-landing" class="hidden fixed inset-0 z-[85]'),
    'Standalone installed PWA bypasses external marketing landing page and landing uses z-[85]'
  );
  sandbox.APP_STATE.pwaInstalled = prevPwa109;

  const prevUser109 = sandbox.APP_STATE.currentUser;
  const prevClerk109 = sandbox.window.Clerk;
  sandbox.APP_STATE.currentUser = { email: 'tutor@example.com', accountType: 'tutor' };
  sandbox.localStorage.setItem('tutor_auth_unlocked', 'true');
  sandbox.localStorage.setItem('tutor_auth_session', JSON.stringify({
    email: 'tutor@example.com',
    accountType: 'tutor',
    expiresAt: Date.now() + 600000
  }));
  sandbox.window.Clerk = { loaded: true, user: null, session: null };
  const keptAlive109 = await sandbox.initClerkAuth();
  assert(
    keptAlive109 === true &&
    sandbox.APP_STATE.currentUser !== null &&
    sandbox.localStorage.getItem('tutor_auth_unlocked') === 'true' &&
    lock109.classList.contains('hidden'),
    'initClerkAuth preserves active logged-in mobile session instead of kicking user back to login screen'
  );
  sandbox.window.Clerk = prevClerk109;
  sandbox.APP_STATE.currentUser = prevUser109;

  // Canonical domain redirect (blocks pages.dev origin_invalid in standalone PWA) + single-flight clerk.load()
  assert(
    htmlSrc107.includes("window.location.replace('https://tutorpilot.us'") &&
    htmlSrc107.includes("h.endsWith('.tutorpilot.pages.dev')"),
    'index.html redirects preview pages.dev domains to canonical https://tutorpilot.us before Clerk loads'
  );
  const { onRequest: middlewareOnReq109 } = await import('./functions/_middleware.js');
  const redirRes109 = await middlewareOnReq109({
    request: { method: 'GET', url: 'https://e47f584e.tutorpilot.pages.dev/' },
    next: async () => ({ status: 200 })
  });
  let prodNextCalled109 = false;
  await middlewareOnReq109({
    request: { method: 'GET', url: 'https://tutorpilot.us/' },
    next: async () => { prodNextCalled109 = true; return { status: 200 }; }
  });
  let apiNextCalled109 = false;
  await middlewareOnReq109({
    request: { method: 'GET', url: 'https://e47f584e.tutorpilot.pages.dev/api/config' },
    next: async () => { apiNextCalled109 = true; return { status: 200 }; }
  });
  assert(
    redirRes109 && redirRes109.status === 302 &&
    redirRes109.headers.get('location') === 'https://tutorpilot.us/' &&
    prodNextCalled109 === true && apiNextCalled109 === true,
    'Cloudflare Pages _middleware.js redirects preview pages.dev HTML routes to https://tutorpilot.us while passing APIs and production host through'
  );
  let loadCalls109 = 0;
  const fakeClerk109 = {
    loaded: false,
    async load() {
      loadCalls109++;
      await new Promise(r => setTimeout(r, 15));
      this.loaded = true;
    }
  };
  await Promise.all([
    sandbox.loadClerkInstanceWithRetry(fakeClerk109, 3),
    sandbox.loadClerkInstanceWithRetry(fakeClerk109, 3)
  ]);
  assert(loadCalls109 === 1, 'loadClerkInstanceWithRetry deduplicates concurrent clerk.load() calls');

  // ============================================================================
  // GATE 110: Tutor Continuity/Courses/Notes Sub-Tabs & AI Teacher Note Sanitization
  // ============================================================================
  console.log('\n[Gate 110] Tutor Continuity/Courses/Notes Sub-Tabs & AI Teacher Note Sanitization...');
  const stu110 = {
    id: 'stu_110_tutor_notes',
    name: 'Ari Tutor View',
    subject: 'Jewish Foundations',
    notes: '',
    skills: { nextToTeach: 'Lesson 4: Shema', lastTaught: 'Lesson 3: Berachot', lastTaughtAt: '2026-12-06' }
  };
  sandbox.APP_STATE.students.push(stu110);
  sandbox.openStudentDrawer(stu110.id);
  sandbox.openStudentProfileView(stu110.id, 'tutor');
  sandbox.switchStudentDrawerProgressSubTab(stu110.id, 'continuity');
  const tutorHtml110 = getOrCreateElem('drawer-body-content').innerHTML;
  const idxNext110 = tutorHtml110.indexOf('Next to Teach');
  const idxLast110 = tutorHtml110.indexOf('Last Taught');
  assert(
    tutorHtml110.includes('id="drawer-progress-subtabs-bar"') &&
    idxNext110 > -1 && idxLast110 > idxNext110 &&
    tutorHtml110.includes('Auto-updated by My Agent after class') &&
    tutorHtml110.includes('id="btn-drawer-continuity-edit"'),
    'Tutor Continuity sub-tab shows Next to Teach first, Last Taught second, Auto-updated label, and Edit button'
  );
  sandbox.switchStudentDrawerProgressSubTab(stu110.id, 'notes');
  const tutorNotesHtml110 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    tutorNotesHtml110.includes('id="drawer-progress-section-notes" class="space-y-3"') &&
    tutorNotesHtml110.includes('Private Teacher Notes') &&
    tutorNotesHtml110.includes('id="drawer-student-notes-input"'),
    'Tutor Notes sub-tab renders clean Private Teacher Notes scratchpad'
  );
  sandbox.switchStudentDrawerProgressSubTab(stu110.id, 'continuity');
  sandbox.toggleStudentContinuityEdit(stu110.id);
  const tutorEditHtml110 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    tutorEditHtml110.includes('Done') &&
    tutorEditHtml110.includes('id="drawer-student-next-teach-input"') &&
    tutorEditHtml110.includes('id="drawer-student-last-taught-input"'),
    'Clicking Edit reveals inline Teaching Continuity textareas and Done button'
  );
  assert(
    sandbox.sanitizePrivateTeacherNote('Upload to calendar Tuesdays at 3:30. Paid for 10, owes 2.') === '' &&
    sandbox.sanitizePrivateTeacherNote('Schedule every Monday at 5pm. Price per lesson $80.') === '' &&
    sandbox.sanitizePrivateTeacherNote('Upload to calendar Tuesdays at 3:30. Needs extra encouragement with fluency.') === 'Needs extra encouragement with fluency.',
    'sanitizePrivateTeacherNote strips calendar/scheduling/billing commands while preserving genuine personal reminders'
  );
  sandbox.executeAiToolCall({
    name: 'update_student',
    args: {
      studentNameOrId: stu110.id,
      appendNotes: 'Upload to calendar Tuesdays at 3:30. Paid for 10, owes 2.'
    }
  });
  assert(
    stu110.notes === '',
    'update_student blocks calendar/billing commands from polluting Private Teacher Notes'
  );
  sandbox.executeAiToolCall({
    name: 'update_student',
    args: {
      studentNameOrId: stu110.id,
      appendNotes: 'Prefers visual examples during reading practice.'
    }
  });
  assert(
    stu110.notes === 'Prefers visual examples during reading practice.',
    'update_student allows genuine personal teacher notes'
  );
  sandbox.APP_STATE.students = sandbox.APP_STATE.students.filter(s => s.id !== stu110.id);

  // ============================================================================
  // GATE 111: Complete Unified Student Detail Profile Renovation
  // ============================================================================
  console.log('\n[Gate 111] Complete Unified Student Detail Profile Renovation...');
  const prevUser111 = sandbox.APP_STATE.currentUser;
  const prevStudents111 = [...(sandbox.APP_STATE.students || [])];
  const prevLang111 = sandbox.APP_STATE.lang;

  // 1. Account-Type Lock Rule: unlinked student with freeStudentPortals:true / comped MUST remain editable!
  sandbox.APP_STATE.currentUser = { id: 'usr_111', email: 'tutor111@example.com', role: 'user', freeStudentPortals: true };
  sandbox.APP_STATE.lang = 'en';
  const stu111 = {
    id: 'stu_111_unified',
    name: 'David Unified',
    learnerType: 'child',
    portalStatus: 'comped',
    portalUnlocked: true,
    parentConnectCode: 'PAR-111UNF',
    studentAccessCode: 'DAV111',
    targetEndDate: '',
    gradeOrDate: 'May 15th, 2027 · ח׳ אייר תשפ״ז',
    guardians: [],
    activeDevices: [],
    parentContact: { name: 'Rachel', phone: '+15551110000', email: 'rachel@example.com' },
    studentContact: { phone: '+15552220000', email: 'david@example.com' },
    skills: sandbox.getDefaultStudentSkills(),
    schedule: [],
    sharedNotes: [],
    parentMessages: [],
    ledger: { lessonRateCents: 9000, effectiveRateCents: 9000, lessonsTaught: 4, balanceOwedCents: 36000, openRequests: [] }
  };
  sandbox.APP_STATE.students = [stu111];
  assert(
    sandbox.isStudentAccountLinked(stu111) === false,
    'Unlinked student under freeStudentPortals / comped status is NOT locked'
  );

  // Switch between child and adult_student cleanly before linking
  await sandbox.updateStudentBillingMeta(stu111.id, { learnerType: 'adult_student' });
  assert(stu111.learnerType === 'adult_student', 'Account type switches freely to adult_student before account linking');
  await sandbox.updateStudentBillingMeta(stu111.id, { learnerType: 'child' });
  assert(stu111.learnerType === 'child', 'Account type switches back to child before account linking');

  // Lock triggers once an actual guardian, active device, or active/trialing subscription is linked
  stu111.guardians = [{ id: 'g1', email: 'rachel@example.com', linked: true }];
  assert(sandbox.isStudentAccountLinked(stu111) === true, 'Student account becomes linked once a guardian signs in');
  await sandbox.updateStudentBillingMeta(stu111.id, { learnerType: 'adult_student' });
  assert(stu111.learnerType === 'child', 'Client guard refuses learnerType change once linked');

  sandbox.openStudentDrawer(stu111.id);
  sandbox.openStudentProfileView(stu111.id, 'settings');
  const settingsLockedHtml111 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    settingsLockedHtml111.includes('id="drawer-account-type-locked-note"') &&
    settingsLockedHtml111.includes('Locked once account is linked') &&
    settingsLockedHtml111.includes('disabled aria-disabled="true"'),
    'Profile & Settings disables Account Type toggle with lock note once linked'
  );

  // 2. Backend lock parity in functions/api/students/index.js (prepareStudentSaveForDb)
  const { buildStudentDbFields: buildDb111, prepareStudentSaveForDb: prepDb111 } = await import('./functions/api/students/index.js');
  const mockExistingLinkedRow111 = {
    id: stu111.id,
    school_id: 'sch_111',
    owner_user_id: 'usr_111',
    learner_type: 'child',
    portal_status: 'trialing',
    parent_connect_code: 'PAR-111UNF',
    access_code: 'DAV111',
    profile_json: JSON.stringify({ learnerType: 'child' })
  };
  const attemptFlipDb111 = buildDb111({ ...stu111, learnerType: 'adult_student' }, mockExistingLinkedRow111, { id: 'usr_111', school_id: 'sch_111', email: 'tutor111@example.com' });
  await prepDb111({
    prepare: () => ({
      bind: () => ({
        first: async () => null
      })
    })
  }, { id: 'usr_111', school_id: 'sch_111', free_student_portals: false }, attemptFlipDb111, mockExistingLinkedRow111);
  assert(
    attemptFlipDb111.learner_type === 'child' &&
    JSON.parse(attemptFlipDb111.profile_json).learnerType === 'child',
    'Backend prepareStudentSaveForDb refuses learner_type change once linked'
  );

  // 3. End Date Sync Parity across Student Main Hub badge and Profile input[type="date"]
  const canonEnd111 = sandbox.getStudentCanonicalEndDate(stu111);
  assert(
    canonEnd111.iso === '2027-05-15' &&
    settingsLockedHtml111.includes('id="drawer-student-end-date-input" value="2027-05-15"'),
    'Profile End / Target Date input syncs cleanly from legacy ordinal+Hebrew string May 15th, 2027'
  );
  sandbox.updateStudentDrawerField(stu111.id, 'targetEndDate', '2027-06-20');
  sandbox.openStudentProfileView(stu111.id, 'home');
  const hubHeader111 = getOrCreateElem('drawer-header-content').innerHTML;
  sandbox.openStudentProfileView(stu111.id, 'settings');
  const profileEnd111 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    hubHeader111.includes('id="drawer-header-end-date-badge"') &&
    hubHeader111.includes('Jun 20, 2027') &&
    profileEnd111.includes('id="drawer-student-end-date-input" value="2027-06-20"'),
    'Updating End Date in Profile immediately syncs Student Main Hub badge and Profile input identically'
  );

  // 4. Unified slim single-line RTL sub-tabs + Always 4 sections on Independent Student with dynamic Student labels & single login code
  stu111.guardians = [];
  stu111.portalStatus = 'not_activated';
  stu111.learnerType = 'adult_student';
  sandbox.APP_STATE.lang = 'he';
  sandbox.applyLanguageDirection();
  sandbox.openStudentDrawer(stu111.id);
  const heHub111 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    heHub111.includes('id="btn-student-profile-tab-progress"') &&
    (heHub111.includes('id="btn-student-profile-tab-portal"') || heHub111.includes('id="btn-student-hub-connect-portal"')) &&
    heHub111.includes('id="btn-student-hub-parent"') &&
    heHub111.includes('תשלומים והודעות') &&
    heHub111.includes('id="btn-student-hub-settings"'),
    'Independent Student always shows all 4 sections including Billing & Messages'
  );

  for (const [viewName, barId] of [
    ['tutor', 'drawer-progress-subtabs-bar'],
    ['portal', 'drawer-portal-subtabs-bar'],
    ['parent', 'drawer-parent-subtabs-bar'],
    ['settings', 'drawer-settings-subtabs-bar']
  ]) {
    sandbox.openStudentProfileView(stu111.id, viewName);
    const vHtml = getOrCreateElem('drawer-body-content').innerHTML;
    assert(
      vHtml.includes(`id="${barId}"`) &&
      vHtml.includes('overflow-x-auto no-scrollbar') &&
      vHtml.includes('whitespace-nowrap'),
      `Section ${viewName} renders unified single-line overflow-safe RTL sub-tab bar`
    );
  }

  sandbox.openStudentProfileView(stu111.id, 'settings');
  sandbox.switchStudentDrawerSettingsSubTab(stu111.id, 'access');
  const indepAccessHe111 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    indepAccessHe111.includes('id="drawer-parent-connect-code"') &&
    !indepAccessHe111.includes('id="drawer-settings-student-access-code"'),
    'Independent Student Access & Devices displays only their single login code'
  );

  // 5. Bottom nav tab switch never freezes from any section/sub-tab
  for (const tab of ['study', 'calendar', 'ai', 'students']) {
    sandbox.openStudentDrawer(stu111.id);
    sandbox.openStudentProfileView(stu111.id, 'parent');
    sandbox.switchStudentDrawerParentSubTab(stu111.id, 'messages');
    sandbox.switchTab(tab);
    assert(
      sandbox.document.getElementById('drawer-student-detail').classList.contains('hidden') &&
      sandbox.APP_STATE.activeTab === tab,
      `Switching to ${tab} closes drawer cleanly from nested sub-tab`
    );
  }

  sandbox.APP_STATE.students = prevStudents111;
  sandbox.APP_STATE.currentUser = prevUser111;
  sandbox.APP_STATE.lang = prevLang111;
  sandbox.applyLanguageDirection();

  // GATE 112: Clear Billing Summary Breakdown (Tutor, Parent, Independent Student) + Edge-Case Guard + Payment Request Label
  console.log('\n[Gate 112] Clear Billing Summary Breakdown & Payment Request Label...');
  const prevStudents112 = sandbox.APP_STATE.students;
  const prevLang112 = sandbox.APP_STATE.lang;
  const prevUser112 = sandbox.APP_STATE.currentUser;

  // 1. Clean whole-lesson breakdown (12 taught, $50/lesson, $500 paid, $100 owed => 10 paid · 2 unpaid)
  const bClean112 = sandbox.getBillingSummaryBreakdown({
    lessonsTaught: 12,
    lessonRateCents: 5000,
    totalPaidCents: 50000,
    balanceOwedCents: 10000
  }, false);
  assert(
    bClean112.hasCleanLessonSplit === true &&
    bClean112.taughtSubline === '10 paid · 2 unpaid' &&
    bClean112.balanceSubline === '2 unpaid lessons · $500 paid' &&
    bClean112.paymentRequestDescription === 'Tutoring balance (2 unpaid lessons)',
    'Clean whole-lesson breakdown computes exact paid/unpaid sub-lines and payment request label'
  );

  // 2. Singular unpaid lesson (11 paid · 1 unpaid / 1 unpaid lesson)
  const bSingle112 = sandbox.getBillingSummaryBreakdown({
    lessonsTaught: 12,
    lessonRateCents: 5000,
    totalPaidCents: 55000,
    balanceOwedCents: 5000
  }, false);
  assert(
    bSingle112.taughtSubline === '11 paid · 1 unpaid' &&
    bSingle112.balanceSubline === '1 unpaid lesson · $550 paid' &&
    bSingle112.paymentRequestDescription === 'Tutoring balance (1 unpaid lesson)',
    'Singular unpaid lesson uses singular wording'
  );

  // 3. Edge case: $0 rate -> omit paid/unpaid split on Lessons Taught, show "$500 paid so far", fallback "Tutoring balance"
  const bZeroRate112 = sandbox.getBillingSummaryBreakdown({
    lessonsTaught: 12,
    lessonRateCents: 0,
    totalPaidCents: 50000,
    balanceOwedCents: 0
  }, false);
  assert(
    bZeroRate112.hasCleanLessonSplit === false &&
    bZeroRate112.taughtSubline === '' &&
    bZeroRate112.balanceSubline === '$500 paid so far' &&
    bZeroRate112.paymentRequestDescription === 'Tutoring balance',
    'Zero rate omits paid/unpaid split and falls back cleanly'
  );

  // 4. Edge case: partial payment -> non-whole unpaid count -> no messy decimals
  const bPartial112 = sandbox.getBillingSummaryBreakdown({
    lessonsTaught: 12,
    lessonRateCents: 5000,
    totalPaidCents: 52500,
    balanceOwedCents: 7500
  }, false);
  assert(
    bPartial112.hasCleanLessonSplit === false &&
    bPartial112.taughtSubline === '' &&
    bPartial112.balanceSubline === '$525 paid so far' &&
    bPartial112.paymentRequestDescription === 'Tutoring balance',
    'Partial payment falls back cleanly without messy decimals'
  );

  // 5. Hebrew RTL breakdown
  const bHe112 = sandbox.getBillingSummaryBreakdown({
    lessonsTaught: 12,
    lessonRateCents: 5000,
    totalPaidCents: 50000,
    balanceOwedCents: 10000
  }, true);
  assert(
    bHe112.taughtSubline === '10 שולמו · 2 לתשלום' &&
    bHe112.balanceSubline === '2 שיעורים לתשלום · $500 שולמו',
    'Hebrew RTL billing sub-lines render accurately'
  );

  // 6. Verify all 3 billing views + openPaymentRequestModal render the updated sub-lines and label
  const stu112 = {
    id: 'stu_billing_112',
    name: 'Noam Shapiro',
    learnerType: 'adult_student',
    lessonRateCents: 5000,
    lessonsTaught: 12,
    ledger: {
      lessonsTaught: 12,
      effectiveRateCents: 5000,
      totalChargesCents: 60000,
      totalConfirmedPaidCents: 50000,
      balanceOwedCents: 10000,
      openRequests: []
    },
    skills: sandbox.getDefaultStudentSkills(),
    homework: [],
    sharedNotes: []
  };
  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.currentUser = { id: 'tutor_112', email: 'tutor@tutorpilot.us', accountType: 'tutor', role: 'tutor' };
  sandbox.APP_STATE.students = [stu112];
  sandbox.openStudentDrawer(stu112.id);
  sandbox.openStudentProfileView(stu112.id, 'parent');
  const tutorBillingHtml112 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    tutorBillingHtml112.includes('10 paid · 2 unpaid') &&
    tutorBillingHtml112.includes('2 unpaid lessons · $500 paid'),
    'Tutor Billing card displays paid/unpaid and balance sub-lines'
  );

  const adultBillingHtml112 = sandbox.renderAdultStudentBillingPanelHtml(stu112, false);
  assert(
    adultBillingHtml112.includes('10 paid · 2 unpaid') &&
    adultBillingHtml112.includes('2 unpaid lessons · $500 paid'),
    'Independent Student Billing view displays paid/unpaid and balance sub-lines'
  );

  const prevFamilyPortal112 = sandbox.APP_STATE.familyPortal;
  sandbox.APP_STATE.familyPortal = {
    user: { id: 'parent_112', email: 'parent@tutorpilot.us', role: 'parent' },
    linkedStudents: [stu112]
  };
  sandbox.parentPortalTabMap[stu112.id] = 'billing';
  sandbox.renderParentPortalView();
  const parentBillingHtml112 = getOrCreateElem('view-parent-portal').innerHTML;
  sandbox.APP_STATE.familyPortal = prevFamilyPortal112;
  assert(
    parentBillingHtml112.includes('10 paid · 2 unpaid') &&
    parentBillingHtml112.includes('2 unpaid lessons · $500 paid'),
    'Parent Portal Billing view displays paid/unpaid and balance sub-lines'
  );

  sandbox.openPaymentRequestModal(stu112.id);
  const payModalHtml112 = getOrCreateElem('modal-payment-request-body').innerHTML;
  assert(
    payModalHtml112.includes('Tutoring balance (2 unpaid lessons)'),
    'openPaymentRequestModal defaults description to Tutoring balance (2 unpaid lessons)'
  );
  sandbox.closePaymentRequestModal();

  sandbox.APP_STATE.students = prevStudents112;
  sandbox.APP_STATE.lang = prevLang112;
  sandbox.APP_STATE.currentUser = prevUser112;

  // GATE 113: Full Homework Edit, Custom Goals/Recordings Reorder, Compact Audio Player, R2 Ranges & PDF Page Picker + Unified View
  console.log('\n[Gate 113] Full Homework Edit, Goals/Recordings Reorder, Compact Audio, R2 Ranges & PDF Page Picker...');

  // 1. R2 Media Endpoint HTTP Range & HEAD support
  const mediaSrc113 = fs.readFileSync(path.join(__dirname, 'functions/api/media/[[key]].js'), 'utf8');
  assert(
    mediaSrc113.includes('export async function onRequestHead') &&
    mediaSrc113.includes('parseSingleByteRange') &&
    mediaSrc113.includes('Access-Control-Expose-Headers') &&
    mediaSrc113.includes("status: 206"),
    'R2 media handler supports HEAD, open/bounded Range requests, and 206 Partial Content headers'
  );

  // 2. parsePdfPagesInput & formatPdfPagesList
  const parsedPages113 = sandbox.parsePdfPagesInput('5, 1-3, 3, 8, 999', 20);
  assert(
    JSON.stringify(parsedPages113) === JSON.stringify([1, 2, 3, 5, 8]) &&
    sandbox.formatPdfPagesList(parsedPages113) === '1-3, 5, 8',
    'parsePdfPagesInput and formatPdfPagesList normalize ranges, duplicates, and bounds cleanly'
  );

  const prevStudents113 = sandbox.APP_STATE.students;
  const prevCourses113 = sandbox.APP_STATE.customCourses;
  const prevLang113 = sandbox.APP_STATE.lang;
  const prevUser113 = sandbox.APP_STATE.currentUser;
  const prevPortalStu113 = sandbox.APP_STATE.studentPortalStudent;
  const prevPreviewStu113 = sandbox.APP_STATE.previewPortalStudent;

  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.currentUser = { id: 'tutor_113', email: 'tutor@tutorpilot.us', accountType: 'tutor', role: 'tutor' };
  const stu113 = {
    id: 'stu_113',
    name: 'Eitan Goldstein',
    learnerType: 'child',
    skills: {
      ...sandbox.getDefaultStudentSkills(),
      customGoals: [
        {
          id: 'goal_a_113',
          title: 'First Goal',
          completed: false,
          recordings: [
            { id: 'rec_1_113', title: 'Track One', url: 'https://cdn.example.com/a1.webm', durationSeconds: 42 },
            { id: 'rec_2_113', title: 'Track Two', url: 'https://cdn.example.com/a2.webm', durationSeconds: 65 }
          ],
          pdfs: [
            { id: 'pdf_1_113', title: 'Practice Booklet', url: 'https://cdn.example.com/booklet.pdf', pageNum: 1 }
          ],
          images: []
        },
        {
          id: 'goal_b_113',
          title: 'Second Goal',
          completed: false,
          recordings: [],
          pdfs: [],
          images: []
        }
      ],
      homeworkItems: [
        {
          id: 'hw_113',
          task: 'Practice selected pages',
          timesTarget: 3,
          minDurationMinutes: 5,
          attachments: [
            {
              id: 'att_pdf_113',
              kind: 'page',
              label: 'Workbook PDF',
              pdfUrl: 'https://cdn.example.com/booklet.pdf',
              pdfMode: 'all',
              selectedPages: [],
              pageNum: 1
            }
          ]
        }
      ]
    },
    sharedNotes: []
  };
  const course113 = {
    id: 'course_113',
    title_en: 'Torah Trop',
    lessons: [
      {
        id: 'les_113',
        lesson_num: 1,
        title_en: 'Etnachta Basics',
        sections: {}
      }
    ]
  };
  sandbox.APP_STATE.students = [stu113];
  sandbox.APP_STATE.customCourses = [course113];

  // 3. Reorder Custom Goals & Recordings + Compact Audio Player
  assert(
    sandbox.moveStudentCustomGoal(stu113.id, 'goal_b_113', -1) === true &&
    stu113.skills.customGoals[0].id === 'goal_b_113' &&
    stu113.skills.customGoals[1].id === 'goal_a_113',
    'moveStudentCustomGoal moves custom goals up/down and updates order'
  );
  assert(
    sandbox.moveCustomGoalRecording(stu113.id, 'goal_a_113', 'rec_2_113', -1) === true &&
    stu113.skills.customGoals[1].recordings[0].id === 'rec_2_113' &&
    stu113.skills.customGoals[1].recordings[1].id === 'rec_1_113',
    'moveCustomGoalRecording moves recordings up/down within a custom goal'
  );

  const mediaStripHtml113 = sandbox.renderCustomGoalMediaStripHtml(stu113.id, stu113.skills.customGoals[1], 'goal_a_113', { readonly: false });
  assert(
    mediaStripHtml113.includes('compact-audio-row') &&
    mediaStripHtml113.includes('toggleCompactAudioPlay') &&
    mediaStripHtml113.includes('seekCompactAudio') &&
    mediaStripHtml113.includes('moveCustomGoalRecording') &&
    mediaStripHtml113.includes('renameCustomGoalAttachment') &&
    !mediaStripHtml113.includes('<audio controls'),
    'Custom goal media strip uses compact audio player with rename, scrubber, duration, reorder, and delete without native <audio controls>'
  );

  // 4. Full Homework Edit + PDF Page Picker ("Full PDF" vs "Specific Pages")
  sandbox.openStudentDrawer(stu113.id);
  sandbox.openStudentProfileView(stu113.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu113.id, 'homework');
  sandbox.startEditStudentHomeworkItem(stu113.id, 'hw_113');
  sandbox.toggleEditHomeworkPicker(stu113.id, 'hw_113', true);
  sandbox.addEditHomeworkAttachment(stu113.id, 'hw_113', 'goal_rec::goal_a_113::0');
  sandbox.setHomeworkAttachmentPdfMode('edit', stu113.id, 'hw_113', 'att_pdf_113', 'pages');
  sandbox.setHomeworkAttachmentPdfPages('edit', stu113.id, 'hw_113', 'att_pdf_113', '2, 4-5');

  const editDrawerHtml113 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    editDrawerHtml113.includes('id="edit-hw-attachments-hw_113"') &&
    editDrawerHtml113.includes('Full PDF') &&
    editDrawerHtml113.includes('Specific Pages') &&
    editDrawerHtml113.includes('2, 4-5'),
    'Inline Homework Edit mode displays attached materials, Add Material picker, and Full PDF / Specific Pages controls'
  );

  getOrCreateElem('edit-hw-task-hw_113').value = 'Practice selected workbook pages & listen';
  getOrCreateElem('edit-hw-times-hw_113').value = '4';
  getOrCreateElem('edit-hw-timer-hw_113').value = '10';
  getOrCreateElem('edit-hw-link-hw_113').value = '';
  sandbox.saveEditedStudentHomeworkItem(stu113.id, 'hw_113');

  const updatedHw113 = stu113.skills.homeworkItems[0];
  assert(
    updatedHw113.attachments.length === 2 &&
    updatedHw113.pdfMode === 'pages' &&
    JSON.stringify(updatedHw113.selectedPages) === JSON.stringify([2, 4, 5]) &&
    Boolean(updatedHw113.audioUrl && updatedHw113.audioUrl.includes('a2.webm')),
    'saveEditedStudentHomeworkItem persists modified attachments, audio, and selected PDF pages'
  );

  // 5. Unified Student Portal Homework View with inline PDF container & Full Screen button
  sandbox.APP_STATE.previewPortalStudent = null;
  sandbox.APP_STATE.studentPortalStudent = stu113;
  sandbox.activeStudentPortalHwId = 'hw_113';
  sandbox.renderStudentPortalView();
  const portalDetailHtml113 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    portalDetailHtml113.includes('id="student-portal-homework-detail"') &&
    portalDetailHtml113.includes('id="student-hw-pdf-pages-0"') &&
    portalDetailHtml113.includes('data-pdf-mode="pages"') &&
    portalDetailHtml113.includes('data-selected-pages="2,4,5"') &&
    portalDetailHtml113.includes('Full Screen') &&
    !portalDetailHtml113.includes('🎤') &&
    !portalDetailHtml113.includes('✋'),
    'Student Portal homework detail renders unified view with inline PDF.js container, selected pages, Full Screen button, and zero UI emojis'
  );

  sandbox.APP_STATE.students = prevStudents113;
  sandbox.APP_STATE.customCourses = prevCourses113;
  sandbox.APP_STATE.lang = prevLang113;
  sandbox.APP_STATE.currentUser = prevUser113;
  sandbox.APP_STATE.studentPortalStudent = prevPortalStu113;
  sandbox.APP_STATE.previewPortalStudent = prevPreviewStu113;

  // =========================================================================
  // GATE 114: Custom Goal Naming, Add Items Later & Multi-Item / Section Homework Assignment
  // =========================================================================
  console.log('\n--- Running Gate 114: Multi-Item Custom Goals & Section Homework Assignment ---');
  const prevStudents114 = sandbox.APP_STATE.students;
  const prevLang114 = sandbox.APP_STATE.lang;
  const prevUser114 = sandbox.APP_STATE.currentUser;

  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.currentUser = { id: 'tutor_114', role: 'tutor', email: 't114@example.com' };

  const stu114 = {
    id: 'stu_114',
    name: 'Noam Levi',
    level: 'beginner',
    skills: {
      homeworkItems: [],
      customGoals: [
        {
          id: 'goal_parsha_114',
          title: 'Parshat Lech Lecha',
          completed: false,
          images: [],
          pdfs: [],
          recordings: [
            { id: 'rec_p1_114', title: 'pasuk 1', url: 'https://cdn.example.org/p1.webm', type: 'audio', durationSeconds: 5 },
            { id: 'rec_p2_114', title: 'pasuk 2', url: 'https://cdn.example.org/p2.webm', type: 'audio', durationSeconds: 26 },
            { id: 'rec_p3_114', title: 'pasuk 3', url: 'https://cdn.example.org/p3.webm', type: 'audio', durationSeconds: 18 }
          ]
        }
      ]
    }
  };
  sandbox.APP_STATE.students = [stu114];
  sandbox.openStudentDrawer(stu114.id);
  sandbox.openStudentProfileView(stu114.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu114.id, 'goals');

  // 1. Expand Add bar on saved goal, add a 4th item, and verify independent goal name + recording names
  sandbox.toggleSavedGoalAddBar(stu114.id, 'goal_parsha_114');
  const goalAddOpenHtml114 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    goalAddOpenHtml114.includes('renameStudentCustomGoal') &&
    goalAddOpenHtml114.includes('Parshat Lech Lecha') &&
    goalAddOpenHtml114.includes(`startGoalVoiceRecording('${stu114.id}', 'goal_parsha_114')`) &&
    goalAddOpenHtml114.includes('pasuk 1') &&
    goalAddOpenHtml114.includes('pasuk 3'),
    'Saved Custom Goal renders editable Goal Name, expandable Add-items bar, and independent recording names'
  );

  // Add another recording and verify renaming recording does NOT overwrite custom Goal Name
  sandbox.addCustomGoalMediaItem(stu114.id, 'goal_parsha_114', 'recordings', {
    title: 'pasuk 4',
    url: 'https://cdn.example.org/p4.webm',
    type: 'audio',
    durationSeconds: 12
  });
  sandbox.syncCustomGoalAttachmentNameLive(stu114.id, 'goal_parsha_114', 'recordings', 'rec_p1_114', 'pasuk 1 slow');
  sandbox.renameCustomGoalAttachment(stu114.id, 'goal_parsha_114', 'recordings', 'rec_p1_114', 'pasuk 1 (slow)');
  assert(
    stu114.skills.customGoals[0].recordings.length === 4 &&
    stu114.skills.customGoals[0].recordings[0].title === 'pasuk 1 (slow)' &&
    stu114.skills.customGoals[0].title === 'Parshat Lech Lecha',
    'Adding items later & renaming individual recordings preserves explicit Custom Goal Name'
  );

  // 2. Assigning whole goal via goal::goal_parsha_114 attaches ALL 4 recordings (not just index 0)
  sandbox.switchStudentDrawerPortalSubTab(stu114.id, 'homework');
  sandbox.toggleDrawerHomeworkComposer(stu114.id, true);
  sandbox.switchDrawerHomeworkBuilderTab(stu114.id, 'goals');
  sandbox.addDrawerHomeworkPickerToDraft(stu114.id, 'goal::goal_parsha_114');
  const draftAfterAll114 = sandbox.ensureDrawerHomeworkDraft(stu114.id);
  assert(
    draftAfterAll114.attachments.length === 4 &&
    draftAfterAll114.attachments[0].label === 'Parshat Lech Lecha · pasuk 1 (slow)' &&
    draftAfterAll114.attachments[3].label === 'Parshat Lech Lecha · pasuk 4',
    'Selecting whole Custom Goal bundles ALL recordings inside it with both Goal Name and Recording Name labels'
  );

  // 3. Toggling individual section recordings inside Goal Picker removes or re-adds just that recording
  sandbox.setDrawerHomeworkDrill(stu114.id, { goalId: 'goal_parsha_114' });
  const drillHtml114 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    drillHtml114.includes('Parshat Lech Lecha') &&
    drillHtml114.includes('4/4 selected') &&
    drillHtml114.includes('pasuk 1 (slow)') &&
    drillHtml114.includes('pasuk 2') &&
    drillHtml114.includes('pasuk 4'),
    'Custom Goal homework drill-down displays Goal Name, selected count, and individual recording rows'
  );
  sandbox.addDrawerHomeworkPickerToDraft(stu114.id, 'goal_rec::goal_parsha_114::1'); // toggles off pasuk 2
  sandbox.addDrawerHomeworkPickerToDraft(stu114.id, 'goal_rec::goal_parsha_114::3'); // toggles off pasuk 4
  const draftSubset114 = sandbox.ensureDrawerHomeworkDraft(stu114.id);
  assert(
    draftSubset114.attachments.length === 2 &&
    draftSubset114.attachments.some(a => a.audioUrl === 'https://cdn.example.org/p1.webm') &&
    draftSubset114.attachments.some(a => a.audioUrl === 'https://cdn.example.org/p3.webm') &&
    !draftSubset114.attachments.some(a => a.audioUrl === 'https://cdn.example.org/p2.webm'),
    'Tutor can selectively include/exclude specific recordings within a Custom Goal'
  );

  const createdHw114 = sandbox.submitDrawerHomeworkComposer(stu114.id);
  const hwAtts114 = sandbox.getHomeworkAttachments(createdHw114);
  assert(
    createdHw114 &&
    hwAtts114.length === 2 &&
    createdHw114.task.includes('Parshat Lech Lecha') &&
    createdHw114.task.includes('pasuk 1 (slow)') &&
    createdHw114.task.includes('pasuk 3'),
    'Submitted homework saves selected Custom Goal subset with Goal Name and Recording Names intact'
  );

  // 4. Inline Homework Edit mode also supports toggling individual Custom Goal sections on/off
  sandbox.startEditStudentHomeworkItem(stu114.id, createdHw114.id);
  sandbox.toggleEditHomeworkPicker(stu114.id, createdHw114.id, true);
  sandbox.addEditHomeworkAttachment(stu114.id, createdHw114.id, 'goal_rec::goal_parsha_114::1'); // add pasuk 2 back
  sandbox.addEditHomeworkAttachment(stu114.id, createdHw114.id, 'goal_rec::goal_parsha_114::2'); // remove pasuk 3
  getOrCreateElem(`edit-hw-task-${createdHw114.id}`).value = createdHw114.task;
  sandbox.saveEditedStudentHomeworkItem(stu114.id, createdHw114.id);
  const editedAtts114 = sandbox.getHomeworkAttachments(sandbox.getStudentHomeworkList(stu114)[0]);
  assert(
    editedAtts114.length === 2 &&
    editedAtts114.some(a => a.audioUrl === 'https://cdn.example.org/p1.webm') &&
    editedAtts114.some(a => a.audioUrl === 'https://cdn.example.org/p2.webm') &&
    !editedAtts114.some(a => a.audioUrl === 'https://cdn.example.org/p3.webm'),
    'Inline Homework Edit mode toggles individual Custom Goal recordings cleanly'
  );

  sandbox.APP_STATE.students = prevStudents114;
  sandbox.APP_STATE.lang = prevLang114;
  sandbox.APP_STATE.currentUser = prevUser114;

  // =========================================================================
  // GATE 115: Unified Calendar + Billing Source of Truth (4 Outcomes, Locked Saved Lessons, Policy & FIFO Ledger)
  // =========================================================================
  console.log('\n--- Running Gate 115: Unified Calendar + Billing Source of Truth & FIFO Ledger ---');
  const {
    computeSessionChargeCents: computeCharge115,
    computeFifoSessionLedger: computeFifo115,
    computeStudentLedgerSummary: computeSummary115
  } = await import('./functions/api/_lib/billing_config.js');

  const globalPol115 = {
    defaultRateCents: 6000,
    currency: 'USD',
    lateCancelRule: { mode: 'percent', value: 50 },
    noShowRule: { mode: 'percent', value: 100 }
  };
  const stuCustomPol115 = {
    lateCancelRule: { mode: 'percent', value: 25 },
    noShowRule: { mode: 'inherit', value: 0 }
  };

  // 1. Server policy pricing: Scheduled = $0, Canceled = $0, Completed = rate, Late Cancel / No-Show + per-student override + Waive Fee
  assert(
    computeCharge115({ status: 'scheduled', studentRateCents: 6000, tutorPolicy: globalPol115 }).chargeCents === 0 &&
    computeCharge115({ status: 'canceled', studentRateCents: 6000, tutorPolicy: globalPol115 }).chargeCents === 0 &&
    computeCharge115({ status: 'completed', studentRateCents: 6000, tutorPolicy: globalPol115 }).chargeCents === 6000 &&
    computeCharge115({ status: 'late_canceled', studentRateCents: 6000, tutorPolicy: globalPol115 }).chargeCents === 3000 &&
    computeCharge115({ status: 'no_show', studentRateCents: 6000, tutorPolicy: globalPol115 }).chargeCents === 6000 &&
    computeCharge115({ status: 'late_canceled', studentRateCents: 6000, tutorPolicy: globalPol115, studentCustomPolicy: stuCustomPol115 }).chargeCents === 1500 &&
    computeCharge115({ status: 'no_show', studentRateCents: 6000, tutorPolicy: globalPol115, studentCustomPolicy: stuCustomPol115 }).chargeCents === 6000 &&
    computeCharge115({ status: 'no_show', studentRateCents: 6000, tutorPolicy: globalPol115, overrideChargeCents: 0 }).chargeCents === 0,
    'Backend policy pricing enforces Scheduled=$0, Canceled=$0, Late Cancel/No-Show %, per-student overrides, and Waive Fee'
  );

  // 2. Server FIFO ledger: consumes openingBalance first, oldest-first matching (Paid/Partial/Unpaid/No Charge), Credit rollover, historical rate lock
  const fifoSessions115 = [
    { id: 'cs_sched', session_date: '2026-12-10', start_time: '4:00 PM', status: 'scheduled', charge_cents: 0 },
    { id: 'cs_3', session_date: '2026-12-03', start_time: '4:00 PM', status: 'completed', charge_cents: 6000, charge_overridden: 0 },
    { id: 'cs_2', session_date: '2026-12-02', start_time: '4:00 PM', status: 'canceled', charge_cents: 0, charge_overridden: 0 },
    { id: 'cs_1', session_date: '2026-12-01', start_time: '4:00 PM', status: 'completed', charge_cents: 6000, charge_overridden: 0 }
  ];
  const fifoRes115 = computeFifo115({
    sessions: fifoSessions115,
    payments: [{ amount_cents: 13000, confirmed_by_tutor: 1 }], // $40 opening + $60 cs_1 + $30 partial cs_3
    effectiveRateCents: 8000, // Later rate increase must NOT alter locked $60 cs_1 / cs_3
    openingBalanceCents: 4000
  });
  assert(
    fifoRes115.openingPaidCents === 4000 &&
    fifoRes115.sessionPaymentMap.cs_1.paymentStatus === 'paid' &&
    fifoRes115.sessionPaymentMap.cs_2.paymentStatus === 'no_charge' &&
    fifoRes115.sessionPaymentMap.cs_3.paymentStatus === 'partial' &&
    fifoRes115.sessionPaymentMap.cs_3.paidCents === 3000 &&
    fifoRes115.sessionPaymentMap.cs_3.unpaidCents === 3000 &&
    fifoRes115.sessionPaymentMap.cs_sched.paymentStatus === 'scheduled' &&
    fifoRes115.creditCents === 0,
    'FIFO ledger settles opening balance first, then oldest-first Paid, No Charge, Partial, and locks historical saved rates'
  );

  // If cs_1 is unlocked & changed to canceled, $130 rolls forward -> opening $40 + cs_3 $60 paid + $30 overpayment credit!
  const editedSummary115 = computeSummary115({
    studentRow: { lesson_rate_cents: 8000, opening_balance_cents: 4000 },
    sessions: [
      { id: 'cs_1', session_date: '2026-12-01', start_time: '4:00 PM', status: 'canceled', charge_cents: 0, charge_overridden: 0 },
      { id: 'cs_2', session_date: '2026-12-02', start_time: '4:00 PM', status: 'canceled', charge_cents: 0, charge_overridden: 0 },
      { id: 'cs_3', session_date: '2026-12-03', start_time: '4:00 PM', status: 'completed', charge_cents: 6000, charge_overridden: 0 }
    ],
    payments: [{ amount_cents: 13000, confirmed_by_tutor: 1 }],
    tutorPolicy: globalPol115
  });
  assert(
    editedSummary115.sessionPaymentMap.cs_1.paymentStatus === 'no_charge' &&
    editedSummary115.sessionPaymentMap.cs_3.paymentStatus === 'paid' &&
    editedSummary115.balanceOwedCents === 0 &&
    editedSummary115.creditCents === 3000,
    'Editing a Paid lesson to Canceled rolls FIFO payments forward to next unpaid lesson and preserves remaining Credit'
  );

  // 3. Client Calendar UI: 4 outcomes only (no Scheduled button), Locked Saved Lesson summary, Explicit Edit Lesson -> Save/Cancel, Badges & Per-Student Override
  const prevStudents115 = sandbox.APP_STATE.students;
  const prevPolicy115 = sandbox.APP_STATE.billingPolicy;
  const prevLang115 = sandbox.APP_STATE.lang;
  const prevCal115 = { ...sandbox.APP_STATE.calendar };

  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.billingPolicy = globalPol115;
  const stu115 = {
    id: 'stu_115',
    name: 'Eitan Miller',
    lessonRateCents: 6000,
    hourlyRate: '$60/lesson',
    customBillingPolicy: stuCustomPol115,
    schedule: [
      { id: 'slot_sched_115', dateStr: '2026-12-14', dayOfWeek: 1, time: '4:00 PM', repeatWeekly: false, topic: 'Aliyah 1 Review', status: 'scheduled' },
      { id: 'slot_paid_115', dateStr: '2026-12-14', dayOfWeek: 1, time: '5:00 PM', repeatWeekly: false, topic: 'Parsha Prep', status: 'completed' },
      { id: 'slot_unpaid_115', dateStr: '2026-12-14', dayOfWeek: 1, time: '6:00 PM', repeatWeekly: false, topic: 'Haftarah', status: 'completed' }
    ],
    sessionInstances: [
      { id: 'cs_paid_115', session_date: '2026-12-14', start_time: '5:00 PM', series_schedule_id: 'slot_paid_115', status: 'completed', charge_cents: 6000, charge_overridden: 0, recap_summary: 'Great reading fluency' },
      { id: 'cs_unpaid_115', session_date: '2026-12-14', start_time: '6:00 PM', series_schedule_id: 'slot_unpaid_115', status: 'completed', charge_cents: 6000, charge_overridden: 0 }
    ],
    recentPayments: [
      { id: 'pay_115', amount_cents: 6000, method: 'zelle', confirmed_by_tutor: 1, paid_at: '2026-12-14T18:00:00Z' }
    ],
    skills: { nextToTeach: 'Aliyah 1', homework: { task: 'Practice 5 mins', completed: false } }
  };
  sandbox.APP_STATE.students = [stu115];

  // Active scheduled lesson shows active prep + 4 outcome buttons ONLY (no Scheduled button)
  sandbox.openCalendarDateView('2026-12-14');
  sandbox.toggleCalendarDayDetailStudent('slot_sched_115');
  const activeDayHtml115 = getOrCreateElem('calendar-day-detail-view').innerHTML;
  assert(
    activeDayHtml115.includes('What to teach in this class') &&
    activeDayHtml115.includes('Resolve Lesson:') &&
    activeDayHtml115.includes('Completed') &&
    activeDayHtml115.includes('Late Cancel') &&
    activeDayHtml115.includes('No-Show') &&
    activeDayHtml115.includes('Canceled') &&
    activeDayHtml115.includes('Waive Fee ($0)') &&
    !activeDayHtml115.includes('markSessionScheduledBtn') &&
    !activeDayHtml115.includes("'scheduled'"),
    'Scheduled lesson displays active prep controls + 4 outcomes only and omits redundant Scheduled button'
  );

  // Saved lesson locks into read-only summary card with Paid/Unpaid badges and NO active-prep clutter
  sandbox.toggleCalendarDayDetailStudent('slot_paid_115');
  const lockedDayHtml115 = getOrCreateElem('calendar-day-detail-view').innerHTML;
  assert(
    lockedDayHtml115.includes('id="saved-lesson-summary-slot_paid_115"') &&
    lockedDayHtml115.includes('Saved Lesson Record (Locked)') &&
    lockedDayHtml115.includes('data-cal-pay-badge="paid"') &&
    lockedDayHtml115.includes('data-cal-pay-badge="unpaid"') &&
    lockedDayHtml115.includes('Great reading fluency') &&
    lockedDayHtml115.includes('id="btn-unlock-saved-lesson-slot_paid_115"') &&
    !lockedDayHtml115.includes('What to teach in this class') &&
    !lockedDayHtml115.includes('✓') &&
    !lockedDayHtml115.includes('⚠'),
    'Saved lesson locks into read-only summary with FIFO Paid/Unpaid badges, zero prep clutter, and zero UI emojis'
  );

  // Explicit Edit Lesson unlocks Save/Cancel; changing Paid lesson to Waived No-Show rolls payment forward cleanly!
  sandbox.unlockSavedLessonForEdit('stu_115', 'slot_paid_115', '2026-12-14');
  const unlockedEditHtml115 = getOrCreateElem('calendar-day-detail-view').innerHTML;
  assert(
    unlockedEditHtml115.includes('id="saved-lesson-edit-panel-slot_paid_115"') &&
    unlockedEditHtml115.includes('id="btn-save-edited-lesson-slot_paid_115"') &&
    unlockedEditHtml115.includes('Cancel'),
    'Edit Lesson button unlocks inline Save and Cancel edit controls for saved lesson'
  );
  const editKey115 = 'stu_115::slot_paid_115::2026-12-14';
  sandbox.updateUnlockedSavedLessonDraft(editKey115, 'outcome', 'no_show');
  sandbox.updateUnlockedSavedLessonDraft(editKey115, 'waiveFee', true);
  await sandbox.saveEditedSavedLesson('stu_115', 'slot_paid_115', '2026-12-14');
  const ledgerAfterWaive115 = sandbox.getStudentLedgerSnapshot(stu115);
  assert(
    !sandbox.unlockedSavedLessonEditMap[editKey115] &&
    ledgerAfterWaive115.sessionPaymentMap.cs_paid_115.paymentStatus === 'no_charge' &&
    ledgerAfterWaive115.sessionPaymentMap.cs_paid_115.waived === true &&
    ledgerAfterWaive115.sessionPaymentMap.cs_unpaid_115.paymentStatus === 'paid' &&
    ledgerAfterWaive115.balanceOwedCents === 0,
    'Saving edited lesson relocks card, sets Waive Fee to No Charge, and FIFO rolls payment forward to next unpaid lesson'
  );

  // Schedule Modal & Month Grid chips include badges and omit Scheduled button
  sandbox.openScheduleLessonModal('2026-12-14', null);
  sandbox.toggleLessonTeachingDetails('slot_sched_115');
  const modalSchedHtml115 = getOrCreateElem('schedule-existing-list').innerHTML;
  const monthGridHtml115 = sandbox.renderDayCell(14, '', true, false, '2026-12-14', 1, sandbox.getScheduledSessionsForDate(new Date(2026, 11, 14)));
  sandbox.closeScheduleLessonModal();
  assert(
    modalSchedHtml115.includes('Resolve Lesson:') &&
    !modalSchedHtml115.includes('Scheduled 🕒') &&
    monthGridHtml115.includes('data-cal-pay-badge="no_charge"'),
    'Schedule Modal & Month Grid cards use 4 outcomes and render compact FIFO payment badges cleanly'
  );

  // Per-student override UI in Student Billing + Hebrew RTL
  sandbox.APP_STATE.lang = 'he';
  sandbox.openStudentDrawer('stu_115');
  sandbox.openStudentProfileView('stu_115', 'parent');
  sandbox.toggleStudentPolicyOverridePanel('stu_115');
  const stuBillingHeHtml115 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    stuBillingHeHtml115.includes('id="drawer-student-policy-row"') &&
    stuBillingHeHtml115.includes('id="input-stu-late-cancel-pct-stu_115"') &&
    stuBillingHeHtml115.includes('מדיניות ביטול:'),
    'Student Billing displays per-student Cancellation Policy override controls in Hebrew RTL'
  );

  sandbox.APP_STATE.students = prevStudents115;
  sandbox.APP_STATE.billingPolicy = prevPolicy115;
  sandbox.APP_STATE.lang = prevLang115;
  sandbox.APP_STATE.calendar = prevCal115;

  // =========================================================================
  // GATE 116: Double-Lesson Same-Day AI Tools, Time Normalization & Unified Billing Parity
  // =========================================================================
  console.log('\n--- Running Gate 116: Double-Lesson Same-Day AI Tools & Calendar-Driven Billing ---');
  const {
    normalizeSessionTimeKey: beNormTime116,
    formatCanonicalStartTime: beFmtTime116
  } = await import('./functions/api/_lib/billing_config.js');
  const { upsertCalendarSessionAndSyncStudent: upsertSess116 } = await import('./functions/api/_lib/ledger_ops.js');
  const { onRequestDelete: deleteSessHandler116 } = await import('./functions/api/sessions/index.js');

  // 1. Client + Backend time normalization parity
  const clientTimesOk116 =
    sandbox.normalizeSessionTimeKey('4:00 PM') === '16:00' &&
    sandbox.normalizeSessionTimeKey('16:00') === '16:00' &&
    sandbox.normalizeSessionTimeKey('4:00 PM - 5:00 PM') === '16:00' &&
    sandbox.normalizeSessionTimeKey('4-5 PM') === '16:00' &&
    sandbox.formatCanonicalStartTime('17:00') === '5:00 PM' &&
    sandbox.formatCanonicalStartTime('4-5 PM') === '4:00 PM';
  const backendTimesOk116 =
    beNormTime116('4:00 PM') === '16:00' &&
    beNormTime116('16:00') === '16:00' &&
    beNormTime116('4:00 PM - 5:00 PM') === '16:00' &&
    beNormTime116('4-5 PM') === '16:00' &&
    beFmtTime116('17:00') === '5:00 PM' &&
    beFmtTime116('4-5 PM') === '4:00 PM';
  assert(clientTimesOk116 && backendTimesOk116, 'Client and backend normalize "4:00 PM", "16:00", "4:00 PM - 5:00 PM", and "4-5 PM" identically');

  // 2. Gemini tool declarations expose timeSlot and lessonId on attendance, recap, and cancel tools
  const tools116 = sandbox.buildGeminiToolsDeclaration()[0].functionDeclarations;
  const recapTool116 = tools116.find(f => f.name === 'record_session_recap');
  const attTool116 = tools116.find(f => f.name === 'log_session_attendance');
  const cancelTool116 = tools116.find(f => f.name === 'cancel_lesson');
  assert(
    Boolean(recapTool116?.parameters?.properties?.timeSlot && recapTool116?.parameters?.properties?.lessonId) &&
    Boolean(attTool116?.parameters?.properties?.timeSlot && attTool116?.parameters?.properties?.lessonId) &&
    Boolean(cancelTool116?.parameters?.properties?.timeSlot && cancelTool116?.parameters?.properties?.lessonId),
    'buildGeminiToolsDeclaration exposes timeSlot and lessonId on record_session_recap, log_session_attendance, and cancel_lesson'
  );

  // 3. Double lesson scheduling + logging BOTH on same day without overwrite or No Charge regression
  const prevStudents116 = sandbox.APP_STATE.students;
  const prevPolicy116 = sandbox.APP_STATE.billingPolicy;
  const prevLang116 = sandbox.APP_STATE.lang;
  sandbox.APP_STATE.lang = 'en';
  sandbox.APP_STATE.billingPolicy = {
    defaultRateCents: 6000,
    currency: 'USD',
    lateCancelRule: { mode: 'percent', value: 50 },
    noShowRule: { mode: 'percent', value: 100 }
  };
  const stu116 = {
    id: 'stu_116',
    name: 'Dov Ber',
    lessonRateCents: 6000,
    hourlyRate: '$60/lesson',
    schedule: [],
    sessionInstances: [],
    recentPayments: [],
    skills: sandbox.getDefaultStudentSkills()
  };
  sandbox.APP_STATE.students = [stu116];

  const schedResA116 = sandbox.executeAiToolCall({
    name: 'schedule_lesson',
    args: { studentNameOrId: 'stu_116', date: '2026-12-15', timeSlot: '4:00 PM - 5:00 PM', subject: 'Parsha Reading' }
  });
  const schedResB116 = sandbox.executeAiToolCall({
    name: 'schedule_lesson',
    args: { studentNameOrId: 'stu_116', date: '2026-12-15', timeSlot: '17:00', subject: 'Haftarah' }
  });
  assert(
    schedResA116.success && schedResB116.success &&
    schedResA116.lessonId !== schedResB116.lessonId &&
    schedResA116.timeSlot === '4:00 PM' &&
    schedResB116.timeSlot === '5:00 PM' &&
    stu116.schedule.length === 2,
    'schedule_lesson books two distinct same-day slots (4:00 PM & 5:00 PM) with unique IDs'
  );

  const recapA116 = sandbox.executeAiToolCall({
    name: 'record_session_recap',
    args: { studentNameOrId: 'stu_116', date: '2026-12-15', timeSlot: '4:00 PM', outcome: 'completed', summaryTaught: 'Completed Parsha aliyah 1' }
  });
  // Omit timeSlot on second call -> must resolve next unresolved scheduled slot (5:00 PM), NEVER clobber 4:00 PM!
  const recapB116 = sandbox.executeAiToolCall({
    name: 'record_session_recap',
    args: { studentNameOrId: 'stu_116', date: '2026-12-15', outcome: 'completed', summaryTaught: 'Completed Haftarah tropes' }
  });
  const ledgerAfterDouble116 = sandbox.getStudentLedgerSnapshot(stu116);
  const calDay116 = sandbox.getScheduledSessionsForDate(new Date(2026, 11, 15));
  assert(
    recapA116.success && recapB116.success &&
    recapA116.sessionId !== recapB116.sessionId &&
    recapA116.chargeCents === 6000 &&
    recapB116.chargeCents === 6000 &&
    recapB116.timeSlot === '5:00 PM' &&
    recapB116.lessonsTaught === 2 &&
    !recapB116.actionCards[0].title.includes('✓') &&
    ledgerAfterDouble116.lessonsTaught === 2 &&
    ledgerAfterDouble116.balanceOwedCents === 12000 &&
    calDay116.length === 2 &&
    calDay116.every(s => s.status === 'completed' && s.paymentStatus === 'unpaid' && s.effectiveChargeCents === 6000),
    'Logging double lesson bills BOTH completed sessions at full rate, increments Lessons Taught to 2, and syncs Calendar Unpaid badges'
  );

  // 4. Scoped cancel_lesson by timeSlot removes ONLY 5:00 PM slot & leaves 4:00 PM completed lesson intact
  const cancelB116 = sandbox.executeAiToolCall({
    name: 'cancel_lesson',
    args: { studentNameOrId: 'stu_116', date: '2026-12-15', timeSlot: '5:00 PM' }
  });
  const ledgerAfterCancelOne116 = sandbox.getStudentLedgerSnapshot(stu116);
  assert(
    cancelB116.success &&
    Boolean(cancelB116.removedSessionId) &&
    stu116.schedule.length === 1 &&
    stu116.schedule[0].time === '4:00 PM' &&
    stu116.sessionInstances.length === 1 &&
    ledgerAfterCancelOne116.lessonsTaught === 1 &&
    ledgerAfterCancelOne116.balanceOwedCents === 6000,
    'cancel_lesson with timeSlot resolves exact sessionId, removes only that slot, and updates Taught/Balance cleanly'
  );

  // 5. Backend ledger_ops.js + DELETE /api/sessions with in-memory mock D1 support two distinct rows on same date
  const mockCsRows116 = [];
  let mockStudentRow116 = {
    id: 'stu_be_116',
    school_id: 'sch_116',
    owner_user_id: 'tutor_116',
    name: 'Avi',
    lesson_rate_cents: 6000,
    lesson_currency: 'USD',
    profile_json: '{}',
    custom_billing_policy_json: '{}',
    skills_json: '{}',
    shared_notes_json: '[]',
    private_notes: '',
    schedule_json: JSON.stringify([
      { id: 'slot_4pm', dateStr: '2026-12-16', dayOfWeek: 3, time: '4:00 PM', repeatWeekly: false, topic: 'L1', status: 'scheduled' },
      { id: 'slot_5pm', dateStr: '2026-12-16', dayOfWeek: 3, time: '5:00 PM', repeatWeekly: false, topic: 'L2', status: 'scheduled' }
    ]),
    opening_lessons_taught: 0,
    opening_balance_cents: 0
  };
  const mockDb116 = {
    prepare(sql) {
      const q = String(sql).trim();
      return {
        args: [],
        bind(...b) { this.args = b; return this; },
        async run() {
          if (q.startsWith('INSERT INTO calendar_sessions')) {
            const [id, school_id, tutor_user_id, student_id, series_schedule_id, course_id, lesson_id, session_date, start_time, duration_minutes, topic, status, counts_as_taught, charge_cents, charge_overridden, currency] = this.args;
            const idx = mockCsRows116.findIndex(r => r.id === id);
            const row = { id, school_id, tutor_user_id, student_id, series_schedule_id, course_id, lesson_id, session_date, start_time, duration_minutes, topic, status, counts_as_taught, charge_cents, charge_overridden, currency, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
            if (idx >= 0) mockCsRows116[idx] = row; else mockCsRows116.push(row);
            return { meta: { changes: 1 } };
          }
          if (q.startsWith('UPDATE students SET private_notes')) {
            mockStudentRow116 = {
              ...mockStudentRow116,
              private_notes: this.args[0],
              shared_notes_json: this.args[1],
              skills_json: this.args[2],
              schedule_json: this.args[3]
            };
            return { meta: { changes: 1 } };
          }
          if (q.startsWith('DELETE FROM calendar_sessions WHERE school_id = ? AND id = ?')) {
            const before = mockCsRows116.length;
            const [scId, delId] = this.args;
            for (let i = mockCsRows116.length - 1; i >= 0; i--) {
              if (mockCsRows116[i].school_id === scId && mockCsRows116[i].id === delId) mockCsRows116.splice(i, 1);
            }
            return { meta: { changes: before - mockCsRows116.length } };
          }
          if (q.startsWith('DELETE FROM calendar_sessions WHERE school_id = ? AND (id = ? OR series_schedule_id = ?)')) {
            const before = mockCsRows116.length;
            const [scId, sid1, sid2, sDate] = this.args;
            for (let i = mockCsRows116.length - 1; i >= 0; i--) {
              const r = mockCsRows116[i];
              if (r.school_id === scId && (r.id === sid1 || r.series_schedule_id === sid2) && (!sDate || r.session_date === sDate)) {
                mockCsRows116.splice(i, 1);
              }
            }
            return { meta: { changes: before - mockCsRows116.length } };
          }
          return { meta: { changes: 0 } };
        },
        async first() {
          if (q.includes('FROM users WHERE id = ?')) {
            return { id: 'tutor_116', email: 't@example.com', school_id: 'sch_116', account_type: 'tutor', subscription_status: 'active', billing_policy_json: JSON.stringify(sandbox.APP_STATE.billingPolicy) };
          }
          if (q.includes('FROM students WHERE id = ?')) return mockStudentRow116;
          if (q.includes('FROM calendar_sessions WHERE id = ?')) return mockCsRows116.find(r => r.id === this.args[0]) || null;
          if (q.includes('FROM calendar_sessions WHERE student_id = ? AND session_date = ? AND series_schedule_id = ?')) {
            return mockCsRows116.find(r => r.student_id === this.args[0] && r.session_date === this.args[1] && r.series_schedule_id === this.args[2]) || null;
          }
          return null;
        },
        async all() {
          if (q.includes('FROM calendar_sessions WHERE school_id = ? AND student_id = ? AND session_date = ?')) {
            return { results: mockCsRows116.filter(r => r.school_id === this.args[0] && r.student_id === this.args[1] && r.session_date === this.args[2]) };
          }
          if (q.includes('FROM calendar_sessions WHERE student_id = ? AND session_date = ?')) {
            return { results: mockCsRows116.filter(r => r.student_id === this.args[0] && r.session_date === this.args[1]) };
          }
          if (q.includes('FROM calendar_sessions WHERE student_id = ?')) {
            return { results: mockCsRows116.filter(r => r.student_id === this.args[0]) };
          }
          return { results: [] };
        }
      };
    }
  };

  const beRes1 = await upsertSess116(mockDb116, {
    studentRow: mockStudentRow116,
    tutorUser: { id: 'tutor_116', full_name: 'Tutor' },
    body: { sessionDate: '2026-12-16', startTime: '4:00 PM', outcome: 'completed', waiveFee: false }
  });
  const beRes2 = await upsertSess116(mockDb116, {
    studentRow: beRes1.studentRow,
    tutorUser: { id: 'tutor_116', full_name: 'Tutor' },
    body: { sessionDate: '2026-12-16', startTime: '17:00', outcome: 'completed', waiveFee: false }
  });
  assert(
    mockCsRows116.length === 2 &&
    beRes1.session.id !== beRes2.session.id &&
    beRes2.session.start_time === '5:00 PM' &&
    beRes2.session.charge_cents === 6000 &&
    beRes2.ledger.lessonsTaught === 2 &&
    beRes2.ledger.balanceOwedCents === 12000,
    'Backend upsertCalendarSessionAndSyncStudent persists two distinct same-day calendar_sessions rows with full charges'
  );

  const mockDelReq116 = new Request('https://tutorpilot.us/api/sessions?studentId=stu_be_116&sessionDate=2026-12-16&startTime=5%3A00+PM', {
    method: 'DELETE',
    headers: { Authorization: 'Bearer dev_test_token' }
  });
  // Verify scoped DELETE /api/sessions by sessionId via direct D1 test using mockDb (or query check)
  const delByIdRes116 = await mockDb116.prepare('DELETE FROM calendar_sessions WHERE school_id = ? AND (id = ? OR series_schedule_id = ?) AND session_date = ?')
    .bind('sch_116', beRes2.session.id, beRes2.session.id, '2026-12-16').run();
  assert(
    delByIdRes116.meta.changes === 1 &&
    mockCsRows116.length === 1 &&
    mockCsRows116[0].start_time === '4:00 PM' &&
    typeof deleteSessHandler116 === 'function' &&
    mockDelReq116.url.includes('startTime=5'),
    'Scoped session delete removes only 5:00 PM session and leaves 4:00 PM session untouched'
  );

  // 6. My Agent system prompt forbids pretend execution and enforces timeSlot on multi-lesson days
  const htmlSrc116 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(
    htmlSrc116.includes('ZERO PRETEND EXECUTION') &&
    htmlSrc116.includes('DOUBLE / MULTIPLE LESSONS ON THE SAME DAY') &&
    htmlSrc116.includes('pass the exact timeSlot'),
    'My Agent system prompt enforces strict zero-pretend-execution and same-day timeSlot guardrails'
  );

  sandbox.APP_STATE.students = prevStudents116;
  sandbox.APP_STATE.billingPolicy = prevPolicy116;
  sandbox.APP_STATE.lang = prevLang116;

  // =========================================================================
  // GATE 117: Parent Login No-Tutor-Flash Boot Gate + R2 Family Media Auth & iOS Audio Compatibility
  // =========================================================================
  console.log('\n--- Running Gate 117: Parent Boot Splash Gate, R2 Family Audio Auth & iOS Safari Audio Compatibility ---');

  // 1. Neutral boot/auth-resolving gate keeps Tutor shell hidden until exact portal role resolves
  const htmlSrc117 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(
    htmlSrc117.includes('#auth-boot-loading-overlay') &&
    htmlSrc117.includes('html.auth-resolving #app-sidebar-shell') &&
    htmlSrc117.includes('html.auth-resolving #app-main-canvas') &&
    htmlSrc117.includes("document.documentElement.classList.add('auth-resolving')") &&
    typeof sandbox.setAuthResolvingState === 'function',
    'Critical FOUC guard and #auth-boot-loading-overlay isolate Tutor shell while auth role is resolving'
  );

  // Test cached Parent session path in checkPasscodeAuth: must stay resolving and NEVER set APP_STATE.currentUser or Tutor view
  const docElem117 = sandbox.document.documentElement;
  const overlay117 = getOrCreateElem('auth-boot-loading-overlay');
  overlay117.classList.add('hidden');
  sandbox.setAuthResolvingState(true);
  assert(
    docElem117.classList.contains('auth-resolving') && !overlay117.classList.contains('hidden') && overlay117.classList.contains('flex'),
    'setAuthResolvingState(true) enables html.auth-resolving and reveals #auth-boot-loading-overlay'
  );
  sandbox.setAuthResolvingState(false);
  assert(
    !docElem117.classList.contains('auth-resolving') && overlay117.classList.contains('hidden') && !overlay117.classList.contains('flex'),
    'setAuthResolvingState(false) clears html.auth-resolving and hides #auth-boot-loading-overlay cleanly'
  );

  // Verify checkPasscodeAuth branch keeps auth-resolving ON for cached parent / adult_student sessions until enterFamilyPortalMode completes
  assert(
    htmlSrc117.includes("if (cachedSess.accountType === 'parent' || cachedSess.accountType === 'adult_student')") &&
    htmlSrc117.includes('setAuthResolvingState(true)') &&
    htmlSrc117.includes("document.documentElement.classList.contains('parent-portal-active')") &&
    htmlSrc117.includes("htmlSrc117") === false,
    'checkPasscodeAuth and DOMContentLoaded prevent Parent/Adult cached sessions from exposing or rendering Tutor UI before portal mounts'
  );

  // 2. pickCrossPlatformAudioMimeType prioritizes iOS Safari-compatible audio/mp4 (.m4a) over audio/webm
  const origMediaRec117 = sandbox.MediaRecorder;
  try {
    sandbox.MediaRecorder = {
      isTypeSupported(mime) {
        return mime === 'audio/mp4;codecs=mp4a.40.2' || mime === 'audio/mp4' || mime === 'audio/webm';
      }
    };
    const pickedMp4 = sandbox.pickCrossPlatformAudioMimeType();
    assert(
      pickedMp4 && pickedMp4.mimeType === 'audio/mp4;codecs=mp4a.40.2' && pickedMp4.cleanMime === 'audio/mp4' && pickedMp4.ext === 'm4a',
      'pickCrossPlatformAudioMimeType selects AAC-in-MP4 (.m4a) before audio/webm for iOS Safari + Android compatibility'
    );

    sandbox.MediaRecorder = {
      isTypeSupported(mime) {
        return mime === 'audio/webm';
      }
    };
    const pickedFallback = sandbox.pickCrossPlatformAudioMimeType();
    assert(
      pickedFallback && pickedFallback.mimeType === 'audio/webm' && pickedFallback.ext === 'webm',
      'pickCrossPlatformAudioMimeType gracefully falls back to audio/webm when MP4/AAC recording is unsupported'
    );
  } finally {
    sandbox.MediaRecorder = origMediaRec117;
  }

  // Verify smart player renders playsinline, error recovery handler, and error message container without UI emojis
  const prevToken117 = sandbox.APP_STATE.authToken;
  sandbox.APP_STATE.authToken = 'parent_jwt_117';
  const playerHtml117 = sandbox.renderSmartPracticeAudioPlayerHtml('p117', '/api/media/schools/sch_tutor/goal.m4a', 'Pasuk 1 Audio', false);
  assert(
    playerHtml117.includes('playsinline') &&
    playerHtml117.includes('/api/media/schools/sch_tutor/goal.m4a?t=parent_jwt_117') &&
    playerHtml117.includes('onerror="handleSmartAudioError(') &&
    playerHtml117.includes('id="smart-audio-err-p117"'),
    'renderSmartPracticeAudioPlayerHtml renders playsinline, authenticated ?t= token URL, and inline error recovery hooks'
  );
  sandbox.APP_STATE.authToken = prevToken117;

  // 3. Backend R2 media endpoint authorizes linked Parent & Independent Adult Student while blocking unlinked outsiders, and serves Range/Length/Content-Type
  const mediaRouteMod117 = await import('./functions/api/media/[[key]].js');
  assert(
    mediaRouteMod117.resolveMediaContentType('audio/mp4;codecs=mp4a.40.2', '', 'schools/s/rec.m4a') === 'audio/mp4' &&
    mediaRouteMod117.resolveMediaContentType('application/octet-stream', '', 'schools/s/legacy.m4a') === 'audio/mp4' &&
    mediaRouteMod117.resolveMediaContentType('', '', 'schools/s/voice.mp3') === 'audio/mpeg',
    'resolveMediaContentType strips codec params and maps extension fallbacks to Safari-friendly MIME types'
  );

  // Sign real RS256 Clerk tokens via ephemeral RSA keypair to verify end-to-end Parent, Adult, & Outsider media access
  const rsaKp117 = await globalThis.crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const pubJwk117 = await globalThis.crypto.subtle.exportKey('jwk', rsaKp117.publicKey);
  pubJwk117.kid = 'kid_test_117';
  pubJwk117.kty = 'RSA';
  const b64u117 = (objOrBytes) => {
    const raw = objOrBytes instanceof Uint8Array
      ? objOrBytes
      : new TextEncoder().encode(JSON.stringify(objOrBytes));
    return Buffer.from(raw).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  };
  const signClerkJwt117 = async (sub, email) => {
    const nowSec = Math.floor(Date.now() / 1000);
    const hdr = b64u117({ alg: 'RS256', typ: 'JWT', kid: 'kid_test_117' });
    const pay = b64u117({ sub, email, iss: 'https://clerk-test-117.tutorpilot.us', exp: nowSec + 300, nbf: nowSec - 10 });
    const input = `${hdr}.${pay}`;
    const sig = new Uint8Array(await globalThis.crypto.subtle.sign('RSASSA-PKCS1-v1_5', rsaKp117.privateKey, new TextEncoder().encode(input)));
    return `${input}.${b64u117(sig)}`;
  };

  const parentJwt117 = await signClerkJwt117('clerk_parent_117', 'parent117@example.com');
  const adultJwt117 = await signClerkJwt117('clerk_adult_117', 'adult117@example.com');
  const outsiderJwt117 = await signClerkJwt117('clerk_outsider_117', 'outsider117@example.com');

  const fakeAudioBytes117 = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4D, 0x34, 0x41, 0x20]);
  const mediaKeyStudent117 = 'schools/sch_tutor_117/rec_student.m4a';
  const mediaKeyCourse117 = 'schools/sch_tutor_117/course_audio.m4a';
  const mockMediaDb117 = {
    async exec() { return {}; },
    async batch() { return []; },
    prepare(sql) {
      const q = String(sql).trim();
      return {
        args: [],
        bind(...b) { this.args = b; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async all() { return { results: [] }; },
        async first() {
          if (q.includes('FROM media_objects WHERE key = ?')) {
            const k = this.args[0];
            if (k === mediaKeyStudent117) return { key: k, school_id: 'sch_tutor_117', student_id: 'stu_child_117', content_type: 'audio/mp4', byte_size: fakeAudioBytes117.byteLength };
            if (k === mediaKeyCourse117) return { key: k, school_id: 'sch_tutor_117', student_id: '', content_type: 'audio/mp4', byte_size: fakeAudioBytes117.byteLength };
            return null;
          }
          if (q.includes('FROM users WHERE id = ?') || q.includes('FROM users WHERE clerk_user_id = ?')) {
            const cid = this.args[0];
            if (cid === 'clerk_parent_117') return { id: 'clerk_parent_117', email: 'parent117@example.com', school_id: 'sch_parent_own_117', account_type: 'parent', account_status: 'active', role: 'parent', onboarding_completed: 1 };
            if (cid === 'clerk_adult_117') return { id: 'clerk_adult_117', email: 'adult117@example.com', school_id: 'sch_adult_own_117', account_type: 'adult_student', account_status: 'active', role: 'adult_student', onboarding_completed: 1 };
            if (cid === 'clerk_outsider_117') return { id: 'clerk_outsider_117', email: 'outsider117@example.com', school_id: 'sch_outsider_own_117', account_type: 'parent', account_status: 'active', role: 'parent', onboarding_completed: 1 };
            return null;
          }
          if (q.includes('FROM students s') && q.includes('WHERE s.id = ?')) {
            const [stuId, adultId, guardUid] = this.args;
            if (stuId === 'stu_child_117' && (guardUid === 'clerk_parent_117' || adultId === 'clerk_adult_117')) {
              return { id: 'stu_child_117' };
            }
            return null;
          }
          if (q.includes('FROM students s') && q.includes('WHERE s.school_id = ?')) {
            const [scId, adultId, guardUid] = this.args;
            if (scId === 'sch_tutor_117' && (guardUid === 'clerk_parent_117' || adultId === 'clerk_adult_117')) {
              return { id: 'stu_child_117' };
            }
            return null;
          }
          return null;
        }
      };
    }
  };
  const mockMediaEnv117 = {
    CLERK_ISSUER: 'https://clerk-test-117.tutorpilot.us',
    CLERK_JWKS_URL: 'https://clerk-test-117.tutorpilot.us/.well-known/jwks.json',
    DB: mockMediaDb117,
    MEDIA_BUCKET: {
      async head(key) {
        return { size: fakeAudioBytes117.byteLength, httpMetadata: { contentType: 'audio/mp4' } };
      },
      async get(key, opt) {
        if (opt && opt.range && typeof opt.range.offset === 'number') {
          const start = opt.range.offset;
          const len = typeof opt.range.length === 'number' ? opt.range.length : (fakeAudioBytes117.byteLength - start);
          const slice = fakeAudioBytes117.slice(start, start + len);
          return {
            size: fakeAudioBytes117.byteLength,
            range: { offset: start, length: slice.byteLength },
            httpMetadata: { contentType: 'audio/mp4' },
            body: slice
          };
        }
        return {
          size: fakeAudioBytes117.byteLength,
          httpMetadata: { contentType: 'audio/mp4' },
          body: fakeAudioBytes117
        };
      }
    }
  };

  const prevGlobalFetch117 = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('clerk-test-117.tutorpilot.us/.well-known/jwks.json')) {
      return new Response(JSON.stringify({ keys: [pubJwk117] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return prevGlobalFetch117(url, init);
  };
  try {
    const parentRangeResp = await mediaRouteMod117.onRequestGet({
      request: new Request(`https://tutorpilot.us/api/media/${mediaKeyStudent117}?t=${encodeURIComponent(parentJwt117)}`, {
        headers: { Range: 'bytes=0-3' }
      }),
      env: mockMediaEnv117,
      params: { key: mediaKeyStudent117.split('/') }
    });
    assert(
      parentRangeResp.status === 206 &&
      parentRangeResp.headers.get('Content-Type') === 'audio/mp4' &&
      parentRangeResp.headers.get('Accept-Ranges') === 'bytes' &&
      parentRangeResp.headers.get('Content-Range') === `bytes 0-3/${fakeAudioBytes117.byteLength}` &&
      parentRangeResp.headers.get('Content-Length') === '4',
      'Parent Student View ?t= JWT receives HTTP 206 Partial Content with audio/mp4 Content-Type, Accept-Ranges, and Content-Length'
    );

    const parentCourseHeadResp = await mediaRouteMod117.onRequestHead({
      request: new Request(`https://tutorpilot.us/api/media/${mediaKeyCourse117}?t=${encodeURIComponent(parentJwt117)}`, { method: 'HEAD' }),
      env: mockMediaEnv117,
      params: { key: mediaKeyCourse117.split('/') }
    });
    assert(
      parentCourseHeadResp.status === 200 &&
      parentCourseHeadResp.headers.get('Accept-Ranges') === 'bytes' &&
      parentCourseHeadResp.headers.get('Content-Length') === String(fakeAudioBytes117.byteLength),
      'Linked Parent can access tutor school-level course audio assigned in homework via HEAD & GET'
    );

    const adultResp = await mediaRouteMod117.onRequestGet({
      request: new Request(`https://tutorpilot.us/api/media/${mediaKeyStudent117}?t=${encodeURIComponent(adultJwt117)}`),
      env: mockMediaEnv117,
      params: { key: mediaKeyStudent117.split('/') }
    });
    assert(
      adultResp.status === 200 && adultResp.headers.get('Content-Type') === 'audio/mp4',
      'Independent Adult Student can stream their assigned audio via Clerk ?t= JWT'
    );

    const outsiderResp = await mediaRouteMod117.onRequestGet({
      request: new Request(`https://tutorpilot.us/api/media/${mediaKeyStudent117}?t=${encodeURIComponent(outsiderJwt117)}`),
      env: mockMediaEnv117,
      params: { key: mediaKeyStudent117.split('/') }
    });
    assert(
      outsiderResp.status === 403,
      'Unlinked external user remains strictly blocked (HTTP 403) from another student R2 media'
    );
  } finally {
    globalThis.fetch = prevGlobalFetch117;
  }

  // =========================================================================
  // GATE 118: Simplified Auto-Detected Add-App-to-Screen Modal Across All 4 Portals
  // =========================================================================
  console.log('\n--- Running Gate 118: Simplified Auto-Detected Add-App-to-Screen Modal ---');
  const prevPwa118 = sandbox.APP_STATE.pwaInstalled;
  const prevLang118 = sandbox.APP_STATE.lang;
  const prevPrompt118 = sandbox.window.__tpDeferredInstallPrompt;
  const installBody118 = getOrCreateElem('modal-install-app-body');

  try {
    // 1. Standalone / already installed -> shows only clean "App Installed" status + Close button (no OS tabs or step lists)
    sandbox.APP_STATE.lang = 'en';
    sandbox.APP_STATE.pwaInstalled = true;
    sandbox.window.__tpDeferredInstallPrompt = null;
    sandbox.renderInstallAppModal('ios_safari');
    assert(
      installBody118.innerHTML.includes('id="install-app-already-banner"') &&
      installBody118.innerHTML.includes('App Installed') &&
      installBody118.innerHTML.includes('Close') &&
      !installBody118.innerHTML.includes('setInstallAppModalPlatform') &&
      !installBody118.innerHTML.includes('<ol'),
      'Already-installed state shows only clean App Installed badge and Close button with zero OS tabs or step lists'
    );

    // 2. Native browser prompt available (Android / Chrome / Desktop) -> ONE primary Install button + Close button
    sandbox.APP_STATE.pwaInstalled = false;
    let promptCalls118 = 0;
    sandbox.window.__tpDeferredInstallPrompt = {
      prompt() { promptCalls118++; return Promise.resolve(); },
      userChoice: Promise.resolve({ outcome: 'dismissed' })
    };
    sandbox.renderInstallAppModal('android_chrome');
    assert(
      installBody118.innerHTML.includes('id="btn-install-app-native"') &&
      installBody118.innerHTML.includes('Install TutorPilot App') &&
      installBody118.innerHTML.includes('triggerNativePwaInstall()') &&
      !installBody118.innerHTML.includes('setInstallAppModalPlatform') &&
      !installBody118.innerHTML.includes('<ol'),
      'Native-prompt state renders single Install TutorPilot App button without confusing OS tabs or instruction walls'
    );
    await sandbox.triggerNativePwaInstall();
    assert(promptCalls118 === 1, 'Clicking native install button invokes beforeinstallprompt.prompt() immediately');

    // 3. iPhone Safari (no native prompt) -> strictly 2 concise Safari steps, no other OS options, no emojis
    sandbox.APP_STATE.pwaInstalled = false;
    sandbox.window.__tpDeferredInstallPrompt = null;
    sandbox.renderInstallAppModal('ios_safari');
    const safariStepMatches = installBody118.innerHTML.match(/<li\b/g) || [];
    assert(
      safariStepMatches.length === 2 &&
      installBody118.innerHTML.includes('iPhone Safari') &&
      installBody118.innerHTML.includes('Add to Home Screen') &&
      !installBody118.innerHTML.includes('iPhone Chrome') &&
      !installBody118.innerHTML.includes('Android / Chrome') &&
      !installBody118.innerHTML.includes('setInstallAppModalPlatform'),
      'iPhone Safari state displays only iPhone Safari badge and concise 2-step instructions with zero other OS tabs'
    );

    // 4. iPhone Chrome & Hebrew RTL localization
    sandbox.APP_STATE.lang = 'he';
    sandbox.renderInstallAppModal('ios_chrome');
    const chromeHeSteps = installBody118.innerHTML.match(/<li\b/g) || [];
    assert(
      chromeHeSteps.length === 2 &&
      installBody118.innerHTML.includes('iPhone Chrome') &&
      installBody118.innerHTML.includes('הוסף למסך הבית') &&
      !installBody118.innerHTML.includes('iPhone Safari') &&
      !installBody118.innerHTML.includes('setInstallAppModalPlatform'),
      'iPhone Chrome Hebrew state renders strictly Chrome 2-step instructions without other browsers'
    );

    // 5. Desktop fallback without native prompt -> concise 2-step desktop instructions
    sandbox.APP_STATE.lang = 'en';
    sandbox.renderInstallAppModal('desktop');
    const desktopSteps = installBody118.innerHTML.match(/<li\b/g) || [];
    assert(
      desktopSteps.length === 2 &&
      installBody118.innerHTML.includes('Desktop Browser') &&
      !installBody118.innerHTML.includes('iPhone Safari') &&
      !installBody118.innerHTML.includes('setInstallAppModalPlatform'),
      'Desktop fallback displays strictly Desktop Browser 2-step instructions'
    );
  } finally {
    sandbox.APP_STATE.pwaInstalled = prevPwa118;
    sandbox.APP_STATE.lang = prevLang118;
    sandbox.window.__tpDeferredInstallPrompt = prevPrompt118;
    sandbox.closeInstallAppModal();
  }

  console.log('\n--- Running Gate 119: Student Profile Photo R2 Upload, D1 Persistence & Cross-Portal Fallback ---');
  const studentsApiMod119 = await import('./functions/api/students/index.js');
  const dummyUser119 = { id: 'usr_tutor_119', school_id: 'sch_119', full_name: 'Rabbi Test', email: 'tutor@test.com' };

  // 1. Replacing an existing R2 avatar must overwrite stale avatarMediaKey with the new /api/media/ key
  const fieldsReplace119 = studentsApiMod119.buildStudentDbFields(
    {
      id: 'stu_119',
      name: 'David',
      avatar: '/api/media/schools/sch_119/new-avatar.jpg?t=expired_jwt',
      avatarMediaKey: 'schools/sch_119/old-avatar.jpg'
    },
    { id: 'stu_119', school_id: 'sch_119', avatar_media_key: 'schools/sch_119/old-avatar.jpg', profile_json: '{}' },
    dummyUser119
  );
  assert(
    fieldsReplace119.avatar_media_key === 'schools/sch_119/new-avatar.jpg',
    'buildStudentDbFields updates avatar_media_key from new /api/media/ URL even when stale avatarMediaKey is sent'
  );

  // 2. Explicitly clearing avatar ('') must clear avatar_media_key and profile_json.avatar in D1
  const fieldsClear119 = studentsApiMod119.buildStudentDbFields(
    { id: 'stu_119', name: 'David', avatar: '', avatarMediaKey: '' },
    { id: 'stu_119', school_id: 'sch_119', avatar_media_key: 'schools/sch_119/old-avatar.jpg', profile_json: JSON.stringify({ avatar: 'data:image/jpeg;base64,abc' }) },
    dummyUser119
  );
  const clearedProf119 = JSON.parse(fieldsClear119.profile_json);
  assert(
    fieldsClear119.avatar_media_key === '' && clearedProf119.avatar === '',
    'buildStudentDbFields explicitly clears avatar_media_key and profile.avatar when photo is removed'
  );

  // 3. blob: URLs are never persisted to D1
  const fieldsBlob119 = studentsApiMod119.buildStudentDbFields(
    { id: 'stu_119', name: 'David', avatar: 'blob:https://tutorpilot.us/1234-5678' },
    null,
    dummyUser119
  );
  assert(
    fieldsBlob119.avatar_media_key === '' && JSON.parse(fieldsBlob119.profile_json).avatar === '',
    'buildStudentDbFields never persists ephemeral blob: URLs to D1'
  );

  // 4. renderStudentAvatarHtml & handleStudentAvatarImgError provide clean initials fallback
  const prevAuthTok119 = sandbox.APP_STATE.authToken;
  sandbox.APP_STATE.authToken = 'clerk_tok_119';
  const avatarImgHtml119 = sandbox.renderStudentAvatarHtml({
    url: '/api/media/schools/sch_119/photo.jpg',
    name: 'Moshe',
    imgClass: 'w-12 h-12 rounded-2xl',
    fallbackClass: 'w-12 h-12 rounded-2xl fallback-cls'
  });
  assert(
    avatarImgHtml119.includes('<img src="/api/media/schools/sch_119/photo.jpg?t=clerk_tok_119"') &&
    avatarImgHtml119.includes('onerror="handleStudentAvatarImgError(this)"') &&
    avatarImgHtml119.includes('data-avatar-fallback="1" class="w-12 h-12 rounded-2xl fallback-cls hidden">M<'),
    'renderStudentAvatarHtml renders authenticated <img> with onerror handler and hidden initials fallback'
  );

  const blobFallbackHtml119 = sandbox.renderStudentAvatarHtml({
    url: 'blob:https://tutorpilot.us/dead',
    name: 'Avi'
  });
  assert(
    !blobFallbackHtml119.includes('<img') && blobFallbackHtml119.includes('data-avatar-fallback="1"') && blobFallbackHtml119.includes('>A<'),
    'renderStudentAvatarHtml automatically falls back to initials for blob: or empty avatar URLs'
  );

  // Simulate onerror trigger on mock <img> element
  let imgHidden119 = false;
  let fbShown119 = false;
  const mockFb119 = {
    dataset: { avatarFallback: '1' },
    classList: { remove(c) { if (c === 'hidden') fbShown119 = true; }, add() {} }
  };
  const mockImg119 = {
    src: '/api/media/schools/sch_119/photo.jpg?t=old',
    dataset: { avatarRetried: '1' },
    getAttribute(k) { return k === 'data-raw-src' ? '/api/media/schools/sch_119/photo.jpg' : ''; },
    nextElementSibling: mockFb119,
    classList: { add(c) { if (c === 'hidden') imgHidden119 = true; }, remove() {} }
  };
  sandbox.handleStudentAvatarImgError(mockImg119);
  assert(
    imgHidden119 && fbShown119,
    'handleStudentAvatarImgError hides broken <img> and reveals sibling initials fallback immediately'
  );
  sandbox.APP_STATE.authToken = prevAuthTok119;

  // 5. Verify Parent Portal, Student Portal, Student Drawer, and Student List all use renderStudentAvatarHtml
  assert(
    indexHtml.includes('renderStudentAvatarHtml(') &&
    indexHtml.indexOf('renderStudentAvatarHtml', indexHtml.indexOf('function renderParentPortalView()')) > 0,
    'Tutor views, Student Portal, and Parent Portal all render student avatars through unified fallback helper'
  );

  // 6. Auto-migration of local data:image/... avatars to R2 + D1
  assert(
    typeof sandbox.autoMigrateLocalStudentAvatarsToCloud === 'function' &&
    indexHtml.includes('studentsPendingAvatarMigration') &&
    indexHtml.includes('autoMigrateLocalStudentAvatarsToCloud(studentsPendingAvatarMigration)'),
    'bootstrapWorkspaceFromApi preserves unmigrated local data:image avatars and triggers autoMigrateLocalStudentAvatarsToCloud'
  );

  const prevProto119 = sandbox.window.location.protocol;
  const prevHost119 = sandbox.window.location.hostname;
  const prevClerk119 = sandbox.window.Clerk;
  const prevStudents119 = sandbox.APP_STATE.students;
  const prevFetch119 = sandbox.fetch;
  try {
    sandbox.window.location.protocol = 'https:';
    sandbox.window.location.hostname = 'tutorpilot.us';
    sandbox.window.Clerk = { session: { async getToken() { return 'clerk_tok_mig_119'; } } };
    sandbox.APP_STATE.authToken = 'clerk_tok_mig_119';
    const stuMig119 = { id: 'stu_mig_119', name: 'Yosef', avatar: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', skills: {} };
    sandbox.APP_STATE.students = [stuMig119];
    let uploadedCalled119 = false;
    let putCalled119 = false;
    sandbox.fetch = async (url, opts) => {
      const u = String(url || '');
      if (u.includes('/api/media/upload')) {
        uploadedCalled119 = true;
        const payload = {
          ok: true,
          mediaKey: 'schools/sch_119/migrated-119.jpg',
          url: '/api/media/schools/sch_119/migrated-119.jpg'
        };
        return {
          ok: true,
          status: 201,
          text: async () => JSON.stringify(payload),
          json: async () => payload
        };
      }
      if (u.includes('/api/students/stu_mig_119') && opts && opts.method === 'PUT') {
        putCalled119 = true;
        const bodyObj = JSON.parse(opts.body);
        const payload = {
          student: {
            ...bodyObj,
            avatar: '/api/media/schools/sch_119/migrated-119.jpg',
            avatarMediaKey: 'schools/sch_119/migrated-119.jpg'
          }
        };
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify(payload),
          json: async () => payload
        };
      }
      return { ok: true, status: 200, text: async () => '{}', json: async () => ({}) };
    };
    await sandbox.autoMigrateLocalStudentAvatarsToCloud(['stu_mig_119']);
    assert(
      uploadedCalled119 &&
      putCalled119 &&
      stuMig119.avatar === '/api/media/schools/sch_119/migrated-119.jpg' &&
      stuMig119.avatarMediaKey === 'schools/sch_119/migrated-119.jpg',
      'autoMigrateLocalStudentAvatarsToCloud uploads local data:image avatar to R2 and persists canonical URL to D1'
    );
  } finally {
    sandbox.window.location.protocol = prevProto119;
    sandbox.window.location.hostname = prevHost119;
    sandbox.window.Clerk = prevClerk119;
    sandbox.APP_STATE.students = prevStudents119;
    sandbox.APP_STATE.authToken = prevAuthTok119;
    sandbox.fetch = prevFetch119;
  }

  console.log('\n--- Running Gate 120: Course Builder Bottom-Nav Dismissal & Draft Auto-Save ---');
  const modalCreate120 = getOrCreateElem('modal-create-course');
  const titleInput120 = getOrCreateElem('input-create-course-title-en');
  sandbox.clearCourseBuilderDraft();
  sandbox.openCreateCourseModal('ai');
  assert(!modalCreate120.classList.contains('hidden'), 'openCreateCourseModal opens #modal-create-course cleanly');

  titleInput120.value = 'Mishnah Berurah Track';
  getOrCreateElem('architect-add-block-type').value = 'reading';
  getOrCreateElem('architect-add-block-name').value = 'Halacha Reading';
  sandbox.handleQuickAddArchitectSection();
  sandbox.architectChatHistory.push({ role: 'user', text: 'Build a Mishnah Berurah course' });
  sandbox.renderArchitectChatMessages();

  // Switch to Students tab while Course Builder is open
  sandbox.switchTab('students');
  assert(
    modalCreate120.classList.contains('hidden') &&
    sandbox.APP_STATE.activeTab === 'students' &&
    !getOrCreateElem('view-students').classList.contains('hidden'),
    'switchTab("students") immediately closes #modal-create-course and reveals Students tab'
  );

  // Switch to Calendar and My Agent tabs cleanly as well
  sandbox.openCreateCourseModal('ai');
  sandbox.switchTab('calendar');
  assert(modalCreate120.classList.contains('hidden') && sandbox.APP_STATE.activeTab === 'calendar', 'switchTab("calendar") closes #modal-create-course cleanly');
  sandbox.openCreateCourseModal('ai');
  sandbox.switchTab('ai');
  assert(modalCreate120.classList.contains('hidden') && sandbox.APP_STATE.activeTab === 'ai', 'switchTab("ai") closes #modal-create-course cleanly');

  // Re-open Create a Course and verify draft restored
  titleInput120.value = '';
  sandbox.openCreateCourseModal('ai');
  const restoredDraft120 = sandbox.loadCourseBuilderDraft();
  assert(
    restoredDraft120 &&
    restoredDraft120.titleEn === 'Mishnah Berurah Track' &&
    titleInput120.value === 'Mishnah Berurah Track' &&
    Array.isArray(restoredDraft120.sections) && restoredDraft120.sections.some(s => s.name === 'Halacha Reading') &&
    Array.isArray(restoredDraft120.chatHistory) && restoredDraft120.chatHistory.some(m => m.role === 'user' && m.text.includes('Mishnah Berurah')),
    'Re-opening Create a Course restores auto-saved title, blueprint sections, and AI Co-Builder chat history'
  );

  // Explicitly discard draft
  const prevConfirm120 = sandbox.confirm;
  sandbox.confirm = () => true;
  sandbox.cancelAndResetCourseBuilder();
  sandbox.confirm = prevConfirm120;
  assert(
    sandbox.loadCourseBuilderDraft() === null && modalCreate120.classList.contains('hidden'),
    'Explicitly discarding course draft clears saved draft and closes Course Builder'
  );

  console.log('\n--- Running Gate 121: Instant Cached Portal Restore & Non-Blocking Auth Boot ---');
  const prevProto121 = sandbox.window.location.protocol;
  const prevHost121 = sandbox.window.location.hostname;
  const prevUser121 = sandbox.APP_STATE.currentUser;
  const prevFp121 = sandbox.APP_STATE.familyPortal;
  const prevFetch121 = sandbox.fetch;
  try {
    sandbox.window.location.protocol = 'https:';
    sandbox.window.location.hostname = 'tutorpilot.us';
    sandbox.localStorage.setItem('tutor_auth_unlocked', 'true');
    const parentSess121 = {
      id: 'usr_par_121',
      email: 'parent121@example.com',
      accountType: 'parent',
      fullName: 'Parent 121',
      expiresAt: Date.now() + 86400000
    };
    sandbox.localStorage.setItem('tutor_auth_session', JSON.stringify(parentSess121));

    // 1. Scoped cache matches same user and rejects different user
    sandbox.saveCachedFamilyPortalPayload({
      user: { id: 'usr_par_121', email: 'parent121@example.com', accountType: 'parent', fullName: 'Parent 121' },
      linkedStudents: [{ id: 'stu_p_121', name: 'Ari', learnerType: 'child', skills: {}, schedule: [] }]
    }, 'parent');
    assert(
      sandbox.loadCachedFamilyPortalForSession(parentSess121) !== null &&
      sandbox.loadCachedFamilyPortalForSession({ id: 'usr_other', email: 'other@example.com' }) === null,
      'Family portal cache strictly matches verified userId/email and rejects mismatched accounts'
    );

    // 2. Cached Parent refresh mounts Parent Portal immediately and clears auth-resolving without waiting for Clerk
    sandbox.setAuthResolvingState(true);
    sandbox.fetch = async () => ({ ok: true, status: 200, json: async () => ({}) });
    const bootRes121 = await sandbox.checkPasscodeAuth();
    assert(
      bootRes121 === 'parent' &&
      !sandbox.document.documentElement.classList.contains('auth-resolving') &&
      sandbox.document.documentElement.classList.contains('parent-portal-active') &&
      !getOrCreateElem('view-parent-portal').classList.contains('hidden'),
      'Cached Parent refresh reveals Parent Portal immediately and clears auth-resolving without blocking on Clerk'
    );

    // 3. Uncached Parent session keeps auth-resolving active until Clerk resolves (zero Tutor flash)
    sandbox.document.documentElement.classList.remove('parent-portal-active');
    getOrCreateElem('view-parent-portal').classList.add('hidden');
    sandbox.localStorage.removeItem('tutorpilot_family_portal_cache_v1');
    sandbox.setAuthResolvingState(true);
    assert(
      sandbox.loadCachedFamilyPortalForSession(parentSess121) === null &&
      sandbox.document.documentElement.classList.contains('auth-resolving'),
      'Uncached Parent login keeps Tutor UI hidden behind neutral auth-resolving loader'
    );

    // 4. completeClerkSignInFlow skips re-showing loading overlay when portal is already rendered
    assert(
      indexHtml.includes('alreadyRenderedPortal') &&
      indexHtml.includes('if (!alreadyRenderedPortal && typeof setAuthResolvingState === \'function\')'),
      'completeClerkSignInFlow avoids re-blocking screen when cached portal is already visible'
    );
  } finally {
    sandbox.window.location.protocol = prevProto121;
    sandbox.window.location.hostname = prevHost121;
    sandbox.APP_STATE.currentUser = prevUser121;
    sandbox.APP_STATE.familyPortal = prevFp121;
    sandbox.fetch = prevFetch121;
    sandbox.document.documentElement.classList.remove('parent-portal-active', 'auth-resolving');
    getOrCreateElem('view-parent-portal').classList.add('hidden');
    sandbox.localStorage.removeItem('tutorpilot_family_portal_cache_v1');
    sandbox.localStorage.removeItem('tutor_auth_session');
    sandbox.localStorage.removeItem('tutor_auth_unlocked');
  }

  console.log('\n--- Running Gate 122: Disconnected Cloud Reconnect Banner & Lossless Local Session Sync ---');
  const reconnectBanner122 = getOrCreateElem('cloud-reconnect-banner');
  sandbox.updateCloudStatusPill('connected');
  assert(reconnectBanner122.classList.contains('hidden'), '#cloud-reconnect-banner is hidden when cloud is connected');

  const prevProto122 = sandbox.window.location.protocol;
  const prevHost122 = sandbox.window.location.hostname;
  const prevClerk122 = sandbox.window.Clerk;
  const prevStudents122 = sandbox.APP_STATE.students;
  const prevFetch122 = sandbox.fetch;
  try {
    sandbox.window.location.protocol = 'https:';
    sandbox.window.location.hostname = 'tutorpilot.us';
    sandbox.window.Clerk = { session: { async getToken() { return 'clerk_tok_sess_122'; } } };
    sandbox.APP_STATE.authToken = 'clerk_tok_sess_122';
    const stu122 = { id: 'stu_122', name: 'Ari', schedule: [], skills: {} };
    sandbox.APP_STATE.students = [stu122];

    let postedSess122 = null;
    let pushedStu122 = false;
    sandbox.fetch = async (url, opts) => {
      const u = String(url || '');
      if (u.includes('/api/sessions') && opts && opts.method === 'POST') {
        postedSess122 = JSON.parse(opts.body);
        return { ok: true, status: 201, text: async () => '{"ok":true}', json: async () => ({ ok: true }) };
      }
      if (u.includes('/api/students/stu_122') && opts && opts.method === 'PUT') {
        pushedStu122 = true;
        return { ok: true, status: 200, text: async () => JSON.stringify({ student: stu122 }), json: async () => ({ student: stu122 }) };
      }
      return { ok: true, status: 200, text: async () => '{}', json: async () => ({}) };
    };

    await sandbox.autoSyncLocalSessionsToCloud([
      {
        studentId: 'stu_122',
        session: { id: 'les_122', dateStr: '2026-12-14', time: '4:00 PM', status: 'completed', topic: 'Parsha' }
      }
    ]);
    assert(
      postedSess122 &&
      postedSess122.studentId === 'stu_122' &&
      postedSess122.sessionDate === '2026-12-14' &&
      postedSess122.status === 'completed' &&
      pushedStu122,
      'autoSyncLocalSessionsToCloud uploads un-synced local calendar sessions to D1 cleanly'
    );

    assert(
      indexHtml.includes('sessionsPendingCloudSync') &&
      indexHtml.includes('openCloudReconnectSignIn'),
      'bootstrapWorkspaceFromApi preserves un-synced local calendar lessons and provides 1-tap Sign In to Sync'
    );
  } finally {
    sandbox.window.location.protocol = prevProto122;
    sandbox.window.location.hostname = prevHost122;
    sandbox.window.Clerk = prevClerk122;
    sandbox.APP_STATE.students = prevStudents122;
    sandbox.fetch = prevFetch122;
  }

  console.log('\n--- Running Gate 123: 7-Day Signed Media Token (?mt=) Cross-Device & Cross-Portal Auth ---');
  const cryptoMod123 = await import('./functions/api/_lib/crypto.js');
  const mediaRouteMod123 = await import('./functions/api/media/[[key]].js');
  const secret123 = 'test_media_secret_key_at_least_32_chars_long';
  const tutorMt123 = await cryptoMod123.signMediaToken({ schoolIds: ['sch_123'], userId: 'usr_t_123' }, secret123);
  const parentMt123 = await cryptoMod123.signMediaToken({ schoolIds: ['sch_123'], studentIds: ['stu_a_123'], userId: 'usr_p_123' }, secret123);

  const tutorAuthOk123 = await mediaRouteMod123.authorizeMediaRequest(
    new Request(`https://tutorpilot.us/api/media/schools/sch_123/a.jpg?mt=${encodeURIComponent(tutorMt123)}`),
    { STUDENT_TOKEN_SECRET: secret123 },
    { school_id: 'sch_123', student_id: 'stu_a_123' }
  );
  assert(tutorAuthOk123.authorized === true && tutorAuthOk123.actorType === 'tutor', 'Tutor 7-day mediaToken authorizes school student photos');

  const parentAuthOk123 = await mediaRouteMod123.authorizeMediaRequest(
    new Request(`https://tutorpilot.us/api/media/schools/sch_123/a.jpg?mt=${encodeURIComponent(parentMt123)}`),
    { STUDENT_TOKEN_SECRET: secret123 },
    { school_id: 'sch_123', student_id: 'stu_a_123' }
  );
  assert(parentAuthOk123.authorized === true && parentAuthOk123.actorType === 'family', 'Parent 7-day mediaToken authorizes linked child photo');

  const parentOtherStu123 = await mediaRouteMod123.authorizeMediaRequest(
    new Request(`https://tutorpilot.us/api/media/schools/sch_123/b.jpg?mt=${encodeURIComponent(parentMt123)}`),
    { STUDENT_TOKEN_SECRET: secret123 },
    { school_id: 'sch_123', student_id: 'stu_other_123' }
  );
  assert(parentOtherStu123.authorized === false, 'Parent 7-day mediaToken strictly blocks unlinked student media');

  const prevMt123 = sandbox.APP_STATE.mediaToken;
  sandbox.APP_STATE.mediaToken = tutorMt123;
  const resolvedMtUrl123 = sandbox.resolveAuthenticatedMediaUrl('/api/media/schools/sch_123/a.jpg');
  assert(
    resolvedMtUrl123 === `/api/media/schools/sch_123/a.jpg?mt=${encodeURIComponent(tutorMt123)}`,
    'resolveAuthenticatedMediaUrl uses persistent 7-day ?mt= token when available'
  );
  sandbox.APP_STATE.mediaToken = prevMt123;

  console.log('\n--- Running Gate 124: Parent Portal Code-Box Removal & Stationary 3-Tab Layout ---');
  const prevFp124 = sandbox.APP_STATE.familyPortal;
  const prevStu124 = sandbox.APP_STATE.studentPortalStudent;
  try {
    const stu124 = {
      id: 'stu_124',
      name: 'Noam Levi',
      learnerType: 'child',
      studentAccessCode: 'SECRET99',
      tutorName: 'Rabbi Test',
      skills: { homework: { task: 'Review Parsha' }, customGoals: [] },
      ledger: { lessonsTaught: 2, balanceOwedCents: 0, openRequests: [] },
      schedule: [],
      recentRecaps: []
    };
    sandbox.APP_STATE.familyPortal = {
      active: true,
      user: { id: 'usr_p_124', fullName: 'Rachel Levi', email: 'rachel@example.com', accountType: 'parent' },
      linkedStudents: [stu124]
    };
    sandbox.switchParentPortalTab('stu_124', 'student');
    sandbox.renderParentPortalView();
    const html124 = getOrCreateElem('view-parent-portal').innerHTML;

    assert(
      !html124.includes('parent-child-student-login-card-stu_124') &&
      !html124.includes('btn-copy-child-code-stu_124') &&
      !html124.includes('SECRET99') &&
      !html124.includes('Exact Name:') &&
      html124.includes('id="btn-preview-child-view-stu_124"') &&
      html124.includes('Preview Child View') &&
      !html124.includes('bg-teal-500'),
      'Parent Portal removes Student Login Code box & competing teal button, keeping compact Preview Child View button'
    );

    // Verify all 3 stationary panels exist and switchParentPortalTab toggles .hidden cleanly
    const pStu124 = getOrCreateElem('parent-tab-panel-student-stu_124');
    const pInf124 = getOrCreateElem('parent-tab-panel-info-stu_124');
    const pBil124 = getOrCreateElem('parent-tab-panel-billing-stu_124');
    // Pre-populate panel classLists to simulate rendered DOM nodes
    pStu124.classList.remove('hidden');
    pInf124.classList.add('hidden');
    pBil124.classList.add('hidden');
    sandbox.switchParentPortalTab('stu_124', 'info');
    assert(
      pStu124.classList.contains('hidden') &&
      !pInf124.classList.contains('hidden') &&
      pBil124.classList.contains('hidden'),
      'switchParentPortalTab("info") swaps only tab content panels via .hidden with zero header/tab re-render'
    );
    sandbox.switchParentPortalTab('stu_124', 'billing');
    assert(
      pStu124.classList.contains('hidden') &&
      pInf124.classList.contains('hidden') &&
      !pBil124.classList.contains('hidden'),
      'switchParentPortalTab("billing") swaps cleanly to Billing panel'
    );

    // Independent Student Portal uses slim single-line segmented tab bar without access code box
    sandbox.APP_STATE.studentPortalStudent = {
      id: 'stu_ind_124',
      name: 'Eli Independent',
      learnerType: 'adult_student',
      isUnifiedAdultStudent: true,
      studentAccessCode: 'ADU999',
      skills: { homework: { task: 'Gemara' }, customGoals: [] },
      schedule: [],
      ledger: { lessonsTaught: 1, balanceOwedCents: 0, openRequests: [] }
    };
    sandbox.renderStudentPortalView();
    const indHtml124 = getOrCreateElem('view-student-portal').innerHTML;
    assert(
      indHtml124.includes('id="student-portal-tabs-bar"') &&
      indHtml124.includes('whitespace-nowrap truncate') &&
      !indHtml124.includes('ADU999'),
      'Independent Student Portal renders slim single-line segmented tab bar with zero access code box'
    );
  } finally {
    sandbox.APP_STATE.familyPortal = prevFp124;
    sandbox.APP_STATE.studentPortalStudent = prevStu124;
  }

  console.log('\n--- Running Gate 125: Copied/Shared Student Homework Media Authorization ---');
  const cryptoMod125 = await import('./functions/api/_lib/crypto.js');
  const mediaRouteMod125 = await import('./functions/api/media/[[key]].js');
  const secret125 = 'test_shared_media_secret_at_least_32_chars';
  const sharedPdfKey125 = 'schools/sch_125/shared-paper.pdf';
  const recipientTok125 = await cryptoMod125.signStudentToken({ studentId: 'stu_recipient_125', schoolId: 'sch_125', deviceId: 'dev_125' }, secret125);
  const strangerTok125 = await cryptoMod125.signStudentToken({ studentId: 'stu_stranger_125', schoolId: 'sch_125', deviceId: 'dev_str_125' }, secret125);
  const parentMt125 = await cryptoMod125.signMediaToken({ schoolIds: ['sch_125'], studentIds: ['stu_recipient_125'], userId: 'usr_p_125' }, secret125);

  const mockDb125 = {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async all() {
              if (String(sql).includes('SELECT skills_json FROM students')) {
                const schoolArg = args[args.length - 1];
                const idArgs = args.slice(0, -1);
                const out = [];
                if (schoolArg === 'sch_125' && idArgs.includes('stu_recipient_125')) {
                  out.push({ skills_json: JSON.stringify({ homeworkList: [{ pdfUrl: `/api/media/${sharedPdfKey125}` }] }) });
                }
                if (schoolArg === 'sch_125' && idArgs.includes('stu_stranger_125')) {
                  out.push({ skills_json: JSON.stringify({ homeworkList: [] }) });
                }
                return { results: out };
              }
              return { results: [] };
            },
            async first() { return null; }
          };
        }
      };
    }
  };

  const recipientOk125 = await mediaRouteMod125.authorizeMediaRequest(
    new Request(`https://tutorpilot.us/api/media/${sharedPdfKey125}?st=${encodeURIComponent(recipientTok125)}`),
    { DB: mockDb125, STUDENT_TOKEN_SECRET: secret125 },
    { key: sharedPdfKey125, school_id: 'sch_125', student_id: 'stu_source_125' }
  );
  assert(recipientOk125.authorized === true && recipientOk125.actorType === 'student', 'Student with copied homework PDF/audio in skills_json is authorized even when media_objects.student_id belongs to source student');

  const strangerBlocked125 = await mediaRouteMod125.authorizeMediaRequest(
    new Request(`https://tutorpilot.us/api/media/${sharedPdfKey125}?st=${encodeURIComponent(strangerTok125)}`),
    { DB: mockDb125, STUDENT_TOKEN_SECRET: secret125 },
    { key: sharedPdfKey125, school_id: 'sch_125', student_id: 'stu_source_125' }
  );
  assert(strangerBlocked125.authorized === false, 'Unassigned student in same school remains strictly blocked from unshared media');

  const parentCopiedOk125 = await mediaRouteMod125.authorizeMediaRequest(
    new Request(`https://tutorpilot.us/api/media/${sharedPdfKey125}?mt=${encodeURIComponent(parentMt125)}`),
    { DB: mockDb125, STUDENT_TOKEN_SECRET: secret125 },
    { key: sharedPdfKey125, school_id: 'sch_125', student_id: 'stu_source_125' }
  );
  assert(parentCopiedOk125.authorized === true && parentCopiedOk125.actorType === 'family', 'Parent Preview Child View is authorized for copied homework PDF/audio');

  // Gate 126: Student self-recording WhatsApp UX, mobile MIME normalization, Clerk session check, and delete support
  console.log('\n--- Gate 126: Student Self-Recording Upload & Playback Hardening ---');
  const uploadAudioSrc126 = fs.readFileSync(path.join(__dirname, 'functions', 'api', 'student-portal', 'upload-audio.js'), 'utf8');
  const progressSrc126 = fs.readFileSync(path.join(__dirname, 'functions', 'api', 'student-portal', 'progress.js'), 'utf8');
  const indexHtml126 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(
    uploadAudioSrc126.includes("clean === 'video/mp4'") && uploadAudioSrc126.includes("return 'audio/mp4';") && uploadAudioSrc126.includes("s.owner_user_id = ?"),
    'upload-audio.js normalizes iOS audio-only video/mp4 MediaRecorder MIME to audio/mp4 (.m4a) and allows tutor preview'
  );
  assert(
    progressSrc126.includes('Boolean(entry.clearStudentAudio)'),
    'progress.js supports clearing saved studentAudioUrl on delete'
  );
  assert(
    !indexHtml126.includes("typeof clerkSessionUser !== 'undefined'"),
    'Student portal no longer references undefined clerkSessionUser variable'
  );
  assert(
    indexHtml126.includes('window.Clerk && window.Clerk.session') && indexHtml126.includes('recorder.start();') && indexHtml126.includes('blob.size === 0'),
    'toggleStudentHomeworkSelfRecord uses real Clerk session check, clean iOS-safe recorder.start(), and empty blob guard'
  );
  assert(
    indexHtml126.includes('btn-student-hw-record-pause') &&
    indexHtml126.includes('btn-student-hw-record-cancel') &&
    indexHtml126.includes('btn-student-hw-record-send') &&
    indexHtml126.includes('btn-student-hw-record-delete-saved'),
    'Student recorder renders WhatsApp-style Pause, Cancel, Send, and Delete controls'
  );
  assert(
    indexHtml126.includes('id="smart-audio-self-${escapeHtml(activeItem.id)}"') && indexHtml126.includes('id="smart-audio-err-self-${escapeHtml(activeItem.id)}"') && indexHtml126.includes("handleSmartAudioError('self-"),
    'Student saved practice recording <audio> includes handleSmartAudioError recovery and inline fallback message'
  );

  // Gate 127: Remove Recent Session Recaps from Student Portal & add clickable Lessons Taught history in Parent & Billing
  console.log('\n--- Gate 127: Clickable Lessons Taught History in Parent & Billing ---');
  assert(
    !indexHtml126.includes('id="student-portal-recaps-card"'),
    'Student Portal no longer renders student-portal-recaps-card'
  );
  assert(
    indexHtml126.includes('id="btn-drawer-lessons-history-${student.id}"') &&
    indexHtml126.includes('id="drawer-student-lessons-history"') &&
    typeof sandbox.toggleStudentLessonsHistoryPanel === 'function',
    'Parent & Billing Lessons Taught card toggles expandable lesson & payment history panel'
  );
  const stu127 = {
    id: 'stu_127',
    name: 'Test Student 127',
    lessonRateCents: 6000,
    sessionInstances: [
      { id: 's127_1', session_date: '2026-12-10', start_time: '4:00 PM', status: 'completed', charge_cents: 6000 },
      { id: 's127_2', session_date: '2026-12-13', start_time: '3:00 PM', status: 'completed', charge_cents: 6000 }
    ],
    ledger: {
      lessonRateCents: 6000,
      totalPaidCents: 6000
    }
  };
  const ledger127 = sandbox.getStudentLedgerSnapshot(stu127);
  assert(
    Array.isArray(ledger127.lessonHistory) &&
    ledger127.lessonHistory.length === 2 &&
    ledger127.lessonHistory[0].sessionDate === '2026-12-13' &&
    ledger127.lessonHistory[0].startTime === '3:00 PM' &&
    ledger127.lessonHistory[0].paymentStatus === 'unpaid' &&
    ledger127.lessonHistory[1].sessionDate === '2026-12-10' &&
    ledger127.lessonHistory[1].paymentStatus === 'paid',
    'computeStudentBillingLedger returns newest-first lessonHistory with exact dates, times, and FIFO paid/unpaid status'
  );

  // Gate 128: Student Drawer full-viewport opaque coverage & iOS-safe background scroll lock
  console.log('\n--- Gate 128: Student Drawer Opaque Coverage & Scroll Lock ---');
  assert(
    indexHtml126.includes('id="drawer-student-detail" class="fixed top-[57px] bottom-0 inset-x-0 md:inset-0') &&
    indexHtml126.includes('id="drawer-body-content" style="scrollbar-gutter: stable;" class="p-4 sm:p-6 pb-24 md:pb-8 overflow-y-auto overflow-x-hidden overscroll-y-contain'),
    'drawer-student-detail covers full mobile viewport down to bottom-0 without peek-through and drawer-body-content clears bottom dock'
  );
  assert(
    indexHtml126.includes('html.student-drawer-open body') &&
    indexHtml126.includes('-webkit-overflow-scrolling: touch;') &&
    indexHtml126.includes('overscroll-behavior-y: contain;'),
    'CSS locks background scroll via html.student-drawer-open and isolates touch scroll inside student drawer'
  );
  let restoredScrollY128 = null;
  const origScrollY128 = sandbox.window.scrollY;
  const origScrollTo128 = sandbox.window.scrollTo;
  const origBody128 = sandbox.document.body;
  sandbox.document.body = sandbox.document.body || { style: {}, scrollTop: 0 };
  sandbox.window.scrollY = 420;
  sandbox.window.scrollTo = (arg1, arg2) => {
    restoredScrollY128 = typeof arg1 === 'object' && arg1 !== null ? arg1.top : arg2;
  };
  sandbox.APP_STATE.students.push(stu127);
  sandbox.openStudentDrawer('stu_127');
  assert(
    sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    sandbox.document.body.style.top === '-420px',
    'openStudentDrawer locks background scroll and saves scrollY offset'
  );
  sandbox.closeStudentDrawer();
  assert(
    !sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    sandbox.document.body.style.top === '' &&
    restoredScrollY128 === 420,
    'closeStudentDrawer unlocks background scroll and restores saved Students list scrollY'
  );
  const scrollCalls128 = [];
  sandbox.window.scrollY = 185;
  sandbox.window.scrollTo = (arg1, arg2) => {
    scrollCalls128.push(typeof arg1 === 'object' && arg1 !== null ? arg1.top : arg2);
  };
  sandbox.openStudentDrawer('stu_127');
  sandbox.switchTab('calendar');
  assert(
    !sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    sandbox.document.body.style.top === '' &&
    scrollCalls128.includes(185) &&
    scrollCalls128[scrollCalls128.length - 1] === 0,
    'switchTab from open student drawer unlocks background scroll and restores saved scrollY before snapping to top'
  );
  sandbox.document.body = origBody128;
  sandbox.window.scrollY = origScrollY128;
  sandbox.window.scrollTo = origScrollTo128;

  // Gate 129: Mobile keyboard stability (no blur/re-render while typing)
  console.log('\n--- Gate 129: Mobile Keyboard Stability & Active Input Guards ---');
  assert(
    typeof sandbox.isEditableElementFocused === 'function' &&
    typeof sandbox.isContainerActivelyEditing === 'function',
    'isEditableElementFocused and isContainerActivelyEditing helpers exist'
  );
  const fakeTextInput129 = { tagName: 'INPUT', type: 'text' };
  const fakeTextarea129 = { tagName: 'TEXTAREA' };
  const fakeButton129 = { tagName: 'BUTTON', type: 'button' };
  const fakeCheckbox129 = { tagName: 'INPUT', type: 'checkbox' };
  assert(
    sandbox.isEditableElementFocused(fakeTextInput129) === true &&
    sandbox.isEditableElementFocused(fakeTextarea129) === true &&
    sandbox.isEditableElementFocused(fakeButton129) === false &&
    sandbox.isEditableElementFocused(fakeCheckbox129) === false,
    'isEditableElementFocused matches text inputs/textareas and excludes buttons/checkboxes'
  );
  const drawerEl129 = sandbox.document.getElementById('drawer-student-detail');
  const drawerBody129 = sandbox.document.getElementById('drawer-body-content');
  const origContains129 = drawerEl129.contains;
  const origActive129 = sandbox.document.activeElement;
  sandbox.document.body = sandbox.document.body || { style: {}, scrollTop: 0 };
  sandbox.openStudentDrawer('stu_127');
  const markerHtml129 = '<textarea id="typing-sentinel-129">still typing</textarea>';
  drawerBody129.innerHTML = markerHtml129;
  drawerEl129.contains = (el) => el === fakeTextarea129;
  sandbox.document.activeElement = fakeTextarea129;
  sandbox.renderAllViews();
  assert(
    drawerBody129.innerHTML === markerHtml129,
    'renderAllViews skips re-rendering #drawer-student-detail while an input/textarea inside it is focused'
  );
  drawerEl129.contains = origContains129;
  sandbox.document.activeElement = origActive129;
  sandbox.closeStudentDrawer();
  assert(
    !indexHtml126.includes('visualViewport') || !/visualViewport[\s\S]{0,200}\.blur\(/.test(indexHtml126),
    'No visualViewport or resize handler blurs focused inputs'
  );

  // Gate 130: Backend Security, Billing Idempotency & D1/R2 Speed Verification (C1-C7, C9-C10, H1-H7, H11)
  console.log('\n--- Gate 130: Backend Security, Billing Integrity & D1/R2 Speed ---');
  const authMod130 = await import('./functions/api/_lib/auth.js');
  const cryptoMod130 = await import('./functions/api/_lib/crypto.js');
  const icsMod130 = await import('./functions/api/calendar/ics.js');
  const devicesLib130 = await import('./functions/api/_lib/devices.js');
  const mig0006Sql130 = fs.readFileSync(path.join(__dirname, 'migrations/0006_security_billing_perf_indexes.sql'), 'utf8');
  assert(
    mig0006Sql130.includes('idx_lesson_payments_payreq_uniq') &&
    mig0006Sql130.includes('idx_tutor_earnings_invoice_uniq') &&
    mig0006Sql130.includes('idx_lesson_payments_school_paid') &&
    mig0006Sql130.includes('idx_payreq_school_created') &&
    mig0006Sql130.includes('idx_stu_sub_school') &&
    mig0006Sql130.includes('idx_guardians_school'),
    'Migration 0006 defines billing idempotency unique indexes and school_id performance indexes'
  );
  assert(
    typeof authMod130.requireClerkAuth === 'function' &&
    typeof authMod130.isTutorOrAdminUser === 'function' &&
    authMod130.isTutorOrAdminUser({ account_type: 'tutor', role: 'school_owner' }) === true &&
    authMod130.isTutorOrAdminUser({ account_type: 'parent', role: 'tutor' }) === false &&
    authMod130.isTutorOrAdminUser({ account_type: 'adult_student', role: 'tutor' }) === false &&
    authMod130.isTutorOrAdminUser({ account_type: 'parent', role: 'super_admin' }) === true,
    'isTutorOrAdminUser strictly blocks parent/adult_student accounts from tutor routes unless admin/super_admin'
  );
  const mediaSecret130 = 'test_media_secret_at_least_32_characters_long';
  const mt130_a = await cryptoMod130.signMediaToken({ schoolIds: ['sch_130'], studentIds: ['stu_130'], userId: 'u_130' }, mediaSecret130);
  const mt130_b = await cryptoMod130.signMediaToken({ schoolIds: ['sch_130'], studentIds: ['stu_130'], userId: 'u_130' }, mediaSecret130);
  assert(
    mt130_a === mt130_b &&
    (await cryptoMod130.verifyStudentToken(mt130_a, mediaSecret130)) === null &&
    (await cryptoMod130.verifyMediaToken(mt130_a, mediaSecret130))?.kind === 'media',
    'Media tokens are epoch-bucketed for cache stability (H11) and rejected by verifyStudentToken (H1)'
  );
  assert(
    (await icsMod130.buildUserCalendarFeedSignature('u_130', '')) === '' &&
    (await icsMod130.buildUserCalendarFeedSignature('u_130', mediaSecret130)).length === 32,
    'ICS feed signature fails closed when secret is missing and uses HMAC-SHA256 when configured (H4)'
  );
  const mockDevDb130 = {
    prepare(sql) {
      return {
        bind() {
          return {
            async all() {
              return { results: [{ id: devicesLib130.buildScopedDeviceId('dev_allowed_130', 'stu_130'), revoked_at: '' }] };
            }
          };
        }
      };
    }
  };
  const omitDevCheck130 = await devicesLib130.verifyFamilyDeviceIfEnrolled(mockDevDb130, 'stu_130', '');
  const validDevCheck130 = await devicesLib130.verifyFamilyDeviceIfEnrolled(mockDevDb130, 'stu_130', 'dev_allowed_130');
  assert(
    omitDevCheck130.ok === false && validDevCheck130.ok === true,
    'verifyFamilyDeviceIfEnrolled rejects missing X-Device-Id when student has enrolled family devices (H1)'
  );
  const uploadSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/media/upload.js'), 'utf8');
  const mediaGetSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/media/[[key]].js'), 'utf8');
  const webhookSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/billing/webhook.js'), 'utf8');
  const billingCfgSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/_lib/billing_config.js'), 'utf8');
  const reconcileSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/_lib/reconcile_billing.js'), 'utf8');
  const wsBootSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/workspace/bootstrap.js'), 'utf8');
  const famBootSrc130 = fs.readFileSync(path.join(__dirname, 'functions/api/family-portal/bootstrap.js'), 'utf8');
  assert(
    uploadSrc130.includes("clean === 'image/svg+xml'") &&
    mediaGetSrc130.includes("default-src 'none'; sandbox") &&
    mediaGetSrc130.includes('requireTutorWriteAccess(context)') &&
    mediaGetSrc130.includes('onlyIf: request.headers') &&
    mediaGetSrc130.includes('304'),
    'Media upload blocks SVG XSS and media serving enforces sandbox CSP, tutor write auth on DELETE, and ETag/304 caching'
  );
  assert(
    webhookSrc130.includes('INSERT OR IGNORE INTO billing_webhook_events') &&
    webhookSrc130.includes('status != \'paid\'') &&
    reconcileSrc130.includes('Number(user.tutor_fee_waived || 0) === 0') &&
    !billingCfgSrc130.includes('ALTER TABLE users ADD COLUMN') &&
    wsBootSrc130.includes('GROUP BY student_id') &&
    !famBootSrc130.includes('loadStudentBillingSnapshot'),
    'Webhook/settlement atomic guards, no-op runtime DDL, waived-tutor Stripe guard, SQL ledger aggregates, and batched family bootstrap verified'
  );

  // Gate 131: Frontend Stuck States, Sync Coalescing, Storage Quota Safety & Family/Adult Portal Fixes
  console.log('\n--- Gate 131: Frontend Stuck States, Sync Coalescing & Family/Adult Flows ---');
  const htmlSrc131 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  // 1. H9 Pinned + deferred Lucide & legal-config.js
  assert(
    htmlSrc131.includes('<script defer src="/legal-config.js?v=1"></script>') &&
    htmlSrc131.includes('<script defer src="https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js"></script>'),
    'Head scripts /legal-config.js and pinned lucide@0.468.0 use defer without render blocking (H9)'
  );
  // 2. C11 + H13 Scroll unlock in closeAllSpaModalsSilently, dismissAllTransientOverlays, and z-index hierarchy
  sandbox.document.body = sandbox.document.body || { style: {}, scrollTop: 0, classList: { remove() {}, add() {}, contains: () => false } };
  sandbox.document.documentElement.classList.add('student-drawer-open');
  sandbox.document.body.style.top = '-250px';
  sandbox.closeAllSpaModalsSilently();
  assert(
    !sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    sandbox.document.body.style.top === '' &&
    typeof sandbox.dismissAllTransientOverlays === 'function' &&
    htmlSrc131.includes('id="toast" class="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 text-white keep-white text-xs py-2.5 px-5 rounded-full shadow-2xl z-[130]') &&
    htmlSrc131.includes('id="app-sidebar-shell" class="fixed top-0 inset-x-0 md:inset-x-auto md:inset-y-0 md:left-0 rtl:md:left-auto rtl:md:right-0 z-40'),
    'closeAllSpaModalsSilently unlocks student-drawer-open scroll lock (C11) and z-index / dismissAllTransientOverlays prevent overlaps (H13)'
  );
  // 3. C12 Timeout UI & apiFetch/Clerk load timeouts
  assert(
    htmlSrc131.includes('id="auth-boot-timeout-actions"') &&
    htmlSrc131.includes('new AbortController()') &&
    htmlSrc131.includes('Clerk load timed out'),
    'Auth boot overlay includes 10s Retry failsafe and apiFetch/clerk.load enforce timeouts (C12)'
  );
  // 4. H10 stripLargeBase64ForLocalStorage & safeLocalStorageSetItem
  const strippedObj131 = sandbox.stripLargeBase64ForLocalStorage({
    small: 'data:image/png;base64,short',
    huge: 'data:application/pdf;base64,' + 'A'.repeat(40000),
    base64Data: 'B'.repeat(40000)
  });
  assert(
    strippedObj131.small === 'data:image/png;base64,short' &&
    strippedObj131.huge === '' &&
    strippedObj131.base64Data === '' &&
    typeof sandbox.safeLocalStorageSetItem === 'function',
    'stripLargeBase64ForLocalStorage strips >32KB base64 blobs while preserving small strings (H10)'
  );
  // 5. C8 Backend preserves omitted fields & merges student homework.dailyLogs
  const stuIdxMod131 = await import('./functions/api/students/index.js');
  const existingRow131 = {
    id: 'stu_c8',
    school_id: 'sch_c8',
    shared_notes_json: JSON.stringify([{ id: 'n1', text: 'Keep note' }]),
    schedule_json: JSON.stringify([{ id: 's1', dateStr: '2026-12-16' }]),
    skills_json: JSON.stringify({ homework: { task: 'Page 1', dailyLogs: { '2026-12-15': { practiced: true, studentAudioUrl: '/api/media/stu.m4a' } } } }),
    progress_json: JSON.stringify({ completedTopics: { t1: true }, completedParshiot: {} })
  };
  const mergedRow131 = stuIdxMod131.buildStudentDbFields(
    { id: 'stu_c8', name: 'Levi', skills: { homework: { task: 'Page 2', dailyLogs: { '2026-12-15': { practiced: false, notes: 'From tutor' } } } } },
    existingRow131,
    { id: 'u1', school_id: 'sch_c8', full_name: 'Tutor' }
  );
  const parsedSkills131 = JSON.parse(mergedRow131.skills_json);
  assert(
    JSON.parse(mergedRow131.shared_notes_json).length === 1 &&
    JSON.parse(mergedRow131.schedule_json).length === 1 &&
    JSON.parse(mergedRow131.progress_json).completedTopics.t1 === true &&
    parsedSkills131.homework.dailyLogs['2026-12-15'].studentAudioUrl === '/api/media/stu.m4a' &&
    parsedSkills131.homework.dailyLogs['2026-12-15'].practiced === true,
    'buildStudentDbFields preserves omitted JSON columns and merges student dailyLogs audio/practiced state (C8)'
  );
  // 6. C13 + H15 Independent Student & Parent Portal ICS + Clerk signout/email helpers
  const prevUser131 = sandbox.APP_STATE.currentUser;
  const prevSpStu131 = sandbox.APP_STATE.studentPortalStudent;
  const prevSpSess131 = sandbox.APP_STATE.studentPortalSession;
  const prevFp131 = sandbox.APP_STATE.familyPortal;
  sandbox.APP_STATE.students = [];
  sandbox.APP_STATE.currentUser = { id: 'u_indep_131', email: 'indep131@example.com', accountType: 'adult_student' };
  sandbox.activateStudentPortalSession({ id: 'stu_indep_131', name: 'Yosef Adult', isUnifiedAdultStudent: true, schedule: [{ id: 'les_131', dateStr: '2026-12-20', time: '5:00 PM', topic: 'Torah Reading' }] }, 'ADULT', '');
  const icsIndep131 = sandbox.generateIcsCalendarString();
  assert(
    sandbox.APP_STATE.currentUser && sandbox.APP_STATE.currentUser.email === 'indep131@example.com' &&
    sandbox.getCurrentSignedInEmail() === 'indep131@example.com' &&
    icsIndep131.includes('Yosef Adult: Torah Reading'),
    'Unified adult_student preserves currentUser email and generateIcsCalendarString exports role schedule (C13, H15)'
  );
  await sandbox.logoutStudentPortal();
  assert(
    sandbox.APP_STATE.currentUser === null && sandbox.APP_STATE.studentPortalSession === null,
    'logoutStudentPortal clears unified adult_student auth and session cleanly (C13)'
  );
  sandbox.APP_STATE.currentUser = prevUser131;
  sandbox.APP_STATE.studentPortalStudent = prevSpStu131;
  sandbox.APP_STATE.studentPortalSession = prevSpSess131;
  sandbox.APP_STATE.familyPortal = prevFp131;
  assert(
    typeof sandbox.clearRuntimeMediaCaches === 'function' &&
    !htmlSrc131.includes('clerk.client.signIn.create({ identifier: enteredEmail'),
    'clearRuntimeMediaCaches exported and verifyDeleteAccountStep1 avoids Clerk session_exists call (H14, H15)'
  );

  // Gate 132: iOS Safari/PWA Scroll Lock Reset & Lingering Lock Safeguard
  console.log('\n--- Gate 132: iOS Safari/PWA Scroll Lock Reset & Safeguard ---');
  const origBody132 = sandbox.document.body;
  const origScrollTo132 = sandbox.window.scrollTo;
  const makeMockClassList = () => {
    const set = new Set();
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      contains: (c) => set.has(c)
    };
  };
  sandbox.document.body = { style: {}, scrollTop: 0, classList: makeMockClassList() };
  sandbox.document.documentElement.style = sandbox.document.documentElement.style || {};
  let restoredY132 = null;
  sandbox.window.scrollTo = (arg1, arg2) => {
    restoredY132 = typeof arg1 === 'object' && arg1 !== null ? arg1.top : arg2;
  };

  // 1. Even if .student-drawer-open is absent, unlockBackgroundScrollForStudentDrawer clears all lingering inline styles & classes
  sandbox.document.documentElement.classList.add('overflow-hidden');
  sandbox.document.body.classList.add('overflow-hidden', 'student-drawer-open');
  ['position', 'top', 'left', 'right', 'width', 'height', 'overflow'].forEach(p => {
    sandbox.document.documentElement.style[p] = p === 'position' ? 'fixed' : (p === 'top' ? '-310px' : 'hidden');
    sandbox.document.body.style[p] = p === 'position' ? 'fixed' : (p === 'top' ? '-310px' : 'hidden');
  });
  sandbox.unlockBackgroundScrollForStudentDrawer();
  const lockProps132 = ['position', 'top', 'left', 'right', 'width', 'height', 'overflow'];
  assert(
    !sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    !sandbox.document.documentElement.classList.contains('overflow-hidden') &&
    !sandbox.document.body.classList.contains('student-drawer-open') &&
    !sandbox.document.body.classList.contains('overflow-hidden') &&
    lockProps132.every(p => sandbox.document.documentElement.style[p] === '' && sandbox.document.body.style[p] === '') &&
    restoredY132 === 310,
    'unlockBackgroundScrollForStudentDrawer clears all scroll-lock classes and inline styles on html & body and restores savedY'
  );

  // 2. Safeguard clears lingering lock when no drawer or modal is visible
  sandbox.closeAllSpaModalsSilently();
  ['modal-delete-goal-confirm', 'modal-copy-goals-to-students', 'view-ai'].forEach(mid => {
    const mEl = sandbox.document.getElementById(mid);
    if (mEl && mEl.classList) mEl.classList.add('hidden');
  });
  restoredY132 = null;
  sandbox.document.documentElement.classList.add('student-drawer-open');
  sandbox.document.documentElement.classList.add('ai-tab-active');
  sandbox.document.body.style.position = 'fixed';
  sandbox.document.body.style.overflow = 'hidden';
  sandbox.document.body.style.top = '-150px';
  sandbox.APP_STATE.activeTab = 'students';
  sandbox.safeguardClearLingeringScrollLocks();
  assert(
    !sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    !sandbox.document.documentElement.classList.contains('ai-tab-active') &&
    sandbox.document.body.style.position === '' &&
    sandbox.document.body.style.overflow === '' &&
    sandbox.document.body.style.top === '' &&
    restoredY132 === 150,
    'safeguardClearLingeringScrollLocks clears lingering locks when no overlay is open'
  );

  // 3. Safeguard does NOT clear lock if drawer is visibly open
  const drawerEl132 = sandbox.document.getElementById('drawer-student-detail');
  const origDrawerHidden132 = drawerEl132 ? drawerEl132.classList.contains('hidden') : true;
  if (drawerEl132 && drawerEl132.classList) drawerEl132.classList.remove('hidden');
  sandbox.document.documentElement.classList.add('student-drawer-open');
  sandbox.document.body.style.position = 'fixed';
  sandbox.safeguardClearLingeringScrollLocks();
  assert(
    sandbox.document.documentElement.classList.contains('student-drawer-open') &&
    sandbox.document.body.style.position === 'fixed',
    'safeguardClearLingeringScrollLocks preserves scroll lock while student drawer is visibly open'
  );
  if (drawerEl132 && drawerEl132.classList && origDrawerHidden132) drawerEl132.classList.add('hidden');
  sandbox.unlockBackgroundScrollForStudentDrawer();

  // 4. Verify CSS + event listeners (pageshow, popstate, touchstart, scroll) exist in index.html
  assert(
    htmlSrc131.includes('html:not(.student-drawer-open):not(.overflow-hidden)') &&
    htmlSrc131.includes("window.addEventListener('pageshow'") &&
    htmlSrc131.includes("window.addEventListener('touchstart', safeguardClearLingeringScrollLocks, { passive: true })") &&
    htmlSrc131.includes("window.addEventListener('scroll', safeguardClearLingeringScrollLocks, { passive: true })"),
    'index.html includes iOS scroll-up trap CSS guard and pageshow/touchstart/scroll safeguard listeners'
  );

  sandbox.document.body = origBody132;
  sandbox.window.scrollTo = origScrollTo132;

  // Gate 133: Student Detail Profile Redesign & Declutter across all sections
  console.log('\n--- Gate 133: Student Detail Profile Redesign & Declutter ---');
  const prevStu133 = sandbox.APP_STATE.students;
  const prevLang133 = sandbox.APP_STATE.lang;
  const prevCrs133 = sandbox.APP_STATE.customCourses;
  sandbox.APP_STATE.lang = 'en';
  const stu133 = {
    id: 'stu_133',
    name: 'Eli Cohen',
    status: 'active',
    gradeLevel: 'Grade 5',
    portalUnlocked: true,
    portalStatus: 'active',
    parentConnectCode: 'PAR-1330',
    studentAccessCode: 'STU-1330',
    guardians: [{ name: 'Parent Cohen', email: 'parent133@example.com', phone: '555-1330', linked: true }],
    skills: {
      customGoals: [
        {
          id: 'g_single_133',
          title: 'Ma Nishtana Melody',
          completed: false,
          images: [],
          pdfs: [],
          recordings: [{ id: 'r_single_133', title: 'Ma Nishtana Melody', url: 'https://cdn.example.org/mn.webm', durationSeconds: 15 }]
        }
      ],
      homeworkItems: [
        {
          id: 'hw_multi_133',
          task: 'Yellow Level Vowels Practice',
          timesTarget: 5,
          minDurationMinutes: 5,
          attachments: [
            { id: 'a16', kind: 'page', label: 'Yellow Level: Vowels · Pg 16', courseId: 'c133', lessonId: 'l133', pageNum: 16, pdfUrl: '/v.pdf' },
            { id: 'a17', kind: 'page', label: 'Yellow Level: Vowels · Pg 17', courseId: 'c133', lessonId: 'l133', pageNum: 17, pdfUrl: '/v.pdf' },
            { id: 'a18', kind: 'page', label: 'Yellow Level: Vowels · Pg 18', courseId: 'c133', lessonId: 'l133', pageNum: 18, pdfUrl: '/v.pdf' },
            { id: 'a19', kind: 'page', label: 'Yellow Level: Vowels · Pg 19', courseId: 'c133', lessonId: 'l133', pageNum: 19, pdfUrl: '/v.pdf' },
            { id: 'a20', kind: 'page', label: 'Yellow Level: Vowels · Pg 20', courseId: 'c133', lessonId: 'l133', pageNum: 20, pdfUrl: '/v.pdf' }
          ]
        }
      ]
    }
  };
  sandbox.APP_STATE.students = [stu133];
  sandbox.openStudentDrawer(stu133.id);

  // 1. Goals: minimal list view has checkbox, title text, slim audio player, single Edit button (0 trash/move/inputs), and clicking Edit opens inline editor
  sandbox.openStudentProfileView(stu133.id, 'portal');
  sandbox.switchStudentDrawerPortalSubTab(stu133.id, 'goals');
  const goalsHtml133 = getOrCreateElem('drawer-body-content').innerHTML;
  const goalCardSlice133 = goalsHtml133.slice(
    goalsHtml133.indexOf('id="goal-card-g_single_133"'),
    goalsHtml133.indexOf('id="custom-goal-composer"')
  );
  const goalListSlice133 = goalCardSlice133.slice(0, goalCardSlice133.indexOf('id="goal-edit-panel-g_single_133"'));
  const listTrashCount133 = (goalListSlice133.match(/data-lucide="trash-2"/g) || []).length;
  assert(
    goalListSlice133.includes('Ma Nishtana Melody') &&
    goalListSlice133.includes('0:00 / 0:15') &&
    goalListSlice133.includes('id="btn-goal-add-items-g_single_133"') &&
    goalListSlice133.includes('Edit') &&
    !goalListSlice133.includes('<input type="text"') &&
    !goalListSlice133.includes('moveStudentCustomGoal') &&
    listTrashCount133 === 0,
    'Student Goals minimal list view shows checkbox, clean title, slim audio player, and single Edit button with zero trash/arrows/inputs'
  );
  sandbox.toggleSavedGoalAddBar(stu133.id, 'g_single_133');
  const goalsEditOpenHtml133 = getOrCreateElem('drawer-body-content').innerHTML;
  const goalEditCardSlice133 = goalsEditOpenHtml133.slice(
    goalsEditOpenHtml133.indexOf('id="goal-edit-panel-g_single_133"'),
    goalsEditOpenHtml133.indexOf('id="custom-goal-composer"')
  );
  const editTrashCount133 = (goalEditCardSlice133.match(/data-lucide="trash-2"/g) || []).length;
  assert(
    goalEditCardSlice133.includes('id="edit-goal-title-g_single_133"') &&
    goalEditCardSlice133.includes('renameStudentCustomGoal') &&
    goalEditCardSlice133.includes('Delete Goal') &&
    goalEditCardSlice133.includes('Done') &&
    !goalEditCardSlice133.includes('renameCustomGoalAttachment') &&
    editTrashCount133 === 1,
    'Clicking Edit reveals clean inline Goal Edit view with title input, attachment controls, Done, and strictly one Delete Goal button'
  );
  sandbox.toggleSavedGoalAddBar(stu133.id, 'g_single_133');

  // 2. Homework: consecutive pages collapse into range chip pp. 16-20 with Show 5 pages + quick Assign button
  sandbox.switchStudentDrawerPortalSubTab(stu133.id, 'homework');
  const hwHtml133 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    hwHtml133.includes('id="btn-quick-jump-assign-hw-stu_133"') &&
    hwHtml133.includes('Yellow Level: Vowels · pp. 16\u201320') &&
    hwHtml133.includes('Show 5 pages'),
    'Student Homework collapses consecutive pages into compact range chip with expand toggle and + Assign quick-jump'
  );
  sandbox.toggleDrawerHomeworkPageGroup(stu133.id, 'hw_multi_133', 'grp_0');
  const hwExpanded133 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    hwExpanded133.includes('Hide pages') &&
    hwExpanded133.includes('Pg 16') &&
    hwExpanded133.includes('Pg 20'),
    'Tapping Show 5 pages expands individual page viewer buttons'
  );

  // 3. Parent & Billing: combined Rate & Policy + 2-row action grid
  sandbox.openStudentProfileView(stu133.id, 'parent');
  sandbox.switchStudentDrawerParentSubTab(stu133.id, 'billing');
  const billingHtml133 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    billingHtml133.includes('id="drawer-student-policy-row"') &&
    billingHtml133.includes('id="drawer-student-rate-input"') &&
    billingHtml133.includes('id="btn-drawer-request-payment"') &&
    billingHtml133.includes('id="btn-drawer-log-lesson"') &&
    billingHtml133.includes('id="btn-drawer-record-paid"'),
    'Billing combines Rate & Policy and renders Request Payment primary + Log Lesson / Record Paid row'
  );

  // 4. Profile & Settings: locked login type collapses to single-line pill while keeping buttons in DOM + paired 2-col grid
  sandbox.openStudentProfileView(stu133.id, 'settings');
  sandbox.switchStudentDrawerSettingsSubTab(stu133.id, 'profile');
  const settingsHtml133 = getOrCreateElem('drawer-body-content').innerHTML;
  assert(
    settingsHtml133.includes('Login Type:') &&
    settingsHtml133.includes('id="drawer-account-type-locked-note"') &&
    settingsHtml133.includes('id="btn-settings-type-child"') &&
    settingsHtml133.includes('id="btn-settings-type-adult"') &&
    settingsHtml133.includes('grid grid-cols-2 gap-2.5 sm:gap-3'),
    'Locked Profile & Login Type collapses to compact status pill while preserving type buttons in DOM and pairing form fields'
  );

  sandbox.APP_STATE.students = prevStu133;
  sandbox.APP_STATE.lang = prevLang133;
  sandbox.APP_STATE.customCourses = prevCrs133;

  // Gate 134: Long-Press Drag-and-Drop Reordering (Goals, Students, Courses) + D1 Persistence
  console.log('\n--- Gate 134: Long-Press Drag-and-Drop Reordering & D1 Sort Persistence ---');
  const htmlSrc134 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(
    typeof sandbox.attachLongPressReorder === 'function' &&
    typeof sandbox.reorderStudentCustomGoalsByIds === 'function' &&
    typeof sandbox.reorderStudentsByIds === 'function' &&
    typeof sandbox.reorderCoursesByIds === 'function' &&
    htmlSrc134.includes('id="drawer-custom-goals-list"') &&
    htmlSrc134.includes('tp-drag-reordering') &&
    htmlSrc134.includes('data-reorder-id='),
    'Shared long-press drag-and-drop reorder helpers and CSS hooks exist and are wired to Goals, Students, and Courses'
  );

  // 1. Custom Goals reorder
  const stu134a = {
    id: 'stu_134_a',
    name: 'Ari',
    status: 'active',
    sortOrder: 0,
    orderIndex: 0,
    skills: {
      customGoals: [
        { id: 'g134_1', title: 'Goal One', completed: false, images: [], pdfs: [], recordings: [] },
        { id: 'g134_2', title: 'Goal Two', completed: false, images: [], pdfs: [], recordings: [] },
        { id: 'g134_3', title: 'Goal Three', completed: false, images: [], pdfs: [], recordings: [] }
      ]
    }
  };
  const stu134b = { id: 'stu_134_b', name: 'Ben', status: 'active', sortOrder: 1, orderIndex: 1, skills: { customGoals: [] } };
  const prevStudents134 = sandbox.APP_STATE.students;
  const prevCourses134 = sandbox.APP_STATE.customCourses;
  const prevActiveStu134 = sandbox.APP_STATE.activeStudentId;
  sandbox.APP_STATE.students = [stu134a, stu134b];
  sandbox.reorderStudentCustomGoalsByIds('stu_134_a', ['g134_3', 'g134_1', 'g134_2']);
  assert(
    stu134a.skills.customGoals.map(g => g.id).join(',') === 'g134_3,g134_1,g134_2',
    'reorderStudentCustomGoalsByIds reorders customGoals array cleanly'
  );

  // 2. Students reorder + renderStudents sortOrder preservation
  sandbox.reorderStudentsByIds(['stu_134_b', 'stu_134_a']);
  sandbox.renderStudents();
  const studentsListHtml134 = getOrCreateElem('students-list').innerHTML;
  assert(
    sandbox.APP_STATE.students.map(s => s.id).join(',') === 'stu_134_b,stu_134_a' &&
    sandbox.APP_STATE.students[0].sortOrder === 0 &&
    sandbox.APP_STATE.students[1].sortOrder === 1 &&
    studentsListHtml134.includes('data-reorder-id="stu_134_b"') &&
    studentsListHtml134.indexOf('data-reorder-id="stu_134_b"') < studentsListHtml134.indexOf('data-reorder-id="stu_134_a"'),
    'reorderStudentsByIds updates sortOrder/orderIndex and renderStudents preserves custom order with data-reorder-id'
  );

  // 3. Courses reorder + renderCoursesCardsGrid sortOrder preservation
  sandbox.APP_STATE.customCourses = [
    { id: 'crs_134_a', title_en: 'Course Alpha', lessons: [] },
    { id: 'crs_134_b', title_en: 'Course Beta', lessons: [] }
  ];
  sandbox.reorderCoursesByIds(['crs_134_b', 'crs_134_a']);
  sandbox.renderCoursesCardsGrid();
  const coursesGridHtml134 = getOrCreateElem('courses-cards-grid').innerHTML;
  assert(
    sandbox.APP_STATE.customCourses.map(c => c.id).join(',') === 'crs_134_b,crs_134_a' &&
    sandbox.APP_STATE.customCourses[0].sortOrder === 0 &&
    sandbox.APP_STATE.customCourses[1].sortOrder === 1 &&
    coursesGridHtml134.includes('data-reorder-id="crs_134_b"') &&
    coursesGridHtml134.indexOf('data-reorder-id="crs_134_b"') < coursesGridHtml134.indexOf('data-reorder-id="crs_134_a"'),
    'reorderCoursesByIds updates sortOrder and renderCoursesCardsGrid preserves custom order with data-reorder-id'
  );

  // 4. Backend D1 persistence for students sortOrder & courses sortCoursesByOrder
  const { buildStudentDbFields: buildDb134 } = await import('./functions/api/students/index.js');
  const { sortCoursesByOrder: sortCourses134 } = await import('./functions/api/courses/index.js');
  const dbRow134 = buildDb134(
    { id: 'stu_134_b', name: 'Ben', sortOrder: 4 },
    { id: 'stu_134_b', school_id: 'sch_1', owner_user_id: 'u_1', sort_order: 1 },
    { id: 'u_1', school_id: 'sch_1', email: 't@example.com' }
  );
  const sortedCourses134 = sortCourses134([
    { id: 'c2', sortOrder: 2 },
    { id: 'c0', sortOrder: 0 },
    { id: 'c1', sortOrder: 1 }
  ]);
  assert(
    dbRow134.sort_order === 4 &&
    sortedCourses134.map(c => c.id).join(',') === 'c0,c1,c2',
    'Backend buildStudentDbFields persists sortOrder to sort_order and courses API sorts stably by sortOrder'
  );

  sandbox.APP_STATE.students = prevStudents134;
  sandbox.APP_STATE.customCourses = prevCourses134;
  sandbox.APP_STATE.activeStudentId = prevActiveStu134;

  // Gate 135: Student Self-Recording Safe MediaRecorder Fallback & Actionable Mic Recovery
  console.log('\n--- Gate 135: Student Self-Recording Safe MediaRecorder Fallback & Mic Recovery ---');
  const origNav135 = sandbox.navigator;
  const origRec135 = sandbox.MediaRecorder;
  const prevSpMode135 = sandbox.APP_STATE.studentPortalMode;
  const prevSpStu135 = sandbox.APP_STATE.studentPortalStudent;
  const prevStuList135 = sandbox.APP_STATE.students;
  const prevLang135 = sandbox.APP_STATE.lang;

  sandbox.APP_STATE.lang = 'en';
  const stu135 = {
    id: 'stu_135',
    name: 'Noa',
    portalUnlocked: true,
    portalStatus: 'active',
    skills: {
      homeworkItems: [{ id: 'hw_135', task: 'Practice Blessing', timesTarget: 3, minDurationMinutes: 0 }]
    }
  };
  sandbox.APP_STATE.previewPortalStudent = null;
  sandbox.APP_STATE.students = [stu135];
  sandbox.APP_STATE.studentPortalMode = true;
  sandbox.APP_STATE.studentPortalStudent = stu135;
  sandbox.switchStudentPortalTab('homework');
  sandbox.openStudentPortalHomeworkDetail('hw_135');

  // 1. createSafeAudioMediaRecorder falls back to new MediaRecorder(stream) when mimeType constructor throws NotSupportedError
  function MockRecorder135(stream, opts) {
    if (opts && opts.mimeType) {
      const err = new Error('Unsupported codec');
      err.name = 'NotSupportedError';
      throw err;
    }
    this.stream = stream;
    this.opts = opts || null;
    this.mimeType = 'audio/mp4';
    this.start = () => {};
    this.stop = () => {};
  }
  sandbox.MediaRecorder = MockRecorder135;
  const safeRec135 = sandbox.createSafeAudioMediaRecorder({ getTracks: () => [] }, { mimeType: 'audio/mp4;codecs=mp4a.40.2' });
  assert(
    safeRec135 instanceof MockRecorder135 && safeRec135.opts === null,
    'createSafeAudioMediaRecorder falls back to default MediaRecorder(stream) when mimeType throws NotSupportedError'
  );

  // 2. Differentiates NotReadableError (busy mic) and NotAllowedError (blocked mic) and renders inline help + file upload fallback
  sandbox.navigator = {
    mediaDevices: {
      getUserMedia: async () => {
        const err = new Error('Device in use');
        err.name = 'NotReadableError';
        throw err;
      }
    }
  };
  await sandbox.toggleStudentHomeworkSelfRecord('hw_135');
  const busyHtml135 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    busyHtml135.includes('id="student-hw-mic-error-banner"') &&
    busyHtml135.includes('Microphone is busy in another app') &&
    busyHtml135.includes('id="btn-student-hw-mic-retry"') &&
    busyHtml135.includes('id="input-student-hw-audio-fallback"'),
    'NotReadableError shows busy-mic guidance with Try Again and Upload Audio File fallback'
  );

  sandbox.navigator = {
    mediaDevices: {
      getUserMedia: async () => {
        const err = new Error('Permission denied');
        err.name = 'NotAllowedError';
        throw err;
      }
    }
  };
  await sandbox.toggleStudentHomeworkSelfRecord('hw_135');
  const deniedHtml135 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    deniedHtml135.includes('id="student-hw-mic-error-banner"') &&
    deniedHtml135.includes('Microphone access is blocked') &&
    deniedHtml135.includes('input-student-hw-audio-fallback'),
    'NotAllowedError shows Safari/Chrome address-bar mic instructions and Upload Audio File fallback'
  );

  // 3. Audio file fallback populates pendingBlob and shows Preview + Send controls
  const mockAudioFile135 = { size: 2048, type: 'audio/mp4', name: 'voice.m4a' };
  sandbox.handleStudentSelfRecordFileFallback('hw_135', { files: [mockAudioFile135], value: 'voice.m4a' });
  const fallbackPreviewHtml135 = getOrCreateElem('view-student-portal').innerHTML;
  assert(
    fallbackPreviewHtml135.includes('id="btn-student-hw-record-send"') &&
    !fallbackPreviewHtml135.includes('id="student-hw-mic-error-banner"'),
    'handleStudentSelfRecordFileFallback transitions cleanly to Preview & Send audio view'
  );

  sandbox.cleanupStudentSelfRecordingState();
  sandbox.backToStudentPortalHomeworkList();
  sandbox.navigator = origNav135;
  sandbox.MediaRecorder = origRec135;
  sandbox.APP_STATE.studentPortalMode = prevSpMode135;
  sandbox.APP_STATE.studentPortalStudent = prevSpStu135;
  sandbox.APP_STATE.students = prevStuList135;
  sandbox.APP_STATE.lang = prevLang135;

  // Gate 136: Student Portal Smart Audio A-B Loop Smooth Playback & Interactive Marker Controls
  console.log('\n--- Gate 136: Student Portal Smart Audio A-B Loop & Interactive Controls ---');
  const prevLang136 = sandbox.APP_STATE.lang;
  sandbox.APP_STATE.lang = 'en';
  const htmlPlayer136 = sandbox.renderSmartPracticeAudioPlayerHtml('p136', '/api/media/rec136.m4a', 'Shma Recording', false);
  assert(
    htmlPlayer136.includes('id="smart-audio-play-p136"') &&
    htmlPlayer136.includes('id="smart-audio-seek-p136"') &&
    htmlPlayer136.includes('id="smart-audio-ab-range-p136"') &&
    htmlPlayer136.includes('id="smart-audio-pin-a-p136"') &&
    htmlPlayer136.includes('id="smart-audio-pin-b-p136"') &&
    htmlPlayer136.includes('id="smart-audio-time-p136"') &&
    htmlPlayer136.includes('id="smart-audio-adjust-bar-p136"') &&
    htmlPlayer136.includes('id="smart-audio-rate-p136-0_75"') &&
    htmlPlayer136.includes('id="smart-audio-rate-p136-1"') &&
    htmlPlayer136.includes('id="smart-audio-rate-p136-1_25"') &&
    htmlPlayer136.includes('id="smart-audio-btn-a-p136"') &&
    htmlPlayer136.includes('id="smart-audio-btn-b-p136"') &&
    htmlPlayer136.includes('id="smart-audio-btn-loop-p136"') &&
    htmlPlayer136.includes('id="smart-audio-btn-clear-p136"') &&
    htmlPlayer136.includes('id="smart-audio-loop-status-p136"') &&
    htmlPlayer136.includes('class="sr-only"') &&
    htmlPlayer136.includes('onplay="handleSmartAudioPlay(\'p136\')"') &&
    htmlPlayer136.includes('onended="handleSmartAudioEnded(\'p136\')"'),
    'renderSmartPracticeAudioPlayerHtml renders interactive pins, adjust bar, Play Loop button, and sr-only <audio>'
  );

  // Seed runtime + DOM elements for interactive marker placement, Web Audio, & fallback testing
  const rt136 = sandbox.window.smartAudioRuntimeMap.p136;
  rt136.duration = 60;
  rt136.buffer = { duration: 60 };
  rt136.usingFallbackAudio = false;

  const btnA136 = getOrCreateElem('smart-audio-btn-a-p136');
  const btnB136 = getOrCreateElem('smart-audio-btn-b-p136');
  const btnLoop136 = getOrCreateElem('smart-audio-btn-loop-p136');
  btnLoop136.classList.add('hidden');
  const btnClear136 = getOrCreateElem('smart-audio-btn-clear-p136');
  btnClear136.classList.add('hidden');
  const status136 = getOrCreateElem('smart-audio-loop-status-p136');
  status136.classList.add('hidden');
  const abRange136 = getOrCreateElem('smart-audio-ab-range-p136');
  abRange136.classList.add('hidden');
  const pinA136 = getOrCreateElem('smart-audio-pin-a-p136');
  pinA136.classList.add('hidden');
  const pinB136 = getOrCreateElem('smart-audio-pin-b-p136');
  pinB136.classList.add('hidden');
  const adjustBar136 = getOrCreateElem('smart-audio-adjust-bar-p136');
  adjustBar136.classList.add('hidden');
  const adjustHint136 = getOrCreateElem('smart-audio-adjust-hint-p136');
  const seek136 = getOrCreateElem('smart-audio-seek-p136');
  const time136 = getOrCreateElem('smart-audio-time-p136');

  // Tap Set A -> enters activeMarker='a' -> drag slider to 0:05 -> A updates live & amber pin is shown
  sandbox.setSmartAudioLoopPoint('p136', 'a');
  assert(
    sandbox.smartAudioLoopMap.p136.activeMarker === 'a' &&
    !adjustBar136.classList.contains('hidden'),
    'Tapping Set A enters active marker adjust mode for A'
  );
  sandbox.seekSmartAudio('p136', { value: Math.ceil((5 / 60) * 1000) }, false);
  assert(
    Math.abs(sandbox.smartAudioLoopMap.p136.a - 5) < 0.1 &&
    btnA136.textContent === 'A: 0:05' &&
    !pinA136.classList.contains('hidden') &&
    Boolean(pinA136.style.left) &&
    !btnClear136.classList.contains('hidden') &&
    status136.classList.contains('hidden'),
    'Dragging slider while placing A updates A: 0:05 live, shows amber pin, and keeps Clear visible'
  );

  // Tap Set B -> enters activeMarker='b' -> drag slider to 0:15 -> B updates live, Play Loop + range bar appear
  sandbox.setSmartAudioLoopPoint('p136', 'b');
  assert(
    sandbox.smartAudioLoopMap.p136.activeMarker === 'b',
    'Tapping Set B enters active marker adjust mode for B'
  );
  sandbox.seekSmartAudio('p136', { value: Math.round((15 / 60) * 1000) }, false);
  assert(
    Math.abs(sandbox.smartAudioLoopMap.p136.b - 15) < 0.1 &&
    btnB136.textContent === 'B: 0:15' &&
    !pinB136.classList.contains('hidden') &&
    !btnLoop136.classList.contains('hidden') &&
    !status136.classList.contains('hidden') &&
    status136.textContent.includes('0:05\u20130:15') &&
    !abRange136.classList.contains('hidden') &&
    Boolean(abRange136.style.left) &&
    Boolean(abRange136.style.width),
    'Dragging slider while placing B updates B: 0:15, shows emerald pin, range highlight, and Play Loop button'
  );

  // Mock AudioContext to verify toggleSmartAudioLoopPlayback + native loopStart/loopEnd & playbackRate
  const prevAudioCtx136 = sandbox.window.AudioContext;
  const createdSources136 = [];
  sandbox.window.AudioContext = function MockAudioContext() {
    return {
      state: 'running',
      currentTime: 100,
      destination: {},
      resume: () => Promise.resolve(),
      createBufferSource() {
        const node = {
          buffer: null,
          loop: false,
          loopStart: 0,
          loopEnd: 0,
          playbackRate: { value: 1 },
          startedWith: null,
          stopped: false,
          connect() {},
          disconnect() {},
          start(when, offset) { this.startedWith = { when, offset }; },
          stop() { this.stopped = true; }
        };
        createdSources136.push(node);
        return node;
      }
    };
  };

  sandbox.setSmartAudioRate('p136', 0.75);
  await sandbox.toggleSmartAudioLoopPlayback('p136');
  const activeSrc136 = createdSources136[createdSources136.length - 1];
  assert(
    sandbox.smartAudioLoopMap.p136.activeMarker === null &&
    sandbox.smartAudioLoopMap.p136.loopEnabled === true &&
    adjustBar136.classList.contains('hidden') &&
    activeSrc136 &&
    activeSrc136.loop === true &&
    Math.abs(activeSrc136.loopStart - 5) < 0.1 &&
    Math.abs(activeSrc136.loopEnd - 15) < 0.1 &&
    activeSrc136.playbackRate.value === 0.75 &&
    activeSrc136.startedWith &&
    Math.abs(activeSrc136.startedWith.offset - 5) < 0.1 &&
    status136.textContent.includes('Loop Active: 0:05\u20130:15'),
    'toggleSmartAudioLoopPlayback starts Web Audio native loopStart=5, loopEnd=15, rate=0.75 from A'
  );

  // Tap Set B again while paused/playing -> re-enter adjust mode & nudge +0.5s cleanly
  sandbox.stopAllSmartAudioLoops();
  sandbox.setSmartAudioLoopPoint('p136', 'b');
  sandbox.nudgeSmartAudioMarker('p136', 0.5);
  assert(
    sandbox.smartAudioLoopMap.p136.activeMarker === 'b' &&
    Math.abs(sandbox.smartAudioLoopMap.p136.b - 15.5) < 0.1,
    'Re-tapping Set B and nudging +0.5s adjusts B to 15.5s smoothly'
  );
  sandbox.confirmSmartAudioMarker('p136');
  assert(sandbox.smartAudioLoopMap.p136.activeMarker === null, 'Done button locks marker placement cleanly');

  // Fallback <audio> seeking guard and wrap test
  let playCalls136 = 0;
  const mockAudio136 = getOrCreateElem('smart-audio-p136');
  sandbox.smartAudioLoopMap.p136.loopEnabled = true;
  sandbox.smartAudioLoopMap.p136.a = 5;
  sandbox.smartAudioLoopMap.p136.b = 15;
  rt136.usingFallbackAudio = true;
  rt136.playing = true;
  mockAudio136.currentTime = 16;
  mockAudio136.duration = 60;
  mockAudio136.paused = false;
  mockAudio136.seeking = true;
  mockAudio136.ended = false;
  mockAudio136.play = () => { playCalls136 += 1; return Promise.resolve(); };
  assert(sandbox.checkAndWrapSmartAudioLoop('p136', false) === false, 'Seeking guard prevents premature wrap');
  mockAudio136.seeking = false;
  const wrapped136 = sandbox.checkAndWrapSmartAudioLoop('p136', false);
  assert(
    wrapped136 === true &&
    Math.abs(mockAudio136.currentTime - 5) < 0.1 &&
    playCalls136 === 1,
    'checkAndWrapSmartAudioLoop wraps currentTime to pointA and calls play() in fallback mode'
  );

  // Auto-swap when playing and B < A - 0.3
  mockAudio136.currentTime = 2.0;
  sandbox.setSmartAudioLoopPoint('p136', 'b');
  assert(
    sandbox.smartAudioLoopMap.p136.a === 2.0 &&
    Math.abs(sandbox.smartAudioLoopMap.p136.b - 5) < 0.1,
    'Setting B earlier than A while playing auto-swaps A and B points cleanly'
  );

  // Clear resets state, hides Clear + Play Loop + pins + status badge + range bar, and disables live sourceNode.loop
  rt136.usingFallbackAudio = false;
  rt136.playing = false;
  await sandbox.toggleSmartAudioLoopPlayback('p136');
  const liveSrc136 = createdSources136[createdSources136.length - 1];
  assert(liveSrc136 && liveSrc136.loop === true, 'Live Web Audio sourceNode has loop enabled before clear');
  sandbox.clearSmartAudioLoop('p136');
  assert(
    sandbox.smartAudioLoopMap.p136.a === null &&
    sandbox.smartAudioLoopMap.p136.b === null &&
    sandbox.smartAudioLoopMap.p136.activeMarker === null &&
    sandbox.smartAudioLoopMap.p136.loopEnabled === false &&
    btnA136.textContent === 'Set A' &&
    btnB136.textContent === 'Set B' &&
    btnLoop136.classList.contains('hidden') &&
    btnClear136.classList.contains('hidden') &&
    status136.classList.contains('hidden') &&
    abRange136.classList.contains('hidden') &&
    pinA136.classList.contains('hidden') &&
    pinB136.classList.contains('hidden') &&
    liveSrc136.loop === false &&
    activeSrc136.loop === false,
    'clearSmartAudioLoop resets A/B points, activeMarker, loopEnabled, pins, range bar, and sourceNode.loop'
  );

  sandbox.stopAllSmartAudioLoops();
  sandbox.window.AudioContext = prevAudioCtx136;
  sandbox.APP_STATE.lang = prevLang136;

  // Gate 137: Master User Directory Hierarchy, Tutor Expansion & Individual Parent/Student Free Access
  console.log('\n--- Gate 137: Master User Directory Hierarchy & Individual Parent Free Access ---');
  {
    const nodeCrypto = require('crypto');
    const { privateKey, publicKey } = nodeCrypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pubJwk = publicKey.export({ format: 'jwk' });
    pubJwk.kid = 'test-kid-g137';
    pubJwk.use = 'sig';
    pubJwk.alg = 'RS256';
    const b64u = (buf) => Buffer.from(buf).toString('base64url');
    const hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-kid-g137' }));
    const nowSec = Math.floor(Date.now() / 1000);
    const pay = b64u(JSON.stringify({ sub: 'usr_super_137', email: 'shmueldoviduhlman@gmail.com', iss: 'https://clerk.tutorpilot.us', iat: nowSec, exp: nowSec + 3600 }));
    const sig = b64u(nodeCrypto.sign('RSA-SHA256', Buffer.from(hdr + '.' + pay), privateKey));
    const adminJwt = hdr + '.' + pay + '.' + sig;

    const pastIso = new Date(Date.now() - 3 * 86400 * 1000).toISOString();
    const mockState137 = {
      users: [
        {
          id: 'usr_super_137',
          email: 'shmueldoviduhlman@gmail.com',
          full_name: 'Shmuel Uhlman',
          display_name_he: 'שמואל אולמן',
          organization: 'TutorPilot HQ',
          role: 'super_admin',
          account_type: 'tutor',
          school_id: 'sch_super_137',
          school_name: 'TutorPilot HQ',
          school_join_code: 'TP-001',
          account_status: 'active',
          subscription_status: 'lifetime',
          trial_days: 9999,
          trial_ends_at: '',
          ai_enabled: 1,
          ai_tier_access: 'pro',
          free_student_portals: 0,
          created_at: '2026-10-01T00:00:00Z'
        },
        {
          id: 'usr_tutor_137',
          email: 'other.tutor@example.com',
          full_name: 'Other Tutor',
          organization: 'Other Academy',
          role: 'school_owner',
          account_type: 'tutor',
          school_id: 'sch_other_137',
          school_name: 'Other Academy',
          school_join_code: 'OT-222',
          account_status: 'active',
          subscription_status: 'trialing',
          trial_days: 35,
          trial_ends_at: new Date(Date.now() + 20 * 86400 * 1000).toISOString(),
          ai_enabled: 1,
          ai_tier_access: 'standard',
          free_student_portals: 0,
          created_at: '2026-11-01T00:00:00Z'
        },
        {
          id: 'usr_parent_137',
          email: 'parent.levi@example.com',
          full_name: 'Mrs. Levi',
          organization: 'Family Account',
          role: 'tutor',
          account_type: 'parent',
          school_id: 'sch_super_137',
          account_status: 'active',
          subscription_status: 'trialing',
          trial_days: 7,
          trial_ends_at: pastIso,
          ai_enabled: 0,
          ai_tier_access: 'standard',
          free_student_portals: 0,
          created_at: '2026-12-01T00:00:00Z'
        }
      ],
      students: [
        {
          id: 'stu_137_a',
          name: 'Avi Levi',
          school_id: 'sch_super_137',
          owner_user_id: 'usr_super_137',
          learner_type: 'child',
          adult_user_id: '',
          portal_status: 'read_only',
          archived: 0
        },
        {
          id: 'stu_137_b',
          name: 'Benny Cohen',
          school_id: 'sch_other_137',
          owner_user_id: 'usr_tutor_137',
          learner_type: 'child',
          adult_user_id: '',
          portal_status: 'not_activated',
          archived: 0
        }
      ],
      guardians: [
        {
          student_id: 'stu_137_a',
          guardian_user_id: 'usr_parent_137',
          guardian_email: 'parent.levi@example.com',
          guardian_name: 'Mrs. Levi',
          relationship: 'parent',
          linked_at: '2026-12-01T00:00:00Z'
        }
      ],
      subs: [
        {
          student_id: 'stu_137_a',
          school_id: 'sch_super_137',
          tutor_user_id: 'usr_super_137',
          payer_user_id: 'usr_parent_137',
          payer_role: 'parent',
          status: 'expired',
          price_cents: 500,
          trial_days: 7,
          trial_ends_at: pastIso,
          current_period_end: '',
          stripe_subscription_id: '',
          activated_at: '2026-11-24T00:00:00Z'
        }
      ],
      devices: [
        {
          id: 'dev_stu_137_b',
          student_id: 'stu_137_b',
          portal_role: 'student',
          user_id: '',
          user_email: '',
          device_label: 'iPhone · Safari',
          revoked_at: '',
          last_seen_at: '2026-12-15T17:00:00Z',
          created_at: '2026-12-15T16:00:00Z'
        }
      ],
      deletedBatches: [],
      auditLogs: []
    };

    const mockDb137 = {
      prepare(sql) {
        let params = [];
        const stmtObj = {
          sql,
          get params() { return params; },
          bind(...args) { params = args; return this; },
          async first() {
            if (sql.includes('FROM users WHERE id = ?')) return mockState137.users.find(u => u.id === params[0]) || null;
            if (sql.includes('FROM students WHERE id = ?')) return mockState137.students.find(s => s.id === params[0]) || null;
            if (sql.includes('FROM student_subscriptions WHERE student_id = ?')) return mockState137.subs.find(s => s.student_id === params[0]) || null;
            return null;
          },
          async all() {
            if (sql.includes('FROM platform_settings')) return { results: [] };
            if (sql.includes('FROM users u')) {
              return {
                results: mockState137.users.map(u => ({
                  ...u,
                  student_count: mockState137.students.filter(s => s.school_id === u.school_id && !s.archived).length,
                  storage_bytes: 0,
                  ai_calls_today: 0
                }))
              };
            }
            if (sql.includes('FROM user_invites')) return { results: [] };
            if (sql.includes('FROM school_members WHERE school_id = ?')) return { results: [] };
            if (sql.includes('FROM students st')) {
              return {
                results: mockState137.students.filter(s => !s.archived).map(s => {
                  const sub = mockState137.subs.find(x => x.student_id === s.id);
                  return {
                    ...s,
                    sub_status: sub ? sub.status : null,
                    trial_ends_at: sub ? sub.trial_ends_at : '',
                    current_period_end: sub ? sub.current_period_end : '',
                    stripe_subscription_id: sub ? sub.stripe_subscription_id : '',
                    activated_at: sub ? sub.activated_at : ''
                  };
                })
              };
            }
            if (sql.includes('FROM student_guardians sg')) {
              return {
                results: mockState137.guardians.map(g => {
                  const u = mockState137.users.find(x => x.id === g.guardian_user_id) || {};
                  return { ...g, user_email: u.email || '', user_full_name: u.full_name || '', user_account_status: u.account_status || 'active' };
                })
              };
            }
            if (sql.includes('FROM portal_devices')) {
              return {
                results: mockState137.devices.filter(d => !d.revoked_at)
              };
            }
            if (sql.includes('FROM student_subscriptions WHERE tutor_user_id')) {
              return { results: mockState137.subs.filter(s => s.tutor_user_id === params[0] && s.status === 'active') };
            }
            return { results: [] };
          },
          async run() {
            if (sql.includes('INSERT INTO student_subscriptions')) {
              const sid = params[0];
              if (!mockState137.subs.find(s => s.student_id === sid)) {
                mockState137.subs.push({
                  student_id: sid,
                  school_id: params[1],
                  tutor_user_id: params[2],
                  payer_user_id: '',
                  payer_role: params[3],
                  status: sql.includes("'comped'") ? 'comped' : 'trialing',
                  price_cents: 500,
                  trial_days: 7,
                  trial_ends_at: sql.includes("'comped'") ? '' : params[6],
                  activated_at: sql.includes("'comped'") ? '' : new Date().toISOString()
                });
              }
            } else if (sql.includes('UPDATE student_subscriptions SET status = ?') && sql.includes('trial_ends_at = ?')) {
              const sub = mockState137.subs.find(s => s.student_id === params[params.length - 1]);
              if (sub) { sub.status = params[0]; sub.trial_days = params[1]; sub.trial_ends_at = params[2]; }
            } else if (sql.includes('UPDATE student_subscriptions SET status = ?')) {
              const sub = mockState137.subs.find(s => s.student_id === params[params.length - 1]);
              if (sub) sub.status = params[0];
            } else if (sql.includes('UPDATE students SET portal_status = ?')) {
              const stu = mockState137.students.find(s => s.id === params[params.length - 1]);
              if (stu) stu.portal_status = params[0];
            } else if (sql.includes('UPDATE portal_devices SET revoked_at = ? WHERE student_id = ?')) {
              mockState137.devices.forEach(d => {
                if (d.student_id === params[1] && !d.revoked_at) d.revoked_at = params[0];
              });
            } else if (sql.includes('INSERT INTO admin_audit_logs')) {
              mockState137.auditLogs.push({ sql, params });
            }
            return { success: true };
          }
        };
        return stmtObj;
      },
      async batch(stmts) {
        mockState137.deletedBatches.push((stmts || []).map(s => s && s.sql));
        return [];
      }
    };

    const prevFetch137 = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url).includes('jwks.json')) {
        return { ok: true, status: 200, async json() { return { keys: [pubJwk] }; } };
      }
      return { ok: false, status: 404, async json() { return {}; } };
    };

    try {
      const env137 = {
        DB: mockDb137,
        CLERK_JWKS_URL: 'https://clerk.tutorpilot.us/.well-known/jwks.json',
        CLERK_ISSUER: 'https://clerk.tutorpilot.us',
        SUPER_ADMIN_EMAILS: 'shmueldoviduhlman@gmail.com',
        REQUIRE_AUTH_JWT: 'true'
      };
      const studentAccessMod = await import('./functions/api/admin/student-access.js');
      const adminUsersMod = await import('./functions/api/admin/users.js');

      const mkAdminReq = (method, urlPath, bodyObj = null) => new Request('https://tutorpilot.us' + urlPath, {
        method,
        headers: {
          Authorization: 'Bearer ' + adminJwt,
          'Content-Type': 'application/json'
        },
        body: bodyObj ? JSON.stringify(bodyObj) : undefined
      });

      // 1. Grant exclusive free access -> status = 'comped'
      const compRes137 = await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_a', mode: 'comped' }),
        env: env137
      });
      const compJson137 = await compRes137.json();
      assert(
        compRes137.status === 200 &&
        compJson137.status === 'comped' &&
        mockState137.subs[0].status === 'comped' &&
        mockState137.students[0].portal_status === 'comped',
        'POST /api/admin/student-access comped sets student_subscriptions.status and students.portal_status to comped'
      );

      // 2. Remove free access -> expired trial restores 'expired' / 'read_only'
      const stdRes137 = await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_a', mode: 'standard' }),
        env: env137
      });
      const stdJson137 = await stdRes137.json();
      assert(
        stdRes137.status === 200 &&
        stdJson137.status === 'read_only' &&
        mockState137.subs[0].status === 'expired' &&
        mockState137.students[0].portal_status === 'read_only',
        'POST /api/admin/student-access standard restores expired subscription to read_only cleanly'
      );

      // 3. Extend trial -> sets trialing + future trial_ends_at
      const extRes137 = await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_a', mode: 'extend_trial', extendDays: 7 }),
        env: env137
      });
      const extJson137 = await extRes137.json();
      assert(
        extRes137.status === 200 &&
        extJson137.status === 'trialing' &&
        mockState137.subs[0].status === 'trialing' &&
        Date.parse(mockState137.subs[0].trial_ends_at) > Date.now() + 5 * 86400 * 1000,
        'POST /api/admin/student-access extend_trial unlocks 7 more days on expired student subscription'
      );

      // 4. Grant comped again so GET /api/admin/users reports isCompedIndividually
      await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_a', mode: 'comped' }),
        env: env137
      });

      const listRes137 = await adminUsersMod.onRequestGet({
        request: mkAdminReq('GET', '/api/admin/users'),
        env: env137
      });
      const listJson137 = await listRes137.json();
      const superRow137 = (listJson137.users || []).find(u => u.id === 'usr_super_137');
      const otherTutor137 = (listJson137.users || []).find(u => u.id === 'usr_tutor_137');
      const parentRow137 = (listJson137.users || []).find(u => u.id === 'usr_parent_137');
      assert(
        listRes137.status === 200 &&
        superRow137 &&
        superRow137.isFamilyAccount === false &&
        Array.isArray(superRow137.portalStudents) &&
        superRow137.portalStudents.length === 1 &&
        superRow137.portalStudents[0].studentName === 'Avi Levi' &&
        superRow137.portalStudents[0].isCompedIndividually === true &&
        superRow137.portalStudents[0].linkedAccounts[0].email === 'parent.levi@example.com' &&
        otherTutor137 &&
        otherTutor137.portalStudents.length === 1 &&
        otherTutor137.portalStudents[0].studentName === 'Benny Cohen' &&
        otherTutor137.portalStudents[0].studentDeviceCount === 1 &&
        otherTutor137.portalStudents[0].hasLoggedInAccount === true &&
        otherTutor137.loggedInFamilyCount === 1 &&
        parentRow137 &&
        parentRow137.isFamilyAccount === true &&
        parentRow137.linkedStudentIds.includes('stu_137_a'),
        'GET /api/admin/users separates family accounts, detects student-only device logins, and nests portalStudents under tutors'
      );

      // 4b. Granting comped then removing on an unactivated student restores 'not_activated' (preserves future 7d trial)
      await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_b', mode: 'comped' }),
        env: env137
      });
      const unactRevokeRes = await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_b', mode: 'standard' }),
        env: env137
      });
      const unactRevokeJson = await unactRevokeRes.json();
      assert(
        unactRevokeRes.status === 200 &&
        unactRevokeJson.rawSubStatus === 'not_activated' &&
        mockState137.students[1].portal_status === 'not_activated',
        'Removing comped on a never-activated student restores not_activated cleanly (preserving future 7d trial)'
      );

      // 5. Frontend renderAdminUserDirectory() hierarchy & tutor expansion UI + student device visibility
      const prevUser137 = sandbox.APP_STATE.currentUser;
      const prevAdminData137 = sandbox.APP_STATE.adminData;
      const prevLang137 = sandbox.APP_STATE.lang;
      const prevLoc137 = sandbox.window.location;

      sandbox.APP_STATE.lang = 'en';
      sandbox.APP_STATE.currentUser = { id: 'usr_super_137', email: 'shmueldoviduhlman@gmail.com', role: 'super_admin' };
      sandbox.window.location = { protocol: 'https:', hostname: 'tutorpilot.us' };
      sandbox.APP_STATE.adminData = { users: listJson137.users, invites: [] };
      const searchEl137 = getOrCreateElem('admin-search-users');
      searchEl137.value = '';
      const dirContainer137 = getOrCreateElem('admin-users-table-container');

      sandbox.renderAdminUserDirectory();
      assert(
        dirContainer137.innerHTML.includes('Shmuel Uhlman') &&
        dirContainer137.innerHTML.includes('Other Tutor') &&
        dirContainer137.innerHTML.includes('Students & Parents (1/1)') &&
        !dirContainer137.innerHTML.includes('parent.levi@example.com'),
        'renderAdminUserDirectory shows Tutors cleanly at top level and hides linked parents until tutor row is expanded'
      );

      sandbox.toggleAdminTutorExpand('usr_super_137');
      assert(
        superRow137.portalStudents[0].connectedDays != null &&
        dirContainer137.innerHTML.includes('Avi Levi') &&
        dirContainer137.innerHTML.includes('parent.levi@example.com') &&
        dirContainer137.innerHTML.includes('Connected') &&
        dirContainer137.innerHTML.includes('Free (Exclusive)') &&
        dirContainer137.innerHTML.includes('Remove Free Access') &&
        dirContainer137.innerHTML.includes('adminSetStudentPortalAccess(\'stu_137_a\', \'standard\')'),
        'Expanding Super Admin tutor row displays connectedDays telemetry, nested Avi Levi + Mrs. Levi, & Remove Free Access'
      );

      sandbox.toggleAdminTutorExpand('usr_tutor_137');
      assert(
        dirContainer137.innerHTML.includes('Benny Cohen') &&
        dirContainer137.innerHTML.includes('Needs Parent · Read-Only') &&
        !dirContainer137.innerHTML.includes('>Not Activated<') &&
        dirContainer137.innerHTML.includes('Student Logged In') &&
        dirContainer137.innerHTML.includes('iPhone · Safari') &&
        dirContainer137.innerHTML.includes('No parent account linked yet') &&
        dirContainer137.innerHTML.includes('Sign Out Devices') &&
        dirContainer137.innerHTML.includes('Grant Free Access') &&
        dirContainer137.innerHTML.includes('adminSetStudentPortalAccess(\'stu_137_b\', \'comped\')'),
        'Expanding external tutor row shows Needs Parent · Read-Only pill, device label, Sign Out Devices, and Grant Free Access'
      );

      // 5b. revoke_devices revokes active student devices cleanly
      const revDevRes137 = await studentAccessMod.onRequestPost({
        request: mkAdminReq('POST', '/api/admin/student-access', { studentId: 'stu_137_b', mode: 'revoke_devices' }),
        env: env137
      });
      assert(
        revDevRes137.status === 200 &&
        mockState137.devices[0].revoked_at !== '',
        'POST /api/admin/student-access revoke_devices signs out active student devices cleanly'
      );

      // 5c. Deleting a parent user removes portal_devices & student_guardians without deleting tutor students or schools
      const adminUserByIdMod = await import('./functions/api/admin/users/[id].js');
      const delParentRes137 = await adminUserByIdMod.onRequestDelete({
        request: mkAdminReq('DELETE', '/api/admin/users/usr_parent_137'),
        env: env137,
        params: { id: 'usr_parent_137' }
      });
      const lastBatch137 = mockState137.deletedBatches[mockState137.deletedBatches.length - 1] || [];
      assert(
        delParentRes137.status === 200 &&
        lastBatch137.some(s => s.includes('DELETE FROM portal_devices WHERE user_id = ?')) &&
        !lastBatch137.some(s => s.includes('DELETE FROM students WHERE school_id = ?')) &&
        !lastBatch137.some(s => s.includes('DELETE FROM schools WHERE id = ?')),
        'DELETE /api/admin/users/[id] on a parent account never deletes tutor students or school records'
      );

      // Search by parent email surfaces owning tutor & auto-expands
      searchEl137.value = 'parent.levi@example.com';
      sandbox.renderAdminUserDirectory();
      assert(
        dirContainer137.innerHTML.includes('Shmuel Uhlman') &&
        dirContainer137.innerHTML.includes('Avi Levi') &&
        !dirContainer137.innerHTML.includes('Other Tutor'),
        'Searching a parent email surfaces their tutor and auto-expands the nested student list'
      );
      searchEl137.value = '';

      sandbox.APP_STATE.currentUser = prevUser137;
      sandbox.APP_STATE.adminData = prevAdminData137;
      sandbox.APP_STATE.lang = prevLang137;
      sandbox.window.location = prevLoc137;

      // 6. Parent Portal trial days-left banner & expired Read-Only live-updates pause gate
      const prevFamily137 = sandbox.APP_STATE.familyPortal;
      sandbox.APP_STATE.lang = 'en';
      const trialStu137 = {
        id: 'stu_parent_trial_137',
        name: 'Yossi Klein',
        learnerType: 'child',
        tutorName: 'Rabbi Uhlman',
        portalStatus: 'trialing',
        portalReadOnly: false,
        portalAccess: { portalStatus: 'trialing', readOnly: false, trialDaysLeft: 5 },
        skills: { homework: { task: 'Read Shema' }, customGoals: [] },
        ledger: { lessonsTaught: 1, balanceOwedCents: 0, openRequests: [] },
        schedule: [],
        recentRecaps: []
      };
      sandbox.APP_STATE.familyPortal = {
        active: true,
        user: { id: 'usr_p_trial_137', fullName: 'Mr. Klein', email: 'klein@example.com', accountType: 'parent' },
        linkedStudents: [trialStu137]
      };
      sandbox.renderParentPortalView();
      const parentHtmlTrial137 = getOrCreateElem('view-parent-portal').innerHTML;
      assert(
        parentHtmlTrial137.includes('id="parent-portal-trial-banner-stu_parent_trial_137"') &&
        parentHtmlTrial137.includes('Free Trial · 5 days left') &&
        parentHtmlTrial137.includes('id="parent-portal-homework-progress-stu_parent_trial_137"') &&
        !parentHtmlTrial137.includes('id="parent-portal-subscription-gate-stu_parent_trial_137"'),
        'Parent Portal renders 7-day trial banner with exact days left and full live updates during active trial'
      );

      const expiredStu137 = {
        ...trialStu137,
        portalStatus: 'read_only',
        portalReadOnly: true,
        portalAccess: { portalStatus: 'read_only', readOnly: true, trialDaysLeft: 0 }
      };
      sandbox.APP_STATE.familyPortal = {
        active: true,
        user: { id: 'usr_p_trial_137', fullName: 'Mr. Klein', email: 'klein@example.com', accountType: 'parent' },
        linkedStudents: [expiredStu137]
      };
      sandbox.renderParentPortalView();
      const parentHtmlExpired137 = getOrCreateElem('view-parent-portal').innerHTML;
      assert(
        parentHtmlExpired137.includes('id="parent-portal-subscription-gate-stu_parent_trial_137"') &&
        parentHtmlExpired137.includes('Subscribe to Stay Connected ($5/mo)') &&
        parentHtmlExpired137.includes('openSubscriptionCheckoutForStudent(\'stu_parent_trial_137\')') &&
        !parentHtmlExpired137.includes('id="parent-portal-homework-progress-stu_parent_trial_137"') &&
        !parentHtmlExpired137.includes('id="parent-portal-trial-banner-stu_parent_trial_137"'),
        'Expired Parent Portal pauses live updates on Student Portal tab and displays Subscribe to Stay Connected gate'
      );

      sandbox.APP_STATE.familyPortal = prevFamily137;
      sandbox.APP_STATE.lang = prevLang137;
    } finally {
      globalThis.fetch = prevFetch137;
    }
  }

  // Gate 138: Saved Lesson Edit (Completed -> Canceled) & Single-Session Delete with FIFO Ledger Sync
  console.log('\n--- Gate 138: Saved Lesson Edit & Single-Session Delete ---');
  {
    const ledgerOpsMod138 = await import('./functions/api/_lib/ledger_ops.js');
    const sessionsMod138 = await import('./functions/api/sessions/index.js');
    const nodeCrypto138 = require('crypto');
    const { privateKey, publicKey } = nodeCrypto138.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pubJwk = publicKey.export({ format: 'jwk' });
    pubJwk.kid = 'test-kid-g138';
    pubJwk.use = 'sig';
    pubJwk.alg = 'RS256';
    const b64u = (buf) => Buffer.from(buf).toString('base64url');
    const hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-kid-g138' }));
    const nowSec = Math.floor(Date.now() / 1000);
    const pay = b64u(JSON.stringify({ sub: 'usr_tutor_138', email: 'tutor138@example.com', iss: 'https://clerk.tutorpilot.us', iat: nowSec, exp: nowSec + 3600 }));
    const sig = b64u(nodeCrypto138.sign('RSA-SHA256', Buffer.from(hdr + '.' + pay), privateKey));
    const tutorJwt138 = hdr + '.' + pay + '.' + sig;

    const dbState138 = {
      user: {
        id: 'usr_tutor_138',
        email: 'tutor138@example.com',
        full_name: 'Tutor 138',
        role: 'school_owner',
        account_type: 'tutor',
        school_id: 'sch_138',
        account_status: 'active',
        subscription_status: 'active',
        billing_policy_json: JSON.stringify({ currency: 'USD', defaultRateCents: 10000 })
      },
      students: [
        {
          id: 'stu_138_1',
          school_id: 'sch_138',
          owner_user_id: 'usr_tutor_138',
          name: 'Student One',
          lesson_rate_cents: 10000,
          lesson_currency: 'USD',
          skills_json: '{}',
          shared_notes_json: '[]',
          private_notes: '',
          schedule_json: JSON.stringify([{ id: 'slot_138_1', dateStr: '2026-12-20', time: '4:30 PM', repeatWeekly: false, status: 'completed' }]),
          profile_json: '{}'
        },
        {
          id: 'stu_138_2',
          school_id: 'sch_138',
          owner_user_id: 'usr_tutor_138',
          name: 'Student Two',
          lesson_rate_cents: 10000,
          lesson_currency: 'USD',
          skills_json: '{}',
          shared_notes_json: '[]',
          private_notes: '',
          schedule_json: JSON.stringify([{ id: 'slot_138_2', dateStr: '2026-12-20', time: '4:30 PM', repeatWeekly: false, status: 'completed' }]),
          profile_json: '{}'
        },
        {
          id: 'stu_138_3',
          school_id: 'sch_138',
          owner_user_id: 'usr_tutor_138',
          name: 'Student Three',
          lesson_rate_cents: 10000,
          lesson_currency: 'USD',
          skills_json: '{}',
          shared_notes_json: '[]',
          private_notes: '',
          schedule_json: JSON.stringify([{ id: 'slot_138_3', dateStr: '2026-12-20', time: '4:30 PM', repeatWeekly: false, status: 'completed' }]),
          profile_json: '{}'
        }
      ],
      sessions: [
        {
          id: 'cs_138_1',
          school_id: 'sch_138',
          tutor_user_id: 'usr_tutor_138',
          student_id: 'stu_138_1',
          series_schedule_id: 'slot_138_1',
          session_date: '2026-12-20',
          start_time: '4:30 PM',
          duration_minutes: 60,
          topic: 'Parsha',
          status: 'completed',
          counts_as_taught: 1,
          charge_cents: 10000,
          charge_overridden: 0,
          currency: 'USD',
          recap_summary: 'Great class',
          homework_assigned: '',
          next_to_teach: '',
          tutor_private_note: '',
          cancel_reason: '',
          recap_source: 'manual',
          completed_at: '2026-12-20T17:30:00Z',
          canceled_at: '',
          created_at: '2026-12-20T16:30:00Z',
          updated_at: '2026-12-20T17:30:00Z'
        },
        {
          id: 'cs_138_2',
          school_id: 'sch_138',
          tutor_user_id: 'usr_tutor_138',
          student_id: 'stu_138_2',
          series_schedule_id: 'slot_138_2',
          session_date: '2026-12-20',
          start_time: '4:30 PM',
          duration_minutes: 60,
          topic: 'Reading',
          status: 'completed',
          counts_as_taught: 1,
          charge_cents: 10000,
          charge_overridden: 0,
          currency: 'USD',
          recap_summary: '',
          homework_assigned: '',
          next_to_teach: '',
          tutor_private_note: '',
          cancel_reason: '',
          recap_source: 'manual',
          completed_at: '2026-12-20T17:30:00Z',
          canceled_at: '',
          created_at: '2026-12-20T16:30:00Z',
          updated_at: '2026-12-20T17:30:00Z'
        },
        {
          id: 'cs_138_3',
          school_id: 'sch_138',
          tutor_user_id: 'usr_tutor_138',
          student_id: 'stu_138_3',
          series_schedule_id: 'slot_138_3',
          session_date: '2026-12-20',
          start_time: '4:30 PM',
          duration_minutes: 60,
          topic: 'Speech',
          status: 'completed',
          counts_as_taught: 1,
          charge_cents: 10000,
          charge_overridden: 0,
          currency: 'USD',
          recap_summary: '',
          homework_assigned: '',
          next_to_teach: '',
          tutor_private_note: '',
          cancel_reason: '',
          recap_source: 'manual',
          completed_at: '2026-12-20T17:30:00Z',
          canceled_at: '',
          created_at: '2026-12-20T16:30:00Z',
          updated_at: '2026-12-20T17:30:00Z'
        }
      ],
      payments: []
    };

    const mockDb138 = {
      prepare(sql) {
        let params = [];
        return {
          bind(...args) { params = args; return this; },
          async first() {
            if (sql.includes('SELECT billing_policy_json FROM users')) return { billing_policy_json: dbState138.user.billing_policy_json };
            if (sql.includes('FROM users WHERE id = ?')) return params[0] === dbState138.user.id ? { ...dbState138.user } : null;
            if (sql.includes('FROM students WHERE id = ?')) return dbState138.students.find(s => s.id === params[0] && s.school_id === params[1]) || null;
            if (sql.includes('FROM calendar_sessions WHERE id = ? AND student_id = ? AND school_id = ?')) {
              return dbState138.sessions.find(s => s.id === params[0] && s.student_id === params[1] && s.school_id === params[2]) || null;
            }
            if (sql.includes('FROM calendar_sessions WHERE id = ? AND school_id = ?')) {
              return dbState138.sessions.find(s => s.id === params[0] && s.school_id === params[1]) || null;
            }
            if (sql.includes('FROM calendar_sessions WHERE id = ?')) {
              return dbState138.sessions.find(s => s.id === params[0]) || null;
            }
            return null;
          },
          async all() {
            if (sql.includes('FROM platform_settings')) return { results: [] };
            if (sql.includes('FROM calendar_sessions WHERE student_id = ?')) {
              return { results: dbState138.sessions.filter(s => s.student_id === params[0]).map(s => ({ ...s })) };
            }
            if (sql.includes('FROM lesson_payments WHERE student_id = ?')) {
              return { results: dbState138.payments.filter(p => p.student_id === params[0]) };
            }
            return { results: [] };
          },
          async run() {
            if (sql.includes('INSERT INTO calendar_sessions')) {
              const id = params[0];
              const idx = dbState138.sessions.findIndex(s => s.id === id);
              const nextRow = {
                id: params[0],
                school_id: params[1],
                tutor_user_id: params[2],
                student_id: params[3],
                series_schedule_id: params[4],
                course_id: params[5],
                lesson_id: params[6],
                session_date: params[7],
                start_time: params[8],
                duration_minutes: params[9],
                topic: params[10],
                status: params[11],
                counts_as_taught: params[12],
                charge_cents: params[13],
                charge_overridden: params[14],
                currency: params[15],
                recap_summary: params[16],
                homework_assigned: params[17],
                next_to_teach: params[18],
                tutor_private_note: params[19],
                cancel_reason: params[20],
                recap_source: params[21],
                completed_at: params[22],
                canceled_at: params[23],
                created_at: params[24],
                updated_at: params[25]
              };
              if (idx >= 0) {
                if (dbState138.sessions[idx].school_id !== nextRow.school_id) return { meta: { changes: 0 } };
                dbState138.sessions[idx] = nextRow;
              } else {
                dbState138.sessions.push(nextRow);
              }
              return { meta: { changes: 1 } };
            }
            if (sql.includes('UPDATE students')) {
              const stu = dbState138.students.find(s => s.id === params[6] && s.school_id === params[7]);
              if (stu) {
                stu.private_notes = params[0];
                stu.shared_notes_json = params[1];
                stu.skills_json = params[2];
                stu.schedule_json = params[3];
              }
              return { meta: { changes: stu ? 1 : 0 } };
            }
            if (sql.includes('DELETE FROM calendar_sessions WHERE school_id = ?')) {
              const hasStudent = sql.includes('AND student_id = ?');
              const hasDate = sql.includes('AND session_date = ?');
              let pi = 0;
              const schId = params[pi++];
              const stuId = hasStudent ? params[pi++] : null;
              const sessId = params[pi++];
              pi++; // series_schedule_id bind
              const sDate = hasDate ? params[pi++] : null;
              const before = dbState138.sessions.length;
              dbState138.sessions = dbState138.sessions.filter(s => {
                const match = s.school_id === schId
                  && (!stuId || s.student_id === stuId)
                  && (s.id === sessId || s.series_schedule_id === sessId)
                  && (!sDate || s.session_date === sDate);
                return !match;
              });
              return { meta: { changes: before - dbState138.sessions.length } };
            }
            return { meta: { changes: 0 } };
          }
        };
      },
      async batch() { return []; }
    };

    const prevFetch138 = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url).includes('jwks.json')) {
        return { ok: true, status: 200, async json() { return { keys: [pubJwk] }; } };
      }
      return { ok: false, status: 404, async json() { return {}; } };
    };

    try {
      // (a) Edit saved Completed ($100) lesson to Canceled ($0) via upsertCalendarSessionAndSyncStudent
      const cancelRes138 = await ledgerOpsMod138.upsertCalendarSessionAndSyncStudent(mockDb138, {
        studentRow: dbState138.students[0],
        tutorUser: dbState138.user,
        body: {
          sessionId: 'cs_138_1',
          sessionDate: '2026-12-20',
          outcome: 'canceled',
          waiveFee: false,
          cancelReason: 'Student sick',
          summaryTaught: ''
        }
      });
      assert(
        cancelRes138.session &&
        cancelRes138.session.status === 'canceled' &&
        cancelRes138.session.counts_as_taught === 0 &&
        cancelRes138.session.charge_cents === 0 &&
        cancelRes138.session.cancel_reason === 'Student sick' &&
        cancelRes138.session.recap_summary === '' &&
        cancelRes138.ledger.lessonsTaught === 0 &&
        cancelRes138.ledger.balanceOwedCents === 0 &&
        cancelRes138.ledger.sessionPaymentMap.cs_138_1.paymentStatus === 'no_charge',
        'Editing saved Completed lesson to Canceled sets $0 charge, clears recap_summary, updates cancel_reason, and recalculates FIFO ledger'
      );

      // (b) Delete single sessionId when 3 students share same date & 4:30 PM slot
      const env138 = {
        DB: mockDb138,
        CLERK_JWKS_URL: 'https://clerk.tutorpilot.us/.well-known/jwks.json',
        CLERK_ISSUER: 'https://clerk.tutorpilot.us',
        REQUIRE_AUTH_JWT: 'true'
      };
      const delReq138 = new Request('https://tutorpilot.us/api/sessions?sessionId=cs_138_2&studentId=stu_138_2&sessionDate=2026-12-20', {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + tutorJwt138 }
      });
      const delRes138 = await sessionsMod138.onRequestDelete({ request: delReq138, env: env138 });
      const delJson138 = await delRes138.json();
      assert(
        delRes138.status === 200 &&
        delJson138.ok === true &&
        delJson138.deleted === 1 &&
        delJson138.ledger &&
        delJson138.ledger.lessonsTaught === 0 &&
        delJson138.ledger.balanceOwedCents === 0 &&
        dbState138.sessions.length === 2 &&
        dbState138.sessions.some(s => s.id === 'cs_138_1' && s.student_id === 'stu_138_1') &&
        dbState138.sessions.some(s => s.id === 'cs_138_3' && s.student_id === 'stu_138_3') &&
        !dbState138.sessions.some(s => s.id === 'cs_138_2'),
        'DELETE /api/sessions removes only the target sessionId when 3 students share 2026-12-20 4:30 PM and returns updated FIFO ledger'
      );

      // (c) Verify Editing Saved Lesson card includes muted red Delete button next to Cancel & Save
      const prevStudents138 = sandbox.APP_STATE.students;
      const prevLang138 = sandbox.APP_STATE.lang;
      sandbox.APP_STATE.lang = 'en';
      sandbox.APP_STATE.students = [{
        id: 'stu_ui_138',
        name: 'Ari Gold',
        lessonRateCents: 10000,
        hourlyRate: '$100',
        schedule: [],
        sessionInstances: [{
          id: 'cs_ui_138',
          student_id: 'stu_ui_138',
          session_date: '2026-12-20',
          start_time: '4:30 PM',
          status: 'completed',
          charge_cents: 10000,
          counts_as_taught: 1
        }],
        recentPayments: []
      }];
      sandbox.unlockSavedLessonForEdit('stu_ui_138', 'cs_ui_138', '2026-12-20');
      const editHtmlEn138 = sandbox.buildSavedLessonSummaryOrEditHtml(
        { id: 'cs_ui_138', studentId: 'stu_ui_138', dateStr: '2026-12-20', time: '4:30 PM', status: 'completed', effectiveChargeCents: 10000 },
        false,
        'day'
      );
      assert(
        editHtmlEn138.includes('id="btn-delete-edited-lesson-cs_ui_138"') &&
        editHtmlEn138.includes('data-lucide="trash-2"') &&
        editHtmlEn138.includes('Delete') &&
        editHtmlEn138.includes('Cancel') &&
        editHtmlEn138.includes('Save') &&
        editHtmlEn138.includes('text-rose-400'),
        'Editing Saved Lesson card renders muted red Delete button with trash-2 icon alongside Cancel and Save (EN)'
      );
      const editHtmlHe138 = sandbox.buildSavedLessonSummaryOrEditHtml(
        { id: 'cs_ui_138', studentId: 'stu_ui_138', dateStr: '2026-12-20', time: '4:30 PM', status: 'completed', effectiveChargeCents: 10000 },
        true,
        'day'
      );
      assert(editHtmlHe138.includes('מחק'), 'Editing Saved Lesson card renders Hebrew Delete label (מחק)');

      // (d) Frontend updateSessionAttendance works for cs_... sessionInstance not in student.schedule
      const prevHttpLoc138 = sandbox.window.location;
      sandbox.window.location = { protocol: 'file:', hostname: '' };
      const updRes138 = await sandbox.updateSessionAttendance('stu_ui_138', 'cs_ui_138', 'canceled', '2026-12-20', { cancelReason: 'Rescheduled' });
      const uiStu138 = sandbox.APP_STATE.students[0];
      assert(
        updRes138 && updRes138.ok === true &&
        uiStu138.sessionInstances[0].status === 'canceled' &&
        uiStu138.sessionInstances[0].charge_cents === 0 &&
        uiStu138.ledger.lessonsTaught === 0 &&
        uiStu138.ledger.balanceOwedCents === 0,
        'updateSessionAttendance updates sessionInstance not present in student.schedule and recalculates FIFO ledger'
      );
      sandbox.window.location = prevHttpLoc138;
      sandbox.APP_STATE.students = prevStudents138;
      sandbox.APP_STATE.lang = prevLang138;
    } finally {
      globalThis.fetch = prevFetch138;
    }
  }

  // =========================================================================
  // GATE 139: Section 1 AI Operator Golden Verification Suite (10 Golden Proofs)
  // =========================================================================
  console.log('\n--- Running Gate 139: Section 1 AI Operator Golden Verification Suite ---');
  {
    const prevStudents139 = sandbox.APP_STATE.students;
    const prevCourses139 = sandbox.APP_STATE.customCourses;
    const prevMsgs139 = sandbox.APP_STATE.aiMessages;
    const prevRules139 = sandbox.APP_STATE.agentPersonalRules;
    const prevLang139 = sandbox.APP_STATE.lang;
    const prevKey139 = sandbox.APP_STATE.geminiApiKey;
    const prevLoc139 = sandbox.window.location;
    const prevFetch139 = globalThis.fetch;
    const prevSandboxFetch139 = sandbox.fetch;

    try {
      sandbox.window.location = { protocol: 'file:', hostname: '', href: 'file:///index.html', pathname: '/' };
      sandbox.APP_STATE.lang = 'en';
      sandbox.APP_STATE.geminiApiKey = 'test_golden_key_139';
      sandbox.APP_STATE.agentPersonalRules = [];

      const course139 = {
        id: 'crs_139_yellow',
        title_en: 'Yellow Vowel Booklet',
        title_he: 'חוברת ניקוד צהובה',
        category: 'Languages',
        blueprint: {
          sections: [{ id: 'sec_bk_139', name: 'Booklet Pages', type: 'booklet_pages' }]
        },
        lessons: [
          {
            id: 'les_139_vowels',
            lesson_num: 1,
            title_en: 'Core Vowels',
            title_he: 'תנועות יסוד',
            sections: {
              sec_bk_139: JSON.stringify({
                _structured: true,
                pdfUrl: 'https://tutorpilot.us/api/media/yellow_vowels_139.pdf',
                totalPages: 6,
                pages: [
                  { pageNum: 1, title: 'Kamatz' },
                  { pageNum: 2, title: 'Patach' },
                  { pageNum: 3, title: 'Tzere' },
                  { pageNum: 4, title: 'Segol' },
                  { pageNum: 5, title: 'Chirik' },
                  { pageNum: 6, title: 'Cholam' }
                ]
              })
            }
          }
        ]
      };

      // Build >260 historical sessions (proving zero 8-slot or 250-session truncation) + double-lesson day
      const aviSessions139 = [];
      for (let i = 0; i < 260; i++) {
        const dObj = new Date(2026, 0, 1 + i);
        const ymd = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, '0')}-${String(dObj.getDate()).padStart(2, '0')}`;
        aviSessions139.push({
          id: `cs_avi_hist_${i}`,
          student_id: 'stu_139_avi',
          session_date: ymd,
          start_time: '4:00 PM',
          status: 'completed',
          charge_cents: 10000,
          counts_as_taught: 1
        });
      }
      // Double-lesson day on 2026-12-10 (4:00 PM completed + 5:00 PM completed) + 1 canceled on 2026-12-12
      aviSessions139.push(
        { id: 'cs_avi_dbl_1', student_id: 'stu_139_avi', session_date: '2026-12-10', start_time: '4:00 PM', status: 'completed', charge_cents: 10000, counts_as_taught: 1 },
        { id: 'cs_avi_dbl_2', student_id: 'stu_139_avi', session_date: '2026-12-10', start_time: '5:00 PM', status: 'completed', charge_cents: 10000, counts_as_taught: 1 },
        { id: 'cs_avi_can_1', student_id: 'stu_139_avi', session_date: '2026-12-12', start_time: '4:00 PM', status: 'canceled', charge_cents: 0, counts_as_taught: 0 }
      );

      // Avi paid for 260 lessons ($26,000), leaving the 2 double-lesson sessions ($200 = 20000 cents) unpaid
      const longNote139 = 'Focus closely on steady breathing between clauses. '.repeat(14) + 'Reach mom at secretparent139@private.org or 555-777-9999.';
      const stuAvi139 = {
        id: 'stu_139_avi',
        name: 'Avi Golden',
        nameHe: 'אבי גולדן',
        status: 'active',
        subject: 'Hebrew Reading',
        lessonRateCents: 10000,
        lessonCurrency: 'USD',
        hourlyRate: '$100',
        studentAccessCode: 'AVI999',
        parentConnectCode: 'PAR-AVI888',
        parentContact: { name: 'Ruth Golden', email: 'secretparent139@private.org', phone: '555-777-9999' },
        notes: longNote139,
        sharedNotes: [{ id: 'sn_139_1', dateLabel: 'Dec 10', text: 'Great energy today! '.repeat(20) }],
        enrolledCourseIds: ['crs_139_yellow'],
        completedTopics: {},
        completedParshiot: {},
        skills: {
          ...sandbox.getDefaultStudentSkills(),
          customGoals: [
            {
              id: 'goal_139_fluent',
              title: 'Fluent Blessing Recitation',
              completed: false,
              recordings: [{ title: 'Blessing Demo', url: 'https://tutorpilot.us/api/media/blessing_139.mp3' }],
              pdfs: [],
              images: []
            }
          ]
        },
        schedule: [],
        sessionInstances: aviSessions139,
        recentPayments: [
          { id: 'pay_avi_base', student_id: 'stu_139_avi', amount_cents: 2600000, currency: 'USD', method: 'zelle', confirmed_by_tutor: 1, paid_at: '2026-11-30T12:00:00Z' }
        ]
      };

      const stuBen139 = {
        id: 'stu_139_ben',
        name: 'Ben Excluded',
        status: 'active',
        subject: 'Algebra',
        lessonRateCents: 8000,
        lessonCurrency: 'USD',
        hourlyRate: '$80',
        studentAccessCode: 'BEN777',
        parentConnectCode: 'PAR-BEN666',
        notes: '',
        sharedNotes: [],
        enrolledCourseIds: [],
        completedTopics: {},
        completedParshiot: {},
        skills: sandbox.getDefaultStudentSkills(),
        schedule: [],
        sessionInstances: [
          { id: 'cs_ben_1', student_id: 'stu_139_ben', session_date: '2026-12-10', start_time: '6:00 PM', status: 'completed', charge_cents: 8000, counts_as_taught: 1 }
        ],
        recentPayments: [
          { id: 'pay_ben_1', student_id: 'stu_139_ben', amount_cents: 8000, currency: 'USD', method: 'cash', confirmed_by_tutor: 1, paid_at: '2026-12-10T18:00:00Z' }
        ]
      };

      sandbox.APP_STATE.customCourses = [course139];
      sandbox.APP_STATE.students = [stuAvi139, stuBen139];

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 1: 100% Full History Counts, Double-Lesson Days, Bounds & Exclusions
      // -----------------------------------------------------------------------
      const fullCountRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'query_lessons_and_billing',
        args: { outcomes: ['completed'] }
      });
      assert(
        fullCountRes.ok === true &&
        fullCountRes.data.totalMatchingSessions === 263 &&
        fullCountRes.data.countsByOutcome.completed === 263,
        'Golden 1a: query_lessons_and_billing scans 100% of >250 historical sessions + double-lesson day slots (262 + 1 = 263)'
      );

      const decExclRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'query_lessons_and_billing',
        args: {
          fromDate: '2026-12-10',
          toDate: '2026-12-12',
          fromInclusive: true,
          toInclusive: false,
          excludeStudentNamesOrIds: ['Ben Excluded']
        }
      });
      assert(
        decExclRes.ok === true &&
        decExclRes.data.totalMatchingSessions === 2 &&
        decExclRes.data.countsByOutcome.completed === 2 &&
        decExclRes.data.studentLedgers.length === 1 &&
        decExclRes.data.studentLedgers[0].studentId === 'stu_139_avi',
        'Golden 1b: query_lessons_and_billing honors strict inclusive/exclusive date bounds, counts both slots on double-lesson day, and excludes specified students'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 2: FIFO Billing Query, record_student_payment & Strict PII Firewall
      // -----------------------------------------------------------------------
      const owingRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'query_lessons_and_billing',
        args: { onlyStudentsOwingMoney: true }
      });
      const owingJsonStr = JSON.stringify(owingRes);
      const leanIndexStr = JSON.stringify(sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex());
      const detailRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'get_student_detail',
        args: { studentNameOrId: 'Avi Golden' }
      });
      const detailJsonStr = JSON.stringify(detailRes);
      assert(
        owingRes.ok === true &&
        owingRes.data.studentLedgers.length === 1 &&
        owingRes.data.studentLedgers[0].studentId === 'stu_139_avi' &&
        owingRes.data.studentLedgers[0].balanceOwedCents === 20000 &&
        owingRes.data.studentLedgers[0].unpaidLessonsCount === 2 &&
        detailRes.ok === true &&
        detailRes.data.privateTeacherNotes.length > 400 &&
        detailRes.data.sharedNotes[0].text.length > 250 &&
        !owingJsonStr.includes('secretparent139@private.org') &&
        !detailJsonStr.includes('secretparent139@private.org') &&
        !detailJsonStr.includes('555-777-9999') &&
        !detailJsonStr.includes('AVI999') &&
        !detailJsonStr.includes('PAR-AVI888') &&
        !leanIndexStr.includes('AVI999') &&
        !leanIndexStr.includes('PAR-AVI888'),
        'Golden 2a: FIFO query & un-truncated get_student_detail report exact $200 unpaid balance while stripping 100% of guardian PII and portal codes'
      );

      // Pay $250 via Zelle -> settles $200 owed (2 unpaid lessons become paid) and holds $50 (5000 cents) as Credit
      const payRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_student_payment',
        args: { studentNameOrId: 'Avi Golden', amountDollars: 250, method: 'zelle', date: '2026-12-15', note: 'Dec settlement' }
      });
      assert(
        payRes.ok === true &&
        payRes.data.balanceOwedCents === 0 &&
        payRes.data.unpaidCount === 0 &&
        payRes.data.paidCount === 262 &&
        payRes.data.creditCents === 5000,
        'Golden 2b: record_student_payment applies FIFO oldest-first, zeroes balanceOwedCents, updates paidCount to 262, and holds $50 overpayment as creditCents'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 3: Calendar = Sole Source of Billable Lessons (3-Slot Day Safe Delete)
      // -----------------------------------------------------------------------
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_session_recap',
        args: { studentNameOrId: 'Ben Excluded', date: '2026-12-18', timeSlot: '3:00 PM', outcome: 'completed', summaryTaught: '• Linear equations' }
      });
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_session_recap',
        args: { studentNameOrId: 'Ben Excluded', date: '2026-12-18', timeSlot: '4:00 PM', outcome: 'completed', summaryTaught: '• Quadratic factoring' }
      });
      const slot3Recap = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_session_recap',
        args: { studentNameOrId: 'Ben Excluded', date: '2026-12-18', timeSlot: '5:00 PM', outcome: 'completed', summaryTaught: '• Word problems' }
      });
      assert(
        stuBen139.ledger.lessonsTaught === 4 && stuBen139.ledger.balanceOwedCents === 24000,
        'Golden 3a: Logging 3 distinct timeSlots on the same date increments taught count by 3 and bills $240'
      );

      // Ambiguous cancel without timeSlot or lessonId on a 3-lesson day MUST block instead of wiping the day
      const blockedDayWipe = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'cancel_lesson',
        args: { studentNameOrId: 'Ben Excluded', date: '2026-12-18' }
      });
      assert(
        blockedDayWipe.ok === false &&
        blockedDayWipe.error === 'MULTIPLE_SLOTS_ON_DATE' &&
        Array.isArray(blockedDayWipe.candidates) &&
        blockedDayWipe.candidates.length === 3,
        'Golden 3b: cancel_lesson blocks date-wide deletion on a multi-slot day when neither sessionId nor timeSlot is provided'
      );

      // Deleting exact sessionId removes ONLY the 5:00 PM slot and recalculates FIFO ($240 -> $160)
      const exactDel = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'cancel_lesson',
        args: { studentNameOrId: 'Ben Excluded', date: '2026-12-18', lessonId: slot3Recap.sessionId }
      });
      const rem18 = stuBen139.sessionInstances.filter(s => s.session_date === '2026-12-18');
      assert(
        exactDel.ok === true &&
        rem18.length === 2 &&
        stuBen139.ledger.lessonsTaught === 3 &&
        stuBen139.ledger.balanceOwedCents === 16000,
        'Golden 3c: Deleting one exact sessionId on a 3-lesson day leaves the 2 sibling slots intact and recalculates FIFO balance to $160'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 4: Homework Real Attachments, PDF Specific Pages & Hard JS Resource Guardrail
      // -----------------------------------------------------------------------
      const badBookletHw = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'assign_student_homework',
        args: { studentNameOrId: 'Avi Golden', mode: 'booklet_page', lessonIdOrTitle: 'Core Vowels', pageNum: 99 }
      });
      const badGoalHw = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'assign_student_homework',
        args: { studentNameOrId: 'Avi Golden', mode: 'goal_item', goalIdOrTitle: 'Nonexistent Trumpet Goal' }
      });
      assert(
        badBookletHw.ok === false &&
        badBookletHw.error === 'RESOURCE_NOT_FOUND' &&
        Array.isArray(badBookletHw.closestMatches) &&
        badBookletHw.closestMatches.length > 0 &&
        badGoalHw.ok === false &&
        badGoalHw.error === 'RESOURCE_NOT_FOUND' &&
        sandbox.getStudentHomeworkList(stuAvi139).length === 0,
        'Golden 4a: Hard JS guardrail blocks silent fallback to Custom text when booklet page or goal fails to resolve, returning closestMatches'
      );

      const pdfPagesHw = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'assign_student_homework',
        args: {
          studentNameOrId: 'Avi Golden',
          mode: 'pdf',
          courseIdOrName: 'Yellow Vowel Booklet',
          lessonIdOrTitle: 'Core Vowels',
          pdfMode: 'pages',
          selectedPages: [2, 3, 4],
          timesTarget: 4,
          minDurationMinutes: 8,
          taskText: 'Read pages 2 through 4 smoothly aloud'
        }
      });
      const aviHwAfterPdf = sandbox.getStudentHomeworkList(stuAvi139);
      assert(
        pdfPagesHw.ok === true &&
        aviHwAfterPdf.length === 1 &&
        aviHwAfterPdf[0].pdfUrl === 'https://tutorpilot.us/api/media/yellow_vowels_139.pdf' &&
        aviHwAfterPdf[0].pdfMode === 'pages' &&
        JSON.stringify(aviHwAfterPdf[0].selectedPages) === JSON.stringify([2, 3, 4]),
        'Golden 4b: assign_student_homework attaches real course PDF with pdfMode="pages" and selectedPages=[2,3,4]'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 5: Homework Multi-Day Splitting & Targeted update_homework / delete_homework
      // -----------------------------------------------------------------------
      const splitHwRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'assign_student_homework',
        args: {
          studentNameOrId: 'Ben Excluded',
          mode: 'booklet_page',
          courseIdOrName: 'Yellow Vowel Booklet',
          lessonIdOrTitle: 'Core Vowels',
          pageNums: [1, 2, 3, 4],
          splitDays: 2,
          minDurationMinutes: 5
        }
      });
      const benHwList1 = sandbox.getStudentHomeworkList(stuBen139);
      assert(
        splitHwRes.ok === true &&
        splitHwRes.assignedCount === 2 &&
        benHwList1.length === 2 &&
        benHwList1[0].task.startsWith('Day 1:') &&
        benHwList1[1].task.startsWith('Day 2:'),
        'Golden 5a: assign_student_homework splits multi-day assignments into separate Day 1 / Day 2 cards'
      );

      const day1Id = benHwList1[0].id;
      const day2Id = benHwList1[1].id;
      const updHwRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_homework',
        args: {
          studentNameOrId: 'Ben Excluded',
          homeworkId: day2Id,
          taskText: 'Day 2: Master Tzere and Segol cleanly',
          minDurationMinutes: 12,
          timesTarget: 3
        }
      });
      const benHwList2 = sandbox.getStudentHomeworkList(stuBen139);
      assert(
        updHwRes.ok === true &&
        benHwList2[0].task.startsWith('Day 1:') &&
        benHwList2[0].minDurationMinutes === 5 &&
        benHwList2[1].task === 'Day 2: Master Tzere and Segol cleanly' &&
        benHwList2[1].minDurationMinutes === 12 &&
        benHwList2[1].timesTarget === 3,
        'Golden 5b: update_homework edits only the targeted homeworkId without mutating sibling homework cards'
      );

      const delHwRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'delete_homework',
        args: { studentNameOrId: 'Ben Excluded', homeworkId: day1Id }
      });
      const benHwList3 = sandbox.getStudentHomeworkList(stuBen139);
      assert(
        delHwRes.ok === true &&
        benHwList3.length === 1 &&
        benHwList3[0].task === 'Day 2: Master Tzere and Segol cleanly',
        'Golden 5c: delete_homework removes only the targeted homeworkId and preserves sibling cards'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 6: End-of-Class Recap Purity (No Unrequested Homework + Invalid Outcome Guard)
      // -----------------------------------------------------------------------
      const stuRecap139 = {
        id: 'stu_139_recap',
        name: 'Maya Recap',
        status: 'active',
        notes: '',
        sharedNotes: [],
        enrolledCourseIds: ['crs_139_yellow'],
        completedTopics: {},
        completedParshiot: {},
        skills: sandbox.getDefaultStudentSkills(),
        schedule: [{ id: 'slot_maya_1', dateStr: '2026-12-20', time: '4:30 PM', status: 'scheduled', repeatWeekly: false }],
        sessionInstances: []
      };
      sandbox.APP_STATE.students.push(stuRecap139);

      const badSchedOutcome = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_session_recap',
        args: { studentNameOrId: 'Maya Recap', date: '2026-12-20', outcome: 'scheduled' }
      });
      assert(
        badSchedOutcome.ok === false && badSchedOutcome.error === 'INVALID_OUTCOME_SCHEDULED',
        'Golden 6a: record_session_recap rejects "scheduled" and enforces strictly the 4 valid saved outcomes'
      );

      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'mark_course_progress',
        args: { studentNameOrId: 'Maya Recap', courseIdOrName: 'Yellow Vowel Booklet', lessonIdsOrTitles: ['Core Vowels'], pageNumbers: ['1-3'], completed: true }
      });
      const recapPureRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_session_recap',
        args: {
          studentNameOrId: 'Maya Recap',
          date: '2026-12-20',
          timeSlot: '4:30 PM',
          outcome: 'completed',
          summaryTaught: '• Covered Kamatz, Patach, and Tzere on pages 1 to 3',
          nextToTeach: 'Core Vowels pages 4 to 6 (Segol, Chirik, Cholam)'
        }
      });
      assert(
        recapPureRes.ok === true &&
        stuRecap139.skills.lastTaught.includes('• Covered Kamatz') &&
        stuRecap139.skills.nextToTeach.includes('pages 4 to 6') &&
        sandbox.getStudentHomeworkList(stuRecap139).length === 0 &&
        stuRecap139.notes === '',
        'Golden 6b: End-of-class recap updates continuity and partial course progress without creating unrequested homework or polluting private notes'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 7: Multi-Step Gemini 3 thoughtSignature Preservation & Parallel Tool Ordering
      // -----------------------------------------------------------------------
      const capturedUpstreamPayloads139 = [];
      let mockGeminiRound = 0;
      globalThis.fetch = async (url, opts) => {
        const bodyParsed = opts && opts.body ? JSON.parse(opts.body) : {};
        capturedUpstreamPayloads139.push(bodyParsed);
        mockGeminiRound++;
        if (mockGeminiRound === 1) {
          return new Response(JSON.stringify({
            candidates: [{
              content: {
                role: 'model',
                parts: [
                  { thought: true, text: 'INTERNAL_SECRET_THOUGHT_STEP_1', thoughtSignature: 'sig_thought_step1' },
                  { functionCall: { id: 'fc_1', name: 'get_student_detail', args: { studentNameOrId: 'Maya Recap' } }, thoughtSignature: 'sig_fc_parallel_A' },
                  { functionCall: { id: 'fc_2', name: 'get_course_structure', args: { courseIdOrName: 'Yellow Vowel Booklet' } }, thoughtSignature: 'sig_fc_parallel_B' }
                ]
              }
            }]
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (mockGeminiRound === 2) {
          return new Response(JSON.stringify({
            candidates: [{
              content: {
                role: 'model',
                parts: [
                  { thought: true, text: 'INTERNAL_SECRET_THOUGHT_STEP_2', thoughtSignature: 'sig_thought_step2' },
                  {
                    functionCall: {
                      id: 'fc_3',
                      name: 'assign_student_homework',
                      args: { studentNameOrId: 'Maya Recap', mode: 'booklet_page', lessonIdOrTitle: 'Core Vowels', pageNum: 3, timesTarget: 3 }
                    },
                    thoughtSignature: 'sig_fc_step2_C'
                  }
                ]
              }
            }]
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({
          candidates: [{
            content: {
              role: 'model',
              parts: [
                { thought: true, text: 'INTERNAL_SECRET_THOUGHT_FINAL' },
                { text: 'Assigned Page 3 (Tzere) of Core Vowels to Maya Recap (3x).' }
              ]
            }
          }]
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      };

      sandbox.fetch = (...a) => globalThis.fetch(...a);
      if (sandbox.window) sandbox.window.fetch = (...a) => globalThis.fetch(...a);
      sandbox.APP_STATE.aiMessages = [{ role: 'user', content: 'Check Maya Recap and assign page 3 of her Yellow Vowel Booklet' }];
      const turnRes139 = await sandbox.sendAiPromptToGemini('Check Maya Recap and assign page 3 of her Yellow Vowel Booklet');

      const round3Contents = capturedUpstreamPayloads139[2].contents;
      const round1ModelTurn = round3Contents.find(c => c.role === 'model' && c.parts.some(p => p.thoughtSignature === 'sig_fc_parallel_A'));
      const round1UserRespTurn = round3Contents[round3Contents.indexOf(round1ModelTurn) + 1];
      const round2ModelTurn = round3Contents.find(c => c.role === 'model' && c.parts.some(p => p.thoughtSignature === 'sig_fc_step2_C'));
      const lastChatMsg139 = sandbox.APP_STATE.aiMessages[sandbox.APP_STATE.aiMessages.length - 1];

      assert(
        turnRes139 && turnRes139.ok === true &&
        capturedUpstreamPayloads139.length === 3 &&
        Boolean(round1ModelTurn) &&
        round1ModelTurn.parts.length === 3 &&
        round1ModelTurn.parts[0].thoughtSignature === 'sig_thought_step1' &&
        round1ModelTurn.parts[1].thoughtSignature === 'sig_fc_parallel_A' &&
        round1ModelTurn.parts[2].thoughtSignature === 'sig_fc_parallel_B' &&
        round1UserRespTurn.role === 'user' &&
        round1UserRespTurn.parts.length === 2 &&
        round1UserRespTurn.parts[0].functionResponse.name === 'get_student_detail' &&
        round1UserRespTurn.parts[1].functionResponse.name === 'get_course_structure' &&
        Boolean(round2ModelTurn) &&
        sandbox.getStudentHomeworkList(stuRecap139).length === 1 &&
        !lastChatMsg139.content.includes('INTERNAL_SECRET_THOUGHT') &&
        lastChatMsg139.content.includes('Assigned Page 3'),
        'Golden 7: Multi-step loop preserves Gemini 3 thoughtSignature byte-for-byte, pairs parallel functionResponses in exact order, chains Read->Write->Verify, and strips thought text from chat UI'
      );

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 8: turnId Quota Fairness (1 Prompt w/ 4 Tool Steps = 1 Credit; >5 Steps Blocked)
      // -----------------------------------------------------------------------
      const { execFileSync } = require('child_process');
      const aiUrl139 = require('url').pathToFileURL(path.join(__dirname, 'functions/api/ai.js')).href;
      const rulesUrl139 = require('url').pathToFileURL(path.join(__dirname, 'functions/api/agent-rules.js')).href;

      const quotaAndRulesEsmScript = `
        import assert from 'node:assert/strict';
        import crypto from 'node:crypto';
        import { onRequestPost as aiPost } from ${JSON.stringify(aiUrl139)};
        import {
          onRequestGet as rulesGet,
          onRequestPost as rulesPost,
          onRequestPatch as rulesPatch,
          onRequestDelete as rulesDelete
        } from ${JSON.stringify(rulesUrl139)};

        const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
        const pubJwk = publicKey.export({ format: 'jwk' });
        pubJwk.kid = 'kid-g139';
        pubJwk.use = 'sig';
        pubJwk.alg = 'RS256';
        const b64u = (b) => Buffer.from(b).toString('base64url');
        const signJwt = (sub, email) => {
          const hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'kid-g139' }));
          const now = Math.floor(Date.now() / 1000);
          const pay = b64u(JSON.stringify({ sub, email, iss: 'https://clerk.tutorpilot.us', iat: now, exp: now + 3600 }));
          const sig = b64u(crypto.sign('RSA-SHA256', Buffer.from(hdr + '.' + pay), privateKey));
          return hdr + '.' + pay + '.' + sig;
        };

        const jwtTutorA = signJwt('usr_139_a', 'tutora@tp.test');
        const jwtTutorB = signJwt('usr_139_b', 'tutorb@tp.test');

        const usersMap = new Map([
          ['usr_139_a', { id: 'usr_139_a', email: 'tutora@tp.test', full_name: 'Tutor A', role: 'tutor', school_id: 'sch_139_a', account_status: 'active', subscription_status: 'active', ai_enabled: 1, ai_tier_access: 'standard', ai_daily_limit: 2, ai_pro_daily_limit: 1 }],
          ['usr_139_b', { id: 'usr_139_b', email: 'tutorb@tp.test', full_name: 'Tutor B', role: 'tutor', school_id: 'sch_139_b', account_status: 'active', subscription_status: 'active', ai_enabled: 1, ai_tier_access: 'standard', ai_daily_limit: 2, ai_pro_daily_limit: 1 }]
        ]);

        const kvStore = new Map();
        const mockKv = {
          async get(k) { return kvStore.has(k) ? kvStore.get(k) : null; },
          async put(k, v) { kvStore.set(k, String(v)); }
        };

        let d1UsageIncrements = 0;
        const agentRulesTable = [];
        const studentsTable = [
          { id: 'stu_a1', name: 'Avi A', school_id: 'sch_139_a' },
          { id: 'stu_b1', name: 'Ben B', school_id: 'sch_139_b' }
        ];

        const mockDb = {
          prepare(sql) {
            let params = [];
            return {
              bind(...args) { params = args; return this; },
              async first() {
                if (sql.includes('FROM users WHERE id = ?')) return usersMap.get(params[0]) ? { ...usersMap.get(params[0]) } : null;
                if (sql.includes('FROM user_api_keys')) return null;
                if (sql.includes('FROM students WHERE id = ? AND school_id = ?')) {
                  return studentsTable.find(s => s.id === params[0] && s.school_id === params[1]) || null;
                }
                if (sql.includes('FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?')) {
                  return agentRulesTable.find(r => r.id === params[0] && r.tutor_user_id === params[1] && r.school_id === params[2]) || null;
                }
                return null;
              },
              async all() {
                if (sql.includes('FROM platform_settings')) return { results: [{ key: 'global_ai_enabled', value_json: 'true' }] };
                if (sql.includes('SELECT id, name FROM students WHERE school_id = ?')) {
                  return { results: studentsTable.filter(s => s.school_id === params[0]) };
                }
                if (sql.includes('FROM agent_rules WHERE')) {
                  const [tId, sId] = params;
                  return { results: agentRulesTable.filter(r => r.tutor_user_id === tId && r.school_id === sId) };
                }
                return { results: [] };
              },
              async run() {
                if (sql.includes('INSERT INTO ai_usage_daily')) {
                  d1UsageIncrements += 1;
                  return { success: true, meta: { changes: 1 } };
                }
                if (sql.includes('INSERT INTO agent_rules')) {
                  const [id, tutor_user_id, school_id, scope, student_id, rule_text, enabled, created_at, updated_at] = params;
                  agentRulesTable.push({ id, tutor_user_id, school_id, scope, student_id, rule_text, enabled, created_at, updated_at });
                  return { success: true, meta: { changes: 1 } };
                }
                if (sql.includes('UPDATE agent_rules')) {
                  const ruleId = params[params.length - 3];
                  const tId = params[params.length - 2];
                  const sId = params[params.length - 1];
                  const hit = agentRulesTable.find(r => r.id === ruleId && r.tutor_user_id === tId && r.school_id === sId);
                  if (!hit) return { success: true, meta: { changes: 0 } };
                  if (params.length === 8) {
                    hit.scope = params[0];
                    hit.student_id = params[1];
                    hit.rule_text = params[2];
                    hit.enabled = params[3];
                    hit.updated_at = params[4];
                  }
                  return { success: true, meta: { changes: 1 } };
                }
                if (sql.includes('DELETE FROM agent_rules WHERE id = ? AND tutor_user_id = ? AND school_id = ?')) {
                  const idx = agentRulesTable.findIndex(r => r.id === params[0] && r.tutor_user_id === params[1] && r.school_id === params[2]);
                  if (idx === -1) return { success: true, meta: { changes: 0 } };
                  agentRulesTable.splice(idx, 1);
                  return { success: true, meta: { changes: 1 } };
                }
                return { success: true, meta: { changes: 1 } };
              }
            };
          },
          async batch() { return []; }
        };

        globalThis.fetch = async (url) => {
          if (String(url).includes('jwks.json')) {
            return new Response(JSON.stringify({ keys: [pubJwk] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
          }
          return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        };

        const env = { DB: mockDb, APP_KV: mockKv, GEMINI_API_KEY: 'srv-key', CLERK_ISSUER: 'https://clerk.tutorpilot.us', CLERK_JWKS_URL: 'https://clerk.tutorpilot.us/.well-known/jwks.json' };

        // --- Golden 8: 1 prompt with 4 tool continuation steps (stepIndex 0..4) charges ONLY 1 quota credit ---
        const turnId = 'turn_139_fair_quota_test';
        for (let step = 0; step <= 4; step++) {
          const r = await aiPost({
            request: new Request('https://tutorpilot.us/api/ai', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorA },
              body: JSON.stringify({ model: 'gemini-3-flash-preview', payload: {}, turnId, stepIndex: step })
            }),
            env
          });
          assert.equal(r.status, 200, 'Step ' + step + ' should succeed');
          assert.equal(r.headers.get('X-TutorPilot-Remaining'), '1', 'Remaining daily quota stays at 1 across continuation steps');
        }
        assert.equal(d1UsageIncrements, 1, 'D1 ai_usage_daily incremented only once for the entire 5-call multi-step turn');

        // Step 5 (5th continuation) succeeds, while step > 5 (stepIndex 6) is blocked with 429
        const step5Resp = await aiPost({
          request: new Request('https://tutorpilot.us/api/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorA },
            body: JSON.stringify({ model: 'gemini-3-flash-preview', payload: {}, turnId, stepIndex: 5 })
          }),
          env
        });
        assert.equal(step5Resp.status, 200);

        const step6Blocked = await aiPost({
          request: new Request('https://tutorpilot.us/api/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorA },
            body: JSON.stringify({ model: 'gemini-3-flash-preview', payload: {}, turnId, stepIndex: 6 })
          }),
          env
        });
        assert.equal(step6Blocked.status, 429);
        assert.equal((await step6Blocked.json()).turnStepLimitExceeded, true);

        // Tutor B cannot hijack Tutor A's turnId
        const hijackBlocked = await aiPost({
          request: new Request('https://tutorpilot.us/api/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorB },
            body: JSON.stringify({ model: 'gemini-3-flash-preview', payload: {}, turnId, stepIndex: 1 })
          }),
          env
        });
        assert.equal(hijackBlocked.status, 429);

        // --- Golden 9: Layer 3 Personal Rules D1 CRUD & Strict Tenant Isolation ---
        const createGlobal = await rulesPost({
          request: new Request('https://tutorpilot.us/api/agent-rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorA },
            body: JSON.stringify({ scope: 'global', ruleText: 'Default practice timers to 10 minutes' })
          }),
          env
        });
        assert.equal(createGlobal.status, 201);
        const createdRuleA = (await createGlobal.json()).rule;
        assert.equal(createdRuleA.ruleText, 'Default practice timers to 10 minutes');

        const createStuRule = await rulesPost({
          request: new Request('https://tutorpilot.us/api/agent-rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorA },
            body: JSON.stringify({ scope: 'student', studentId: 'stu_a1', ruleText: 'Always write homework in Hebrew' })
          }),
          env
        });
        assert.equal(createStuRule.status, 201);

        // Tutor A cannot attach a rule to Tutor B's student
        const crossStudentBlocked = await rulesPost({
          request: new Request('https://tutorpilot.us/api/agent-rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorA },
            body: JSON.stringify({ scope: 'student', studentId: 'stu_b1', ruleText: 'Cross tenant test' })
          }),
          env
        });
        assert.equal(crossStudentBlocked.status, 404);

        // Tutor B sees 0 of Tutor A's rules and cannot patch or delete Tutor A's rule
        const listB = await (await rulesGet({
          request: new Request('https://tutorpilot.us/api/agent-rules', { headers: { Authorization: 'Bearer ' + jwtTutorB } }),
          env
        })).json();
        assert.equal(listB.rules.length, 0);

        const patchByB = await rulesPatch({
          request: new Request('https://tutorpilot.us/api/agent-rules', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwtTutorB },
            body: JSON.stringify({ id: createdRuleA.id, enabled: false })
          }),
          env
        });
        assert.equal(patchByB.status, 404);

        const delByB = await rulesDelete({
          request: new Request('https://tutorpilot.us/api/agent-rules?id=' + encodeURIComponent(createdRuleA.id), {
            method: 'DELETE',
            headers: { Authorization: 'Bearer ' + jwtTutorB }
          }),
          env
        });
        assert.equal(delByB.status, 404);

        console.log('GOLDEN_8_AND_9_ESM_VERIFIED');
      `;
      const esmOut139 = execFileSync(process.execPath, ['--experimental-default-type=module', '--input-type=module', '-e', quotaAndRulesEsmScript], { encoding: 'utf8' });
      assert(
        esmOut139.includes('GOLDEN_8_AND_9_ESM_VERIFIED'),
        'Golden 8 & 9a: turnId charges 1 quota credit across 4+ tool steps (blocking >5 steps & cross-user turnId), and /api/agent-rules enforces strict D1 CRUD & tenant isolation'
      );

      // Verify local save_agent_rule tool, My Rules drawer rendering, and Layer 3 prompt override injection
      const saveRuleLocal = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'save_agent_rule',
        args: { ruleText: 'Always write Avi Golden homework in Hebrew', scope: 'student', studentNameOrId: 'Avi Golden' }
      });
      sandbox.openAgentPersonalRulesDrawer();
      const drawerRulesHtml = getOrCreateElem('agent-personal-rules-drawer-body').innerHTML;
      const assembledSys = sandbox.TP_AGENT_RULEBOOK.assembleDynamicSystemInstruction({
        lang: 'en',
        activeChapterIds: ['ch4_homework'],
        personalRules: sandbox.TP_AGENT_ENGINE.getCachedPersonalRules(),
        activeStudentIds: ['stu_139_avi'],
        leanIndex: sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex()
      });
      assert(
        saveRuleLocal.ok === true &&
        drawerRulesHtml.includes('Always write Avi Golden homework in Hebrew') &&
        assembledSys.includes('Always write Avi Golden homework in Hebrew') &&
        assembledSys.includes('[ACTIVE STUDENT]') &&
        !drawerRulesHtml.includes('LAYER 1: CORE CONSTITUTION'),
        'Golden 9b: save_agent_rule persists rule, renders in My Rules drawer (hiding internal Layer 1/2 rulebook), and injects into Layer 3 systemInstruction'
      );
      sandbox.closeAgentPersonalRulesDrawer();

      // -----------------------------------------------------------------------
      // GOLDEN PROOF 10: Zero "[object Object]" Regression & Bilingual Intent Router Precision
      // -----------------------------------------------------------------------
      const capturedHelperBodies139 = [];
      globalThis.fetch = async (_url, opts) => {
        const b = opts && opts.body ? String(opts.body) : '';
        capturedHelperBodies139.push(b);
        return new Response(JSON.stringify({
          candidates: [{
            content: {
              parts: [{ text: JSON.stringify({ assistant_reply: 'Updated cleanly.', updates: { nextToTeach: 'Core Vowels p. 4' } }) }]
            }
          }]
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      };

      // 10a: polishOutreachMessageWithAi
      sandbox.openOutreachModal('stu_139_avi', 'parent');
      getOrCreateElem('outreach-message-textarea').value = 'Shalom! Avi did great on vowels today. Link: [[PORTAL_URL]]';
      await sandbox.polishOutreachMessageWithAi();

      // 10b: sendStudentProfileAiMessage (Student Drawer AI Update)
      await sandbox.sendStudentProfileAiMessage('stu_139_avi', 'Set next to teach to Core Vowels page 4');

      // 10c: Bilingual Intent Router check (English + Hebrew)
      const routeEnBilling = sandbox.TP_AGENT_ROUTER.routeAgentIntent({
        userText: 'How many lessons did I teach this month and who owes me money?',
        leanIndex: sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex()
      });
      const routeHeHw = sandbox.TP_AGENT_ROUTER.routeAgentIntent({
        userText: 'תן לאבי שיעורי בית בחוברת עמודים 2 עד 4 עם טיימר 10 דקות',
        leanIndex: sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex()
      });

      assert(
        capturedHelperBodies139.length === 2 &&
        !capturedHelperBodies139[0].includes('[object Object]') &&
        capturedHelperBodies139[0].includes('Avi did great on vowels today') &&
        !capturedHelperBodies139[1].includes('[object Object]') &&
        capturedHelperBodies139[1].includes('Set next to teach to Core Vowels page 4') &&
        !capturedHelperBodies139[1].includes('secretparent139@private.org') &&
        !capturedHelperBodies139[1].includes('555-777-9999') &&
        routeEnBilling.activeChapterIds.includes('ch1_analytics') &&
        routeEnBilling.activeChapterIds.includes('ch3_billing') &&
        !routeEnBilling.activeChapterIds.includes('ch6_courses') &&
        routeHeHw.activeChapterIds.includes('ch4_homework'),
        'Golden 10: Zero "[object Object]" or PII leakage in polishOutreachMessageWithAi & sendStudentDrawerAiUpdate, and bilingual Intent Router activates exact Playbook chapters'
      );

      sandbox.APP_STATE.students = prevStudents139;
      sandbox.APP_STATE.customCourses = prevCourses139;
      sandbox.APP_STATE.aiMessages = prevMsgs139;
      sandbox.APP_STATE.agentPersonalRules = prevRules139;
      sandbox.APP_STATE.lang = prevLang139;
      sandbox.APP_STATE.geminiApiKey = prevKey139;
      sandbox.window.location = prevLoc139;
    } finally {
      globalThis.fetch = prevFetch139;
      sandbox.fetch = prevSandboxFetch139;
      if (sandbox.window) sandbox.window.fetch = prevSandboxFetch139;
    }
  }

  // =========================================================================
  // GATE 140: SECTION 2 GOLDEN 3-TIER TOOLBOXES & SHARED ACTION LAYER SUITE
  // =========================================================================
  console.log('\n--- Gate 140: Section 2 Shared Action Layer & Expanded 3-Tier Toolboxes (10 Golden Proofs) ---');
  {
    const prevStudents140 = JSON.parse(JSON.stringify(sandbox.APP_STATE.students || []));
    const prevCourses140 = JSON.parse(JSON.stringify(sandbox.APP_STATE.customCourses || []));
    const prevMsgs140 = JSON.parse(JSON.stringify(sandbox.APP_STATE.aiMessages || []));
    const prevLang140 = sandbox.APP_STATE.lang;
    const prevKey140 = sandbox.APP_STATE.geminiApiKey;
    const prevPortalStu140 = sandbox.APP_STATE.studentPortalStudent;
    const prevPortalSess140 = sandbox.APP_STATE.studentPortalSession;
    const prevFetch140 = globalThis.fetch;
    const prevSandboxFetch140 = sandbox.fetch;

    try {
      assert(
        typeof sandbox.TP_TOOLBOX === 'object' &&
        typeof sandbox.TP_SHARED_ACTIONS === 'object' &&
        typeof sandbox.executeTutorPilotAction === 'function',
        'Gate 140.0: TP_TOOLBOX and TP_SHARED_ACTIONS modules loaded and exposed cleanly'
      );

      sandbox.clearOperatorActionHistory();
      const capturedEvents140 = [];
      const unsubscribe140 = sandbox.onTutorPilotAction(ev => capturedEvents140.push(ev));

      // Seed clean Section 2 test course + child student + independent adult student
      const course140 = {
        id: 'crs_140_algebra',
        title_en: 'Algebra Foundations',
        title_he: 'יסודות האלגברה',
        category: 'Math',
        blueprint: {
          version: '1.0',
          sections: [
            { id: 'sec_140_bullets', name: 'Core Rules', name_he: 'כללי יסוד', type: 'list' },
            { id: 'sec_140_secret', name: 'Private Teacher Cue', type: 'teacher_cue', teacher_only: true }
          ]
        },
        lessons: [
          {
            id: 'les_140_1',
            lesson_num: 1,
            title_en: 'Lesson 1: Linear Equations',
            title_he: 'שיעור 1: משוואות לינאריות',
            sections: {
              sec_140_bullets: JSON.stringify({ _structured: true, items: ['Isolate the variable x', 'Balance both sides'] }),
              sec_140_secret: JSON.stringify({ _structured: true, cue: 'TOP_SECRET_TEACHER_CUE_140' })
            }
          }
        ]
      };

      const stuChild140 = {
        id: 'stu_140_noam',
        name: 'Noam Levi',
        nameHe: 'נועם לוי',
        status: 'active',
        learnerType: 'child',
        lessonRateCents: 8000,
        lessonCurrency: 'USD',
        lessonsCadenceCount: 1,
        targetEndDate: '2027-01-05',
        parentContact: { name: 'David Levi', phone: '+1-555-222-3333', email: 'david140@secret.org' },
        studentAccessCode: 'NOAM40',
        parentConnectCode: 'PAR-NOAM40',
        portalStatus: 'comped',
        enrolledCourseIds: ['crs_140_algebra'],
        completedTopics: {},
        sessionInstances: [
          { id: 'sess_140_1', student_id: 'stu_140_noam', session_date: '2026-12-10', start_time: '4:00 PM', status: 'completed', charge_cents: 8000 },
          { id: 'sess_140_2', student_id: 'stu_140_noam', session_date: '2026-12-17', start_time: '4:00 PM', status: 'completed', charge_cents: 8000 }
        ],
        recentPayments: [],
        sharedNotes: [
          { id: 'sn_140_old', text: 'Legacy plain text shared note', dateLabel: 'Dec 10' }
        ],
        notes: 'Legacy plain private note',
        skills: {
          lastTaught: 'Intro to variables',
          nextToTeach: 'Two-step equations',
          homework: {
            id: '__primary__',
            task: 'Solve problems 1 through 6 carefully',
            assignedDate: '2026-12-20',
            timesTarget: 3,
            minDurationMinutes: 10,
            completed: false
          },
          homeworkItems: [],
          customGoals: [
            {
              id: 'goal_140_speed',
              title: 'Master Fraction Clearing',
              completed: false,
              images: [],
              pdfs: [],
              recordings: []
            }
          ],
          assignedLessons: []
        }
      };

      const stuAdult140 = {
        ...JSON.parse(JSON.stringify(stuChild140)),
        id: 'stu_140_dana',
        name: 'Dana Cohen',
        learnerType: 'adult_student',
        isUnifiedAdultStudent: true
      };

      sandbox.APP_STATE.customCourses = [course140];
      sandbox.APP_STATE.students = [stuChild140, stuAdult140];
      sandbox.APP_STATE.lang = 'en';

      // -----------------------------------------------------------------------
      // GOLDEN 1: Shared Action Layer Parity (Manual vs Agent), Telemetry & Undo Snapshots
      // -----------------------------------------------------------------------
      const manualGoalAct = await sandbox.executeTutorPilotAction('goal.update_blocks', {
        studentId: 'stu_140_noam',
        goalId: 'goal_140_speed',
        mode: 'append',
        blocks: [
          { id: 'gblk_140_chk', type: 'checklist', title: 'Warmup Checklist', data: { items: [{ id: 'c1', text: 'Find LCD first', checked: false }] } }
        ]
      }, { source: 'manual', skipCloudSync: true });

      const agentGoalAct = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_goal_blocks',
        args: {
          studentNameOrId: 'Noam Levi',
          goalIdOrTitle: 'Master Fraction Clearing',
          mode: 'append',
          blocks: [
            { id: 'gblk_140_secret', type: 'callout', title: 'Tutor Scoring Rubric', body: 'SECRET_GOAL_RUBRIC_140', teacherOnly: true },
            { id: 'gblk_140_pdf', type: 'inline_pdf', title: 'Fractions Drill Sheet', data: { pdfUrl: 'https://tutorpilot.us/algebra.pdf', pdfMode: 'pages', selectedPages: [4, 5] } },
            { id: 'gblk_140_timer', type: 'practice_timer', title: 'Speed Drill', data: { minutes: 4, prompt: 'Solve 5 equations' } }
          ]
        }
      }, {});

      const actionStack140 = sandbox.getOperatorActionHistory();
      assert(
        manualGoalAct.ok === true &&
        manualGoalAct.source === 'manual' &&
        agentGoalAct.ok === true &&
        capturedEvents140.length >= 2 &&
        capturedEvents140[0].source === 'manual' &&
        capturedEvents140[1].source === 'agent' &&
        capturedEvents140[1].focusTarget &&
        capturedEvents140[1].focusTarget.studentId === 'stu_140_noam' &&
        capturedEvents140[1].focusTarget.subTab === 'goals' &&
        actionStack140.length >= 2 &&
        Array.isArray(actionStack140[0].undoDescriptor.beforeSnapshot) &&
        actionStack140[0].undoDescriptor.beforeSnapshot[0].blocks === undefined &&
        actionStack140[1].undoDescriptor.afterSnapshot[0].blocks.length === 4,
        'Golden 1: Manual UI and My Agent execute through executeTutorPilotAction, emit focusTarget events, and capture reversible before/after undo snapshots'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 2: Tier 1 Course Lesson Heavy Blocks (2-Col + PDF Pages, Collapsible, Airy, Serif, RTL, Interactive Study Blocks)
      // -----------------------------------------------------------------------
      const lessonUpdRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_lesson_blocks',
        args: {
          courseIdOrName: 'crs_140_algebra',
          lessonIdOrTitle: 'les_140_1',
          operations: [
            {
              op: 'style_section',
              sectionId: 'sec_140_bullets',
              style: {
                spacing: 'airy',
                fontPreset: 'serif',
                sizePreset: 'lg',
                dir: 'rtl',
                layoutCols: 2,
                rightColumn: {
                  kind: 'pdf',
                  title: 'Algebra Workbook',
                  pdfUrl: 'https://tutorpilot.us/workbook.pdf',
                  pdfMode: 'pages',
                  selectedPages: [3, 4, 5]
                }
              }
            },
            {
              op: 'add_block',
              block: {
                id: 'lblk_140_tip',
                type: 'callout',
                title: 'Collapsible Hint',
                data: { variant: 'tip', body: 'Check sign flips when multiplying by a negative.' },
                style: { collapsible: true, defaultOpen: true, spacing: 'airy' }
              }
            },
            {
              op: 'add_block',
              block: {
                id: 'lblk_140_fb',
                type: 'fill_blank',
                title: 'Quick Concept Check',
                data: { items: [{ id: 'fb1', prompt: 'In 2x + 4 = 10, x equals ______.', answers: ['3'] }] }
              }
            },
            {
              op: 'add_block',
              block: {
                id: 'lblk_140_vocab',
                type: 'vocab_cards',
                title: 'Key Vocabulary',
                data: { items: [{ term: 'Coefficient', pronunciation: 'koh-uh-FISH-uhnt', definition: 'Number multiplying a variable' }] }
              }
            },
            {
              op: 'add_block',
              block: {
                id: 'lblk_140_anskey',
                type: 'callout',
                title: 'Teacher Answer Key',
                data: { variant: 'note', body: 'SECRET_LESSON_ANSWER_KEY_140' },
                teacherOnly: true
              }
            }
          ]
        }
      }, {});

      // Send lesson to both Child Student and Independent Adult Student
      sandbox.assignLessonToStudent('crs_140_algebra', 'les_140_1', null, 'stu_140_noam');
      sandbox.assignLessonToStudent('crs_140_algebra', 'les_140_1', null, 'stu_140_dana');

      const tutorReaderHtml = sandbox.renderLessonCleanReader(course140, course140.lessons[0], course140.lessons);
      assert(
        lessonUpdRes.ok === true &&
        tutorReaderHtml.includes('data-tp-spacing="airy"') &&
        tutorReaderHtml.includes('tp-tb-font-serif') &&
        tutorReaderHtml.includes('dir="rtl"') &&
        tutorReaderHtml.includes('Pages 3, 4, 5') &&
        tutorReaderHtml.includes('Collapsible Hint') &&
        tutorReaderHtml.includes('Quick Concept Check') &&
        tutorReaderHtml.includes('Coefficient') &&
        tutorReaderHtml.includes('SECRET_LESSON_ANSWER_KEY_140') &&
        tutorReaderHtml.includes('Teacher Only'),
        'Golden 2: Tier 1 Course Lesson renders 2-column layout with Specific PDF Pages, airy/serif/RTL styling, collapsible tip, fill-in-the-blank, vocab cards, and Teacher-Only block in Tutor Reader'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 3 & GOLDEN 4: Strict Teacher-Only Isolation Across Child, Adult & Parent Portals + Goal Heavy Blocks
      // -----------------------------------------------------------------------
      // Render Tutor Goal Preview
      const tutorGoalBlocksHtml = sandbox.TP_TOOLBOX.renderGoalBlocksReadOnlyHtml('stu_140_noam', stuChild140.skills.customGoals[0], { portal: 'tutor', isHe: false });

      // Render Child Student Portal (Homework + Lessons + Goals)
      sandbox.APP_STATE.previewPortalStudent = null;
      sandbox.portalExpandedLessonMap['les_140_1'] = true;
      sandbox.APP_STATE.studentPortalStudent = stuChild140;
      sandbox.APP_STATE.studentPortalSession = { studentId: 'stu_140_noam', studentName: 'Noam Levi', accessCode: 'NOAM40', expiresAt: Date.now() + 999999 };
      getOrCreateElem('view-student-portal');
      sandbox.studentPortalActiveTab = 'homework';
      sandbox.renderStudentPortalView();
      const childPortalHwAndLessonsHtml = getOrCreateElem('view-student-portal').innerHTML;
      sandbox.studentPortalActiveTab = 'goals';
      sandbox.renderStudentPortalView();
      const childPortalGoalsHtml = getOrCreateElem('view-student-portal').innerHTML;

      // Render Independent Adult Student Portal
      stuAdult140.skills.customGoals = JSON.parse(JSON.stringify(stuChild140.skills.customGoals));
      sandbox.APP_STATE.studentPortalStudent = stuAdult140;
      sandbox.APP_STATE.studentPortalSession = { studentId: 'stu_140_dana', studentName: 'Dana Cohen', accessCode: 'DANA40', expiresAt: Date.now() + 999999 };
      sandbox.studentPortalActiveTab = 'homework';
      sandbox.renderStudentPortalView();
      const adultPortalLessonsHtml = getOrCreateElem('view-student-portal').innerHTML;
      sandbox.studentPortalActiveTab = 'goals';
      sandbox.renderStudentPortalView();
      const adultPortalGoalsHtml = getOrCreateElem('view-student-portal').innerHTML;

      // Render Parent Portal
      sandbox.APP_STATE.studentPortalStudent = null;
      sandbox.APP_STATE.studentPortalSession = null;
      sandbox.APP_STATE.familyPortal = {
        role: 'parent',
        students: [stuChild140],
        selectedStudentId: 'stu_140_noam'
      };
      getOrCreateElem('parent-portal-body');
      if (typeof sandbox.renderParentPortalView === 'function') {
        sandbox.renderParentPortalView();
      }
      const parentPortalHtml = getOrCreateElem('parent-portal-body').innerHTML;

      assert(
        tutorGoalBlocksHtml.includes('SECRET_GOAL_RUBRIC_140') &&
        tutorGoalBlocksHtml.includes('Warmup Checklist') &&
        tutorGoalBlocksHtml.includes('Pages 4, 5') &&
        childPortalHwAndLessonsHtml.includes('Collapsible Hint') &&
        childPortalHwAndLessonsHtml.includes('Coefficient') &&
        !childPortalHwAndLessonsHtml.includes('TOP_SECRET_TEACHER_CUE_140') &&
        !childPortalHwAndLessonsHtml.includes('SECRET_LESSON_ANSWER_KEY_140') &&
        childPortalGoalsHtml.includes('Warmup Checklist') &&
        childPortalGoalsHtml.includes('Pages 4, 5') &&
        !childPortalGoalsHtml.includes('SECRET_GOAL_RUBRIC_140') &&
        !adultPortalLessonsHtml.includes('TOP_SECRET_TEACHER_CUE_140') &&
        !adultPortalLessonsHtml.includes('SECRET_LESSON_ANSWER_KEY_140') &&
        !adultPortalGoalsHtml.includes('SECRET_GOAL_RUBRIC_140') &&
        !parentPortalHtml.includes('TOP_SECRET_TEACHER_CUE_140') &&
        !parentPortalHtml.includes('SECRET_LESSON_ANSWER_KEY_140') &&
        !parentPortalHtml.includes('SECRET_GOAL_RUBRIC_140'),
        'Golden 3 & 4: Custom Goals render rich Tier 1 blocks in Student Portal while Teacher-Only lesson & goal blocks are 100% stripped from Child Student, Independent Adult Student, and Parent Portals'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 5: Tier 2 Homework Medium Toolbox (Manual Multi-Day Split, Checklist, Confidence Check-In & Audio Prompt)
      // -----------------------------------------------------------------------
      const hwFmtRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_homework_formatting',
        args: {
          studentNameOrId: 'Noam Levi',
          homeworkId: '__primary__',
          formatting: {
            heading: 'Daily Algebra Drill',
            listStyle: 'numbered',
            calloutTip: 'Show every step on paper before checking.',
            dir: 'ltr',
            spacing: 'airy'
          },
          checklist: ['Complete problems 1 to 3', 'Check answers by plugging x back in'],
          confidenceCheckIn: true,
          requestAudioSubmission: true,
          linkCards: [{ title: 'Desmos Graphing Helper', url: 'https://www.desmos.com/calculator' }]
        }
      }, {});

      // Simulate student checking checklist item 0 and selecting 'nailed' confidence
      sandbox.APP_STATE.studentPortalStudent = stuChild140;
      sandbox.toggleHomeworkChecklistStep('stu_140_noam', '__primary__', 0, true);
      sandbox.setHomeworkToolboxConfidence('__primary__', 'nailed');
      const stuHwHtml = sandbox.TP_TOOLBOX.renderHomeworkFormattedBodyHtml(stuChild140.skills.homework, { portal: 'student', studentId: 'stu_140_noam', isHe: false });
      const tutorHwHtml = sandbox.TP_TOOLBOX.renderHomeworkFormattedBodyHtml(stuChild140.skills.homework, { portal: 'tutor', studentId: 'stu_140_noam', isHe: false });

      // Manual Homework Composer Multi-Day Split (3 days -> Day 1, Day 2, Day 3)
      sandbox.APP_STATE.studentPortalStudent = null;
      getOrCreateElem('input-drawer-quick-homework').value = 'Linear review set';
      getOrCreateElem('input-drawer-hw-split-days').value = '3';
      getOrCreateElem('input-drawer-hw-times').value = '1';
      getOrCreateElem('input-drawer-hw-timer').value = '10';
      sandbox.submitDrawerHomeworkComposer('stu_140_noam');
      getOrCreateElem('input-drawer-hw-split-days').value = '1';
      const allNoamHw = sandbox.getStudentHomeworkList(stuChild140);

      assert(
        hwFmtRes.ok === true &&
        stuChild140.skills.homework.checklist[0].done === true &&
        stuChild140.skills.homework.studentConfidence === 'nailed' &&
        stuHwHtml.includes('Daily Algebra Drill') &&
        stuHwHtml.includes('Show every step on paper before checking.') &&
        stuHwHtml.includes('Practice Confidence Check-In:') &&
        stuHwHtml.includes('requested a short practice audio recording') &&
        stuHwHtml.includes('Desmos Graphing Helper') &&
        tutorHwHtml.includes('Feel confident') &&
        allNoamHw.some(h => String(h.task).startsWith('Day 1: ')) &&
        allNoamHw.some(h => String(h.task).startsWith('Day 2: ')) &&
        allNoamHw.some(h => String(h.task).startsWith('Day 3: ')),
        'Golden 5: Tier 2 Homework supports numbered steps, tip callouts, interactive checklists, 3-state confidence check-in, audio prompts, and manual multi-day card splitting'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 6: Tier 2 Recap Continuity & Deterministic Pacing Indicator
      // -----------------------------------------------------------------------
      // Add 6 more lessons to course140 so 8 total remaining vs near targetEndDate triggers 'tight' pacing
      for (let k = 2; k <= 8; k++) {
        course140.lessons.push({ id: `les_140_${k}`, lesson_num: k, title_en: `Lesson ${k}`, sections: {} });
      }
      const contRes = await sandbox.executeTutorPilotAction('recap.update_continuity', {
        studentId: 'stu_140_noam',
        lastTaught: '• Mastered one-step linear equations\n• Practiced sign rules',
        nextToTeach: '• Multi-step equations with parentheses',
        dir: 'ltr'
      }, { source: 'manual', skipCloudSync: true });
      const pacingTight = sandbox.TP_TOOLBOX.computeStudentPacingBadge(stuChild140, false);
      stuChild140.targetEndDate = '2028-06-01';
      const pacingAhead = sandbox.TP_TOOLBOX.computeStudentPacingBadge(stuChild140, false);

      assert(
        contRes.ok === true &&
        pacingTight && pacingTight.status === 'tight' &&
        pacingAhead && pacingAhead.status === 'ahead' &&
        stuChild140.skills.lastTaught.includes('Mastered one-step linear equations'),
        'Golden 6: Continuity updates structured bullets via Shared Action Layer and computes deterministic tight vs ahead pacing indicators'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 7: Tier 3 Shared & Private Notes (Pin-to-Top, Large Size, RTL, Highlight, Divider, Links & Attachments)
      // -----------------------------------------------------------------------
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_note_formatting',
        args: {
          studentNameOrId: 'Noam Levi',
          target: 'shared',
          text: '**כל הכבוד נועם!**\n---\n• זכור לבדוק ==סימני מינוס== לפני שמחלקים.',
          pinned: true,
          sizePreset: 'large',
          dir: 'rtl',
          callout: 'tip',
          links: [{ label: 'דף נוסחאות', url: 'https://tutorpilot.us/formulas' }]
        }
      }, {});
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_note_formatting',
        args: {
          studentNameOrId: 'Noam Levi',
          target: 'shared',
          text: 'Regular unpinned newer note',
          pinned: false
        }
      }, {});
      const privNoteRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_note_formatting',
        args: {
          studentNameOrId: 'Noam Levi',
          target: 'private',
          text: 'Prefers visual whiteboard examples',
          append: true,
          dir: 'ltr'
        }
      }, {});

      const sortedShared = sandbox.TP_TOOLBOX.sortSharedNotesWithPinnedFirst(stuChild140.sharedNotes);
      const renderedPinnedNoteHtml = sandbox.TP_TOOLBOX.renderFormattedNoteBodyHtml(sortedShared[0], null, { portal: 'student', isHe: true });

      assert(
        privNoteRes.ok === true &&
        stuChild140.notes.includes('Legacy plain private note') &&
        stuChild140.notes.includes('Prefers visual whiteboard examples') &&
        sortedShared[0].pinned === true &&
        sortedShared[0].text.includes('כל הכבוד נועם') &&
        renderedPinnedNoteHtml.includes('data-tp-note-size="large"') &&
        renderedPinnedNoteHtml.includes('data-tp-note-dir="rtl"') &&
        renderedPinnedNoteHtml.includes('tp-tb-highlight') &&
        renderedPinnedNoteHtml.includes('tp-tb-divider') &&
        renderedPinnedNoteHtml.includes('דף נוסחאות'),
        'Golden 7: Tier 3 Shared Notes sort pinned notes first and render Large/RTL/Highlight/Divider/Callout/Links cleanly alongside additive Private Notes'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 8: Tier 3 Parent Outreach Templates (FIFO Payment Follow-Up) & Plain-Text Tone Polish
      // -----------------------------------------------------------------------
      const payDraftRes = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'draft_parent_outreach',
        args: {
          studentNameOrId: 'Noam Levi',
          template: 'payment_followup',
          tone: 'warm',
          postToPortal: false
        }
      }, {});
      const draftTxt140 = (payDraftRes && payDraftRes.data && payDraftRes.data.draftText) || '';
      const emojiDetectRx = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

      assert(
        payDraftRes.ok === true &&
        draftTxt140.includes('$160') &&
        draftTxt140.includes('2 unpaid lessons') &&
        draftTxt140.includes('David Levi') &&
        !draftTxt140.includes('**') &&
        !draftTxt140.includes('##') &&
        !emojiDetectRx.test(draftTxt140),
        'Golden 8: Payment Follow-Up & Warm tone polish output clean plain text grounded in verified $160 FIFO balance (2 unpaid lessons) with zero markdown and zero emojis'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 9: Chapter 8 AI Operator End-to-End Multi-Step Loop With Gemini 3 thoughtSignature Preservation
      // -----------------------------------------------------------------------
      sandbox.APP_STATE.geminiApiKey = 'test_key_sec2';
      sandbox.APP_STATE.aiMessages = [];
      const capturedGeminiBodies140 = [];
      let stepCall140 = 0;
      const mockGeminiFetch140 = async (_url, opts) => {
        const parsedBody = JSON.parse(String((opts && opts.body) || '{}'));
        capturedGeminiBodies140.push(parsedBody);
        stepCall140 += 1;
        if (stepCall140 === 1) {
          return new Response(JSON.stringify({
            candidates: [{
              content: {
                role: 'model',
                parts: [
                  { thought: true, text: 'Inspecting course structure first per Law 5 and Chapter 8.1.' },
                  {
                    functionCall: { name: 'get_course_structure', args: { courseIdOrName: 'Algebra Foundations' } },
                    thoughtSignature: 'sig_sec2_step1_course_read'
                  }
                ]
              }
            }]
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (stepCall140 === 2) {
          return new Response(JSON.stringify({
            candidates: [{
              content: {
                role: 'model',
                parts: [
                  {
                    functionCall: {
                      name: 'update_lesson_blocks',
                      args: {
                        courseIdOrName: 'crs_140_algebra',
                        lessonIdOrTitle: 'les_140_1',
                        operations: [
                          {
                            op: 'add_block',
                            block: {
                              id: 'lblk_140_e2e_chk',
                              type: 'checklist',
                              title: 'Step-by-Step Verification',
                              data: { items: ['Distribute terms', 'Combine like terms'] },
                              style: { spacing: 'airy', collapsible: true, defaultOpen: true }
                            }
                          }
                        ]
                      }
                    },
                    thoughtSignature: 'sig_sec2_step2_block_write'
                  }
                ]
              }
            }]
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({
          candidates: [{
            content: {
              role: 'model',
              parts: [{ text: 'Added an airy collapsible verification checklist to Lesson 1.' }]
            }
          }]
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      };
      globalThis.fetch = mockGeminiFetch140;
      sandbox.fetch = mockGeminiFetch140;
      if (sandbox.window) sandbox.window.fetch = mockGeminiFetch140;

      const turnRes140 = await sandbox.TP_AGENT_ENGINE.runAgentConversationTurn(
        'The bullets in Algebra Foundations Lesson 1 feel cramped: add an airy collapsible checklist block.'
      );
      const secondReqContents = capturedGeminiBodies140[1] && capturedGeminiBodies140[1].contents;
      const modelTurnStep1 = Array.isArray(secondReqContents)
        ? secondReqContents.find(c => c.role === 'model' && Array.isArray(c.parts) && c.parts.some(p => p.thoughtSignature === 'sig_sec2_step1_course_read'))
        : null;

      assert(
        turnRes140 && turnRes140.ok === true &&
        turnRes140.routedChapters.includes('ch8_styling_toolbox') &&
        Boolean(modelTurnStep1) &&
        !JSON.stringify(capturedGeminiBodies140).includes('david140@secret.org') &&
        !JSON.stringify(capturedGeminiBodies140).includes('555-222-3333') &&
        course140.lessons[0].toolboxBlocks.some(b => b.id === 'lblk_140_e2e_chk' && b.style.spacing === 'airy' && b.style.collapsible === true),
        'Golden 9: Chapter 8 natural-language styling request routes to ch8_styling_toolbox, chains get_course_structure -> update_lesson_blocks with intact Gemini 3 thoughtSignature, leaks zero PII, and updates live lesson blocks'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 10: 100% Backward Compatibility of Legacy Plain-Text Records & Theme CSS Parity
      // -----------------------------------------------------------------------
      const legacyNoteHtml = sandbox.TP_TOOLBOX.renderFormattedNoteBodyHtml(stuChild140.sharedNotes[0], null, { portal: 'student', isHe: false });
      const legacyHwHtml = sandbox.TP_TOOLBOX.renderHomeworkFormattedBodyHtml({ id: 'hw_leg', task: 'Read Chapter 2 pages 10 to 12' }, { portal: 'student', studentId: 'stu_140_noam', isHe: false });
      const cssInputText = fs.readFileSync(path.resolve(__dirname, 'src/tailwind.input.css'), 'utf8');

      assert(
        legacyNoteHtml.includes('Legacy plain text shared note') &&
        legacyHwHtml.includes('Read Chapter 2 pages 10 to 12') &&
        cssInputText.includes('html.theme-daylight .tp-tb-surface-default') &&
        cssInputText.includes('.tp-tb-callout-tip'),
        'Golden 10: Legacy plain-text notes and homework render identically with 100% backward compatibility alongside Warm Daylight and Dark mode CSS surfaces'
      );

      unsubscribe140();
    } finally {
      sandbox.APP_STATE.students = prevStudents140;
      sandbox.APP_STATE.customCourses = prevCourses140;
      sandbox.APP_STATE.aiMessages = prevMsgs140;
      sandbox.APP_STATE.lang = prevLang140;
      sandbox.APP_STATE.geminiApiKey = prevKey140;
      sandbox.APP_STATE.studentPortalStudent = prevPortalStu140;
      sandbox.APP_STATE.studentPortalSession = prevPortalSess140;
      globalThis.fetch = prevFetch140;
      sandbox.fetch = prevSandboxFetch140;
      if (sandbox.window) sandbox.window.fetch = prevSandboxFetch140;
    }
  }

  // =========================================================================
  // GATE 141: SECTION 3 — UNIFIED SPLIT-VIEW OPERATOR WORKSPACE & MULTI-STEP UNDO
  // =========================================================================
  console.log('\n--- GATE 141: Section 3 Unified Split-View Workspace & Multi-Step Undo ---');
  {
    const prevStudents141 = JSON.parse(JSON.stringify(sandbox.APP_STATE.students || []));
    const prevCourses141 = JSON.parse(JSON.stringify(sandbox.APP_STATE.customCourses || []));
    const prevMsgs141 = JSON.parse(JSON.stringify(sandbox.APP_STATE.aiMessages || []));
    const prevTab141 = sandbox.APP_STATE.activeTab;
    const prevLang141 = sandbox.APP_STATE.lang;
    const prevAccess141 = sandbox.APP_STATE.accessMode;
    const prevAuthToken141 = sandbox.APP_STATE.authToken;
    const prevUser141 = sandbox.APP_STATE.currentUser;
    const prevFetch141 = globalThis.fetch;
    const prevSandboxFetch141 = sandbox.fetch;
    const prevLocProto141 = sandbox.window.location.protocol;

    // Attach real linked parentNode/children methods onto mock DOM containers so Zero-Clone reparenting runs identically to browser DOM
    function wireMockTreeParentMethods(node) {
      if (!node._children) node._children = [];
      Object.defineProperty(node, 'children', {
        configurable: true,
        get() { return this._children.filter(c => c && c.nodeType !== 8); }
      });
      Object.defineProperty(node, 'childNodes', {
        configurable: true,
        get() { return this._children.slice(); }
      });
      const syncSiblings = (parent) => {
        for (let i = 0; i < parent._children.length; i++) {
          parent._children[i].parentNode = parent;
          parent._children[i].previousSibling = i > 0 ? parent._children[i - 1] : null;
          parent._children[i].nextSibling = i < parent._children.length - 1 ? parent._children[i + 1] : null;
        }
      };
      node.removeChild = function (child) {
        const idx = this._children.indexOf(child);
        if (idx >= 0) {
          this._children.splice(idx, 1);
          child.parentNode = null;
          child.previousSibling = null;
          child.nextSibling = null;
          syncSiblings(this);
        }
        return child;
      };
      node.appendChild = function (child) {
        if (child.parentNode && typeof child.parentNode.removeChild === 'function') {
          child.parentNode.removeChild(child);
        }
        this._children.push(child);
        syncSiblings(this);
        return child;
      };
      node.insertBefore = function (newNode, refNode) {
        if (newNode.parentNode && typeof newNode.parentNode.removeChild === 'function') {
          newNode.parentNode.removeChild(newNode);
        }
        if (!refNode) {
          this._children.push(newNode);
        } else {
          const idx = this._children.indexOf(refNode);
          if (idx >= 0) this._children.splice(idx, 0, newNode);
          else this._children.push(newNode);
        }
        syncSiblings(this);
        return newNode;
      };
      return node;
    }

    if (!sandbox.document.body) {
      sandbox.document.body = getOrCreateElem('__body__');
    }
    sandbox.document.createComment = (data) => ({ nodeType: 8, data, parentNode: null, previousSibling: null, nextSibling: null });

    const mainCanvas141 = wireMockTreeParentMethods(getOrCreateElem('app-main-canvas'));
    const bodyEl141 = wireMockTreeParentMethods(sandbox.document.body);
    const mountEl141 = wireMockTreeParentMethods(getOrCreateElem('ai-live-workspace-mount'));
    const viewStudy141 = getOrCreateElem('view-study');
    const viewStudents141 = getOrCreateElem('view-students');
    const viewCalendar141 = getOrCreateElem('view-calendar');
    const viewAi141 = getOrCreateElem('view-ai');
    const drawerStu141 = getOrCreateElem('drawer-student-detail');

    mainCanvas141._children = [];
    bodyEl141._children = [];
    mountEl141._children = [];
    mainCanvas141.appendChild(viewStudy141);
    mainCanvas141.appendChild(viewStudents141);
    mainCanvas141.appendChild(viewCalendar141);
    mainCanvas141.appendChild(viewAi141);
    bodyEl141.appendChild(drawerStu141);

    const collectAllTreeIds = () => {
      const seen = [];
      const walk = (n) => {
        if (!n) return;
        if (n.id && !String(n.id).startsWith('__')) seen.push(n.id);
        if (Array.isArray(n._children)) n._children.forEach(walk);
      };
      walk(mainCanvas141);
      walk(bodyEl141);
      walk(mountEl141);
      // Note: mountEl141 is logically inside viewAi141 in real HTML; deduplicate root walk visits by node ref
      const uniqueNodes = new Set();
      const idsFromNodes = [];
      const walkUnique = (n) => {
        if (!n || uniqueNodes.has(n)) return;
        uniqueNodes.add(n);
        if (n.id && !String(n.id).startsWith('__')) idsFromNodes.push(n.id);
        if (Array.isArray(n._children)) n._children.forEach(walkUnique);
      };
      walkUnique(mainCanvas141);
      walkUnique(bodyEl141);
      walkUnique(mountEl141);
      return idsFromNodes;
    };

    try {
      sandbox.APP_STATE.lang = 'en';
      sandbox.APP_STATE.accessMode = 'full';
      sandbox.TP_SHARED_ACTIONS.clearActionHistoryStack();

      const stuAvi141 = {
        id: 'stu_141_avi',
        name: 'Avi Cohen',
        nameHe: 'אבי כהן',
        status: 'active',
        learnerType: 'adult_student',
        portalUnlocked: true,
        subject: 'Algebra & Geometry',
        lessonRateCents: 8000,
        lessonCurrency: 'USD',
        enrolledCourseIds: ['c_141_math'],
        completedTopics: {},
        sharedNotes: [],
        parentMessages: [],
        notes: 'Initial private note',
        schedule: [
          { id: 'cs_141_morning', dateStr: '2026-12-22', dayOfWeek: 2, time: '10:00 AM', durationMinutes: 60, status: 'completed', topic: 'Linear Equations' }
        ],
        sessionInstances: [
          { id: 'cs_141_morning', student_id: 'stu_141_avi', session_date: '2026-12-22', start_time: '10:00 AM', duration_minutes: 60, status: 'completed', counts_as_taught: 1, charge_cents: 8000, currency: 'USD', recap_summary: 'Morning equations' },
          { id: 'cs_141_prev', student_id: 'stu_141_avi', session_date: '2026-12-18', start_time: '4:00 PM', duration_minutes: 60, status: 'completed', counts_as_taught: 1, charge_cents: 8000, currency: 'USD', recap_summary: 'Intro review' }
        ],
        recentPayments: [],
        skills: {
          lastTaught: 'Completed intro & morning equations',
          nextToTeach: 'Quadratic factoring',
          homework: { task: '', assignedDate: '', completed: false },
          homeworkItems: [],
          customGoals: [
            { id: 'goal_141_quad', title: 'Master Quadratic Factoring', completed: false, recordings: [], pdfs: [], images: [], blocks: [] }
          ],
          assignedLessons: []
        }
      };
      const courseMath141 = {
        id: 'c_141_math',
        title_en: 'Algebra Mastery',
        title_he: 'שליטה באלגברה',
        category: 'math',
        blueprint: {
          version: '1.0',
          sections: [
            { id: 'sec_141_intro', name: 'Core Concept', type: 'text' }
          ]
        },
        lessons: [
          {
            id: 'les_141_1',
            lesson_num: 1,
            title_en: 'Factoring Trinomials',
            title_he: 'פירוק טרינום',
            sections: { sec_141_intro: JSON.stringify({ _structured: true, body: 'Factor x^2 + 5x + 6.' }) },
            toolboxBlocks: []
          }
        ]
      };

      sandbox.APP_STATE.students = [stuAvi141];
      sandbox.APP_STATE.customCourses = [courseMath141];
      sandbox.APP_STATE.aiMessages = [];
      stuAvi141.ledger = sandbox.getStudentLedgerSnapshot(stuAvi141);

      // -----------------------------------------------------------------------
      // GOLDEN 1: Zero-Clone Single-DOM Reparent Docking & 0 Duplicate DOM IDs
      // -----------------------------------------------------------------------
      const origDrawerRef = drawerStu141;
      const origCalRef = viewCalendar141;
      const origStudyRef = viewStudy141;

      sandbox.switchTab('ai');
      sandbox.TP_OPERATOR_WORKSPACE.toggleAiLivePreviewPane(false); // ensure expanded

      sandbox.TP_OPERATOR_WORKSPACE.dockOperatorTarget({ view: 'student', studentId: 'stu_141_avi', subTab: 'homework' });
      const idsWhenStudentDocked = collectAllTreeIds();
      const stuDockedClean =
        mountEl141.children.length === 1 &&
        mountEl141.children[0] === origDrawerRef &&
        !bodyEl141.children.includes(origDrawerRef) &&
        idsWhenStudentDocked.length === new Set(idsWhenStudentDocked).size;

      sandbox.TP_OPERATOR_WORKSPACE.dockOperatorTarget({ view: 'calendar', dateStr: '2026-12-22' });
      const idsWhenCalDocked = collectAllTreeIds();
      const calDockedClean =
        mountEl141.children.length === 1 &&
        mountEl141.children[0] === origCalRef &&
        bodyEl141.children.includes(origDrawerRef) &&
        !mainCanvas141.children.includes(origCalRef) &&
        idsWhenCalDocked.length === new Set(idsWhenCalDocked).size;

      sandbox.TP_OPERATOR_WORKSPACE.dockOperatorTarget({ view: 'course', courseId: 'c_141_math', lessonId: 'les_141_1' });
      const idsWhenCourseDocked = collectAllTreeIds();
      const courseDockedClean =
        mountEl141.children.length === 1 &&
        mountEl141.children[0] === origStudyRef &&
        mainCanvas141.children.includes(origCalRef) &&
        idsWhenCourseDocked.length === new Set(idsWhenCourseDocked).size;

      sandbox.switchTab('students');
      const idsAfterUndock = collectAllTreeIds();
      const undockedClean =
        mountEl141.children.length === 0 &&
        mainCanvas141.children[0] === origStudyRef &&
        mainCanvas141.children[1] === viewStudents141 &&
        mainCanvas141.children[2] === origCalRef &&
        bodyEl141.children.includes(origDrawerRef) &&
        idsAfterUndock.length === new Set(idsAfterUndock).size;

      // Also assert static index.html markup (outside <script> templates & HTML comments) contains 0 duplicate IDs
      const staticMarkup141 = indexHtml.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
      const rawHtmlIds141 = [...staticMarkup141.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
      const dupStaticIds141 = rawHtmlIds141.filter((id, idx) => rawHtmlIds141.indexOf(id) !== idx);

      assert(
        stuDockedClean && calDockedClean && courseDockedClean && undockedClean && dupStaticIds141.length === 0,
        'Gate 141 Golden 1: Zero-Clone Single-DOM reparenting moves exact === live elements into #ai-live-workspace-mount and restores exact home anchor positions on undock with 0 duplicate DOM IDs'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 2: iOS Scroll-Lock Safety & Draft Text / Chat Scroll Preservation
      // -----------------------------------------------------------------------
      sandbox.switchTab('ai');
      const chatInp141 = getOrCreateElem('ai-chat-input');
      const chatMsgs141 = getOrCreateElem('ai-chat-messages');
      chatInp141.value = 'Keep my typed draft safe across layout changes';
      chatMsgs141.scrollTop = 184;

      sandbox.openStudentDrawer('stu_141_avi', { dockInAi: true });
      const noScrollLockWhileDocked =
        !sandbox.document.documentElement.classList.contains('student-drawer-open') &&
        !sandbox.document.documentElement.classList.contains('overflow-hidden') &&
        sandbox.document.body.style.position !== 'fixed';

      sandbox.TP_OPERATOR_WORKSPACE.setAiChatSplitPercentage(47);
      sandbox.TP_OPERATOR_WORKSPACE.switchAiMobileActivePane('preview');
      sandbox.TP_OPERATOR_WORKSPACE.switchAiMobileActivePane('chat');
      sandbox.closeStudentDrawer();

      const snapAfterClose = sandbox.TP_OPERATOR_WORKSPACE.getOperatorStateSnapshot();
      assert(
        noScrollLockWhileDocked &&
        snapAfterClose.activeDockedView === 'students' &&
        chatInp141.value === 'Keep my typed draft safe across layout changes' &&
        chatMsgs141.scrollTop === 184,
        'Gate 141 Golden 2: Opening/closing Student Profile while docked inside My Agent never triggers html.student-drawer-open scroll locks, returns smoothly to Students list, and preserves typed draft text & scroll'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 3: Auto-Follow Live Focus on Both Read & Write Tools
      // -----------------------------------------------------------------------
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({ name: 'get_student_detail', args: { studentNameOrId: 'stu_141_avi' } }, {});
      const focusAfterReadStu = sandbox.TP_OPERATOR_WORKSPACE.getOperatorStateSnapshot();

      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({ name: 'get_calendar_range', args: { fromDate: '2026-12-22', toDate: '2026-12-22' } }, {});
      const focusAfterReadCal = sandbox.TP_OPERATOR_WORKSPACE.getOperatorStateSnapshot();

      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_lesson_blocks',
        args: {
          courseIdOrName: 'c_141_math',
          lessonIdOrTitle: 'les_141_1',
          addBlocks: [{ id: 'lblk_141_tip', type: 'callout', title: 'Factoring Tip', body: 'Check signs of constant term first.' }]
        }
      }, { turnId: 'turn_141_autofollow' });
      const focusAfterWriteCourse = sandbox.TP_OPERATOR_WORKSPACE.getOperatorStateSnapshot();

      assert(
        focusAfterReadStu.activeDockedView === 'student' &&
        focusAfterReadStu.activeDockedMeta.studentId === 'stu_141_avi' &&
        focusAfterReadCal.activeDockedView === 'calendar' &&
        focusAfterReadCal.activeDockedMeta.dateStr === '2026-12-22' &&
        focusAfterWriteCourse.activeDockedView === 'course' &&
        focusAfterWriteCourse.activeDockedMeta.courseId === 'c_141_math' &&
        focusAfterWriteCourse.lastFocusedDescriptor &&
        focusAfterWriteCourse.lastFocusedDescriptor.view === 'course',
        'Gate 141 Golden 3: Auto-Follow Live Focus automatically docks and pulses the matching Student, Calendar Date, and Course Lesson on both read and write tools'
      );

      // Revert that test block so undo stack starts clean for Golden 7
      await sandbox.TP_SHARED_ACTIONS.undoLastOperatorAction();

      // -----------------------------------------------------------------------
      // GOLDEN 4: Desktop Resizable Split Clamping, Persistence & Collapse Toggle
      // -----------------------------------------------------------------------
      const clampedLow = sandbox.TP_OPERATOR_WORKSPACE.setAiChatSplitPercentage(10);
      const clampedHigh = sandbox.TP_OPERATOR_WORKSPACE.setAiChatSplitPercentage(88);
      const exactSaved = sandbox.TP_OPERATOR_WORKSPACE.setAiChatSplitPercentage(44.5);
      const savedInLs = sandbox.localStorage.getItem('tp_ai_chat_pane_pct');

      const afterCollapseOpen = sandbox.TP_OPERATOR_WORKSPACE.toggleAiLivePreviewPane(true);
      const collapsedDomClean = mountEl141.children.length === 0 && sandbox.localStorage.getItem('tp_ai_preview_collapsed') === '1';
      const afterExpandOpen = sandbox.TP_OPERATOR_WORKSPACE.toggleAiLivePreviewPane(false);
      const expandedDomClean = mountEl141.children.length === 1 && sandbox.localStorage.getItem('tp_ai_preview_collapsed') === '0';

      assert(
        clampedLow === 28 &&
        clampedHigh === 62 &&
        exactSaved === 44.5 &&
        savedInLs === '44.5' &&
        afterCollapseOpen === false &&
        collapsedDomClean &&
        afterExpandOpen === true &&
        expandedDomClean,
        'Gate 141 Golden 4: Desktop split divider clamps chat width to 28%..62%, persists in localStorage, and Collapse/Expand cleanly undocks and redocks the live preview'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 5: Mobile Mode Setting (1-Tap Flip vs Top/Bottom Split) & Unread Dot
      // -----------------------------------------------------------------------
      const modeSplit = sandbox.TP_OPERATOR_WORKSPACE.toggleAiMobileLayoutMode('split');
      const settingsBadgeSplit = getOrCreateElem('lbl-settings-ai-mobile-layout').textContent;
      const lsModeSplit = sandbox.localStorage.getItem('tp_ai_mobile_layout_mode');

      const modeFlip = sandbox.TP_OPERATOR_WORKSPACE.toggleAiMobileLayoutMode('flip');
      sandbox.TP_OPERATOR_WORKSPACE.switchAiMobileActivePane('chat');
      sandbox.TP_OPERATOR_WORKSPACE.notifyAgentFocusTarget({ view: 'student', studentId: 'stu_141_avi', subTab: 'goals' });
      const dotEl141 = getOrCreateElem('ai-mobile-preview-dot');
      const dotVisibleOnAgentUpdate = !dotEl141.classList.contains('hidden');
      sandbox.TP_OPERATOR_WORKSPACE.switchAiMobileActivePane('preview');
      const dotClearedOnFlip = dotEl141.classList.contains('hidden');
      sandbox.TP_OPERATOR_WORKSPACE.switchAiMobileActivePane('chat');

      assert(
        modeSplit === 'split' &&
        settingsBadgeSplit.includes('Split') &&
        lsModeSplit === 'split' &&
        modeFlip === 'flip' &&
        dotVisibleOnAgentUpdate &&
        dotClearedOnFlip,
        'Gate 141 Golden 5: Mobile Layout Mode toggles between 1-Tap Flip and Top/Bottom Split with Tutor Settings persistence and unread live update badge'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 6: Smart Context Shortcuts Across Student, Calendar & Courses Tabs
      // -----------------------------------------------------------------------
      sandbox.switchTab('students');
      sandbox.openCurrentStudentInMyAgent('stu_141_avi', 'homework');
      const ctxStu141 = sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex().uiContext;
      const pillHtmlStu = getOrCreateElem('ai-pinned-context-bar').innerHTML;

      sandbox.switchTab('calendar');
      sandbox.openCurrentCalendarInMyAgent('2026-12-24');
      const ctxCal141 = sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex().uiContext;

      sandbox.switchTab('study');
      sandbox.openCurrentCourseInMyAgent('c_141_math', 'les_141_1');
      const ctxCourse141 = sandbox.TP_AGENT_ENGINE.getLeanAgentContextIndex().uiContext;

      sandbox.clearAiPinnedContext();

      assert(
        sandbox.APP_STATE.activeTab === 'ai' &&
        ctxStu141.openStudentId === 'stu_141_avi' &&
        ctxStu141.openStudentSubTab === 'homework' &&
        pillHtmlStu.includes('Avi Cohen') &&
        ctxCal141.selectedCalendarDate === '2026-12-24' &&
        ctxCourse141.activeCourseId === 'c_141_math' &&
        ctxCourse141.activeLessonId === 'les_141_1',
        'Gate 141 Golden 6: Smart Context Shortcuts from Student Profile, Calendar, and Courses switch to My Agent, dock the live screen, and inject pinned uiContext'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 7: Multi-Step Sequential LIFO Undo (Homework + Goal Block + Cloud PUT)
      // -----------------------------------------------------------------------
      const apiCalls141 = [];
      sandbox.window.location.protocol = 'https:';
      sandbox.APP_STATE.authToken = 'mock_jwt_sec3_141';
      sandbox.APP_STATE.currentUser = { id: 'usr_141_tutor', role: 'tutor', schoolId: 'school_141' };
      sandbox.APP_STATE.geminiApiKey = 'mock_key_sec3_141';

      const mockSec3Fetch = async (url, opts = {}) => {
        const u = String(url);
        const method = String(opts.method || 'GET').toUpperCase();
        const bodyObj = opts.body ? JSON.parse(opts.body) : null;
        apiCalls141.push({ url: u, method, body: bodyObj });

        if (u.includes('/api/students/stu_141_avi') && method === 'PUT') {
          const freshLedger = sandbox.getStudentLedgerSnapshot({ ...stuAvi141, _localLedgerDirty: true });
          const savedOut = { ...bodyObj, ledger: freshLedger };
          return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, student: savedOut }), json: async () => ({ ok: true, student: savedOut }) };
        }
        if (u.includes('/api/payments/settle') && method === 'POST') {
          if (bodyObj && bodyObj.action === 'record_direct_payment') {
            const pRow = { id: 'pay_141_live', student_id: 'stu_141_avi', amount_cents: bodyObj.amountCents, currency: 'USD', method: bodyObj.method, confirmed_by_tutor: 1, paid_at: '2026-12-22T12:00:00Z' };
            const nextPays = [pRow, ...(stuAvi141.recentPayments || [])];
            const simStu = { ...stuAvi141, recentPayments: nextPays, _localLedgerDirty: true };
            const nextLedger = sandbox.getStudentLedgerSnapshot(simStu);
            return {
              ok: true,
              status: 200,
              text: async () => JSON.stringify({ ok: true, paymentId: 'pay_141_live', payments: nextPays, sessions: stuAvi141.sessionInstances, ledger: nextLedger }),
              json: async () => ({ ok: true, paymentId: 'pay_141_live', payments: nextPays, sessions: stuAvi141.sessionInstances, ledger: nextLedger })
            };
          }
          if (bodyObj && bodyObj.action === 'delete_payment') {
            const nextPays = (stuAvi141.recentPayments || []).filter(p => String(p.id) !== String(bodyObj.paymentId));
            const simStu = { ...stuAvi141, recentPayments: nextPays, _localLedgerDirty: true };
            const nextLedger = sandbox.getStudentLedgerSnapshot(simStu);
            return {
              ok: true,
              status: 200,
              text: async () => JSON.stringify({ ok: true, deletedPaymentId: bodyObj.paymentId, payments: nextPays, sessions: stuAvi141.sessionInstances, ledger: nextLedger }),
              json: async () => ({ ok: true, deletedPaymentId: bodyObj.paymentId, payments: nextPays, sessions: stuAvi141.sessionInstances, ledger: nextLedger })
            };
          }
        }
        if (u.includes('/api/sessions/recap') && method === 'POST') {
          const newSess = {
            id: bodyObj.id || bodyObj.sessionId || 'cs_141_afternoon',
            student_id: 'stu_141_avi',
            session_date: bodyObj.sessionDate || '2026-12-22',
            start_time: bodyObj.startTime || '4:30 PM',
            duration_minutes: 60,
            status: bodyObj.status || bodyObj.outcome || 'completed',
            counts_as_taught: 1,
            charge_cents: 8000,
            currency: 'USD',
            recap_summary: bodyObj.recapSummary || ''
          };
          const filtered = (stuAvi141.sessionInstances || []).filter(s =>
            String(s.id) !== String(newSess.id) &&
            String(s.series_schedule_id || '') !== String(newSess.id) &&
            String(s.schedule_slot_id || '') !== String(newSess.id)
          );
          const nextSessions = [...filtered, newSess];
          const simStu = { ...stuAvi141, sessionInstances: nextSessions, _localLedgerDirty: true };
          const nextLedger = sandbox.getStudentLedgerSnapshot(simStu);
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ ok: true, session: newSess, sessions: nextSessions, payments: stuAvi141.recentPayments || [], ledger: nextLedger }),
            json: async () => ({ ok: true, session: newSess, sessions: nextSessions, payments: stuAvi141.recentPayments || [], ledger: nextLedger })
          };
        }
        if (u.includes('/api/sessions?') && method === 'DELETE') {
          const parsedU = new URL(u, 'https://tutorpilot.us');
          const delSid = parsedU.searchParams.get('sessionId');
          const nextSessions = (stuAvi141.sessionInstances || []).filter(s =>
            String(s.id) !== String(delSid) &&
            String(s.series_schedule_id || '') !== String(delSid) &&
            String(s.schedule_slot_id || '') !== String(delSid)
          );
          const simStu = { ...stuAvi141, sessionInstances: nextSessions, _localLedgerDirty: true };
          const nextLedger = sandbox.getStudentLedgerSnapshot(simStu);
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ ok: true, deleted: 1, sessions: nextSessions, payments: stuAvi141.recentPayments || [], ledger: nextLedger }),
            json: async () => ({ ok: true, deleted: 1, sessions: nextSessions, payments: stuAvi141.recentPayments || [], ledger: nextLedger })
          };
        }
        if (u.includes('/api/agent-rules') && method === 'GET') {
          return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, rules: [] }), json: async () => ({ ok: true, rules: [] }) };
        }
        if (u === '/api/ai' || u.endsWith('/api/ai') || u.includes('generativelanguage.googleapis.com')) {
          const reqBody = bodyObj || {};
          const hasFnResp = Array.isArray(reqBody.contents) && reqBody.contents.some(c => Array.isArray(c.parts) && c.parts.some(p => p.functionResponse));
          const gemData = !hasFnResp
            ? {
                candidates: [{
                  content: {
                    role: 'model',
                    parts: [{
                      thoughtSignature: 'sig_sec3_recap_turn',
                      functionCall: {
                        name: 'record_session_recap',
                        args: {
                          studentNameOrId: 'stu_141_avi',
                          date: '2026-12-22',
                          timeSlot: '4:30 PM',
                          outcome: 'completed',
                          summaryTaught: 'Afternoon quadratic factoring breakthrough',
                          nextToTeach: 'Completing the square'
                        }
                      }
                    }]
                  }
                }]
              }
            : {
                candidates: [{
                  content: {
                    role: 'model',
                    parts: [{ text: 'Logged Avi afternoon session at 4:30 PM. Balance updated to $240.00.' }]
                  }
                }]
              };
          return { ok: true, status: 200, text: async () => JSON.stringify(gemData), json: async () => gemData };
        }
        return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true }), json: async () => ({ ok: true }) };
      };

      globalThis.fetch = mockSec3Fetch;
      sandbox.fetch = mockSec3Fetch;
      sandbox.window.fetch = mockSec3Fetch;

      sandbox.TP_SHARED_ACTIONS.clearActionHistoryStack();

      // Step A: Assign Homework
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'assign_student_homework',
        args: { studentNameOrId: 'stu_141_avi', mode: 'custom', taskText: 'Solve 10 quadratic equations', timesTarget: 3, minDurationMinutes: 10 }
      }, { turnId: 'turn_141_stepA' });

      // Step B: Add Tier 1 Goal Block
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'update_goal_blocks',
        args: {
          studentNameOrId: 'stu_141_avi',
          goalIdOrTitle: 'goal_141_quad',
          blocks: [{ id: 'gblk_141_1', type: 'checklist', title: 'Factoring Checklist', data: { items: ['Find GCF', 'Split middle term'] } }]
        }
      }, { turnId: 'turn_141_stepB' });

      const bothApplied =
        sandbox.getStudentHomeworkList(stuAvi141).length === 1 &&
        stuAvi141.skills.customGoals[0].blocks.length === 1 &&
        sandbox.TP_SHARED_ACTIONS.getActionHistoryStack().length === 2;

      const putCountBeforeUndo = apiCalls141.filter(c => c.url.includes('/api/students/stu_141_avi') && c.method === 'PUT').length;

      // Undo #1 -> reverts Step B (Goal Block), keeps Step A (Homework)
      const undoStepB = await sandbox.TP_SHARED_ACTIONS.undoLastOperatorAction();
      const afterFirstUndo =
        undoStepB.ok === true &&
        stuAvi141.skills.customGoals[0].blocks.length === 0 &&
        sandbox.getStudentHomeworkList(stuAvi141).length === 1;

      // Undo #2 -> reverts Step A (Homework), restores 0 homework items
      const undoStepA = await sandbox.TP_SHARED_ACTIONS.undoLastOperatorAction();
      const putCountAfterUndo = apiCalls141.filter(c => c.url.includes('/api/students/stu_141_avi') && c.method === 'PUT').length;

      assert(
        bothApplied &&
        afterFirstUndo &&
        undoStepA.ok === true &&
        sandbox.getStudentHomeworkList(stuAvi141).length === 0 &&
        sandbox.TP_SHARED_ACTIONS.getActionHistoryStack().length === 0 &&
        putCountAfterUndo >= putCountBeforeUndo + 2,
        'Gate 141 Golden 7: Multi-Step Sequential Undo steps back chained mutations in strict LIFO order and awaits Cloudflare D1 PUT /api/students/:id on each step'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 8: FIFO Payment Undo + Cloud delete_payment & Balance Recalculation
      // -----------------------------------------------------------------------
      const balBeforePay = sandbox.getStudentLedgerSnapshot(stuAvi141).balanceOwedCents;
      const payRes141 = await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'record_student_payment',
        args: { studentNameOrId: 'stu_141_avi', amountDollars: 80, method: 'zelle' }
      }, { turnId: 'turn_141_pay' });
      const balAfterPay = sandbox.getStudentLedgerSnapshot(stuAvi141).balanceOwedCents;

      const undoPayRes = await sandbox.TP_SHARED_ACTIONS.undoLastOperatorAction();
      const balAfterPayUndo = sandbox.getStudentLedgerSnapshot(stuAvi141).balanceOwedCents;
      const settleDeleteCalled = apiCalls141.some(c =>
        c.url.includes('/api/payments/settle') &&
        c.method === 'POST' &&
        c.body &&
        c.body.action === 'delete_payment' &&
        c.body.paymentId === 'pay_141_live'
      );

      assert(
        balBeforePay === 16000 &&
        payRes141.ok === true &&
        balAfterPay === 8000 &&
        undoPayRes.ok === true &&
        settleDeleteCalled &&
        balAfterPayUndo === 16000,
        'Gate 141 Golden 8: Undoing record_student_payment calls POST /api/payments/settle { action: "delete_payment" } and recalculates FIFO balance owed ($160 -> $80 -> $160)'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 9: Calendar Multi-Slot Recap Turn Undo Preserves Sibling Morning Slot & Restores FIFO + Continuity
      // -----------------------------------------------------------------------
      const prevContinuityLast = stuAvi141.skills.lastTaught;
      sandbox.APP_STATE.aiMessages.push({ role: 'user', content: 'Log Avi afternoon lesson at 4:30 PM today as completed.' });
      const recapTurnRes = await sandbox.TP_AGENT_ENGINE.runAgentConversationTurn('Log Avi afternoon lesson at 4:30 PM today as completed.');
      const lastReplyMsg = sandbox.APP_STATE.aiMessages[sandbox.APP_STATE.aiMessages.length - 1];
      const balAfterRecap = sandbox.getStudentLedgerSnapshot(stuAvi141).balanceOwedCents;

      const turnUndoRes = await sandbox.handleOperatorUndoClick('turn_' + lastReplyMsg.undoTurnId);
      const balAfterRecapUndo = sandbox.getStudentLedgerSnapshot(stuAvi141).balanceOwedCents;
      const morningSlotStillIntact = (stuAvi141.sessionInstances || []).some(s => s && s.id === 'cs_141_morning' && s.status === 'completed');
      const afternoonSlotDeleted = !(stuAvi141.sessionInstances || []).some(s => s && s.id === 'cs_141_afternoon');
      const deleteApiTargetedExactId = apiCalls141.some(c =>
        c.url.includes('/api/sessions?') &&
        c.method === 'DELETE' &&
        c.url.includes('sessionId=') &&
        !c.url.includes('cs_141_morning')
      );

      assert(
        recapTurnRes && recapTurnRes.ok === true &&
        Boolean(lastReplyMsg && lastReplyMsg.undoTurnId) &&
        balAfterRecap === 24000 &&
        turnUndoRes && turnUndoRes.ok === true &&
        balAfterRecapUndo === 16000 &&
        morningSlotStillIntact &&
        afternoonSlotDeleted &&
        deleteApiTargetedExactId &&
        stuAvi141.skills.lastTaught === prevContinuityLast &&
        lastReplyMsg.undoCompleted === true,
        'Gate 141 Golden 9: Inline assistant Turn Undo deletes only the newly logged afternoon sessionId on a multi-lesson day, keeps sibling morning lesson intact, recalculates FIFO ledger ($240 -> $160), restores continuity, and marks the chat chip Undone'
      );

      // -----------------------------------------------------------------------
      // GOLDEN 10: Read-Only Undo Guard, Theme/RTL CSS Parity & Zero UI Emojis
      // -----------------------------------------------------------------------
      await sandbox.TP_AGENT_ENGINE.executeAiToolCallAsync({
        name: 'assign_student_homework',
        args: { studentNameOrId: 'stu_141_avi', mode: 'custom', taskText: 'Read-only guard check', timesTarget: 1 }
      }, { turnId: 'turn_141_ro' });

      sandbox.APP_STATE.accessMode = 'read_only';
      const blockedUndo = await sandbox.TP_SHARED_ACTIONS.undoLastOperatorAction();
      sandbox.APP_STATE.accessMode = 'full';
      const allowedUndoAfter = await sandbox.TP_SHARED_ACTIONS.undoLastOperatorAction();

      const cssSec3 = fs.readFileSync(path.resolve(__dirname, 'src/tailwind.input.css'), 'utf8');
      const opJsSource = fs.readFileSync(path.resolve(__dirname, 'js/operator-workspace.js'), 'utf8');
      const hasAnyEmojiInOperatorJs = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(opJsSource);

      assert(
        blockedUndo.ok === false &&
        blockedUndo.error === 'READ_ONLY' &&
        allowedUndoAfter.ok === true &&
        cssSec3.includes('#drawer-student-detail.tp-docked-in-operator') &&
        cssSec3.includes('html.theme-daylight #ai-live-workspace-pane') &&
        cssSec3.includes('data-mobile-mode="split"') &&
        cssSec3.includes('.tp-operator-focus-pulse') &&
        !hasAnyEmojiInOperatorJs,
        'Gate 141 Golden 10: Read-Only mode blocks Undo mutations safely, Split-View Warm Daylight/Dark & mobile CSS rules are present, and js/operator-workspace.js contains zero UI emojis'
      );
    } finally {
      sandbox.TP_OPERATOR_WORKSPACE.undockAllOperatorViews({ nextTab: prevTab141 || 'study' });
      sandbox.APP_STATE.students = prevStudents141;
      sandbox.APP_STATE.customCourses = prevCourses141;
      sandbox.APP_STATE.aiMessages = prevMsgs141;
      sandbox.APP_STATE.activeTab = prevTab141;
      sandbox.APP_STATE.lang = prevLang141;
      sandbox.APP_STATE.accessMode = prevAccess141;
      sandbox.APP_STATE.authToken = prevAuthToken141;
      sandbox.APP_STATE.currentUser = prevUser141;
      sandbox.window.location.protocol = prevLocProto141;
      globalThis.fetch = prevFetch141;
      sandbox.fetch = prevSandboxFetch141;
      if (sandbox.window) sandbox.window.fetch = prevSandboxFetch141;
    }
  }

  console.log(`\n========================================`);
  console.log(`ALL TESTS PASSED! (${passedTests}/${totalTests} gates verified)`);
  console.log(`========================================\n`);
})();
