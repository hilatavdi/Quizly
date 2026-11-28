import { test, assert } from './test-runner.js';
import { QuizlyDB, migrate, SCHEMA_VERSION } from '../js/db/QuizlyDB.js';
import { Roles } from '../js/model/User.js';
import { Teacher } from '../js/model/Teacher.js';
import { QuestionTypes } from '../js/model/Question.js';
import { AuthController } from '../js/controller/AuthController.js';
import { ExamManagementController } from '../js/controller/ExamManagementController.js';
import { ExamExecutionController } from '../js/controller/ExamExecutionController.js';
import { StatisticsController } from '../js/controller/StatisticsController.js';
import { isValidIsraeliId } from '../js/utils/validation.js';
import { ValidationError, AccessError, BusinessRuleError } from '../js/utils/errors.js';

// ---------- Test setup ----------

class MemoryStorage {
  #items = new Map();
  getItem(key) { return this.#items.has(key) ? this.#items.get(key) : null; }
  setItem(key, value) { this.#items.set(key, String(value)); }
  removeItem(key) { this.#items.delete(key); }
}

const START = Date.parse('2026-06-01T09:00:00Z');
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const TEACHER = { fullName: 'Dana Levi', id: '000000018', role: Roles.TEACHER, password: 'secret1' };
const OTHER_TEACHER = { fullName: 'Ron Katz', id: '000000042', role: Roles.TEACHER, password: 'secret1' };
const STUDENT_A = { fullName: 'Yael Cohen', id: '000000026', role: Roles.STUDENT, password: 'secret1' };
const STUDENT_B = { fullName: 'Omer Mizrahi', id: '000000034', role: Roles.STUDENT, password: 'secret1' };

function createApp({ random } = {}) {
  const time = { now: START };
  const clock = () => time.now;
  const db = new QuizlyDB(new MemoryStorage());
  const auth = new AuthController(db);
  return {
    time,
    db,
    auth,
    management: new ExamManagementController(db, auth, clock),
    execution: new ExamExecutionController(db, auth, { clock, random }),
    statistics: new StatisticsController(db, auth, clock),
    loginAs: (user) => auth.login(user.id, user.password),
  };
}

/** Teacher + two students + a published exam with one MC (10 pts) and one T/F (5 pts) question. */
async function createAppWithExam(options) {
  const app = createApp(options);
  await app.auth.register(TEACHER);
  const exam = app.management.createExam({
    title: 'Quiz 1', timeLimitMinutes: 30, deadline: new Date(START + DAY).toISOString(),
  });
  const mc = app.management.addQuestion(exam.id, {
    type: QuestionTypes.MULTIPLE_CHOICE, text: '2 + 2 = ?', points: 10, options: ['3', '4', '5', '6'], correctIndex: 1,
  });
  const tf = app.management.addQuestion(exam.id, {
    type: QuestionTypes.TRUE_FALSE, text: 'The sky is blue.', points: 5, correctAnswer: true,
  });
  app.management.publishExam(exam.id);
  await app.auth.register(STUDENT_A);
  await app.auth.register(STUDENT_B);
  app.auth.logout();
  return { ...app, exam, mc, tf };
}

// ---------- Registration & login ----------

test('validates Israeli ID numbers with the check digit', async () => {
  assert.ok(isValidIsraeliId('000000018'));
  assert.ok(isValidIsraeliId('000000026'));
  assert.ok(!isValidIsraeliId('000000019'), 'wrong check digit');
  assert.ok(!isValidIsraeliId('12345'), 'too short');
  assert.ok(!isValidIsraeliId('00000001a'), 'not digits');
  assert.ok(!isValidIsraeliId('000000000'), 'all zeros');
});

test('registers a user with full name, ID number and user type', async () => {
  const app = createApp();
  const user = await app.auth.register(TEACHER);
  assert.ok(user instanceof Teacher);
  assert.equal(user.role, Roles.TEACHER);
  assert.equal(app.auth.getCurrentUser().id, TEACHER.id);
});

test('rejects invalid registration details', async () => {
  const app = createApp();
  await assert.throws(() => app.auth.register({ ...TEACHER, fullName: 'Dana' }), ValidationError, 'full name');
  await assert.throws(() => app.auth.register({ ...TEACHER, id: '123456789' }), ValidationError, 'ID number');
  await assert.throws(() => app.auth.register({ ...TEACHER, role: 'admin' }), ValidationError, 'user type');
  await assert.throws(() => app.auth.register({ ...TEACHER, password: '123' }), ValidationError, 'password');
  await app.auth.register(TEACHER);
  await assert.throws(() => app.auth.register(TEACHER), ValidationError, 'already exists');
});

test('stores a password hash, never the password itself', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  const stored = app.db.findUserById(TEACHER.id);
  assert.ok(stored.passwordHash && stored.passwordHash !== TEACHER.password);
  assert.equal(stored.passwordHash.length, 64);
});

test('logs in only with the correct password', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  app.auth.logout();
  await assert.throws(() => app.auth.login(TEACHER.id, 'wrong-password'), ValidationError);
  assert.equal(app.auth.getCurrentUser(), null);
  await app.loginAs(TEACHER);
  assert.equal(app.auth.getCurrentUser().fullName, TEACHER.fullName);
});

test('each user type can use only its own actions', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  await assert.throws(() => app.management.createExam({ title: 'X', timeLimitMinutes: 10, deadline: new Date(START + DAY) }), AccessError);
  await assert.throws(() => app.statistics.getExamStatistics(app.exam.id), AccessError);
  await app.loginAs(TEACHER);
  await assert.throws(() => app.execution.startExam(app.exam.id), AccessError);
});

// ---------- Exam creation ----------

test('creates an exam with a time limit and a deadline', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  const exam = app.management.createExam({ title: 'Midterm', timeLimitMinutes: 60, deadline: new Date(START + DAY).toISOString() });
  assert.equal(exam.timeLimitMinutes, 60);
  assert.equal(exam.status, 'draft');
  assert.equal(app.management.getMyExams().length, 1);
});

test('rejects a deadline in the past and an invalid time limit', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  await assert.throws(() => app.management.createExam({ title: 'A', timeLimitMinutes: 30, deadline: new Date(START - MINUTE) }), ValidationError, 'future');
  await assert.throws(() => app.management.createExam({ title: 'A', timeLimitMinutes: 0, deadline: new Date(START + DAY) }), ValidationError, 'time limit');
  await assert.throws(() => app.management.createExam({ title: ' ', timeLimitMinutes: 30, deadline: new Date(START + DAY) }), ValidationError, 'title');
});

test('supports multiple-choice and true/false questions with points', async () => {
  const app = await createAppWithExam();
  const exam = app.db.findExamById(app.exam.id);
  assert.equal(exam.questions.length, 2);
  assert.equal(exam.totalPoints, 15);
  assert.equal(exam.getQuestion(app.mc.id).type, QuestionTypes.MULTIPLE_CHOICE);
  assert.equal(exam.getQuestion(app.tf.id).type, QuestionTypes.TRUE_FALSE);
});

test('does not support open-ended questions', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  const exam = app.management.createExam({ title: 'A', timeLimitMinutes: 30, deadline: new Date(START + DAY) });
  await assert.throws(() => app.management.addQuestion(exam.id, { type: 'open', text: 'Explain MVC', points: 10 }), ValidationError, 'Open-ended');
});

test('validates question details', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  const exam = app.management.createExam({ title: 'A', timeLimitMinutes: 30, deadline: new Date(START + DAY) });
  const mc = { type: QuestionTypes.MULTIPLE_CHOICE, text: 'Q', points: 5, options: ['a', 'b'], correctIndex: 0 };
  await assert.throws(() => app.management.addQuestion(exam.id, { ...mc, points: 0 }), ValidationError, 'Points');
  await assert.throws(() => app.management.addQuestion(exam.id, { ...mc, options: ['a'] }), ValidationError, 'answers');
  await assert.throws(() => app.management.addQuestion(exam.id, { ...mc, correctIndex: -1 }), ValidationError, 'correct answer');
  await assert.throws(() => app.management.addQuestion(exam.id, { type: QuestionTypes.TRUE_FALSE, text: 'Q', points: 5 }), ValidationError, 'true or false');
});

test('an exam needs at least one question to be published', async () => {
  const app = createApp();
  await app.auth.register(TEACHER);
  const exam = app.management.createExam({ title: 'A', timeLimitMinutes: 30, deadline: new Date(START + DAY) });
  await assert.throws(() => app.management.publishExam(exam.id), BusinessRuleError);
});

test('a teacher cannot manage another teacher\'s exam', async () => {
  const app = await createAppWithExam();
  await app.auth.register(OTHER_TEACHER);
  await assert.throws(() => app.management.getExam(app.exam.id), AccessError);
  await assert.throws(() => app.statistics.getExamStatistics(app.exam.id), AccessError);
});

test('questions cannot be changed after a student started the exam', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  await app.loginAs(TEACHER);
  assert.ok(app.management.isExamLocked(app.exam.id));
  await assert.throws(() => app.management.addQuestion(app.exam.id, {
    type: QuestionTypes.TRUE_FALSE, text: 'New', points: 5, correctAnswer: false,
  }), BusinessRuleError);
  await assert.throws(() => app.management.removeQuestion(app.exam.id, app.mc.id), BusinessRuleError);
});

// ---------- Taking an exam ----------

test('students see only published exams they need to take', async () => {
  const app = await createAppWithExam();
  await app.loginAs(TEACHER);
  app.management.createExam({ title: 'Draft', timeLimitMinutes: 30, deadline: new Date(START + DAY) });
  await app.loginAs(STUDENT_A);
  const groups = app.execution.getStudentExams();
  assert.deepEqual(groups.available.map((i) => i.exam.title), ['Quiz 1']);
});

test('shuffles the question order and the answer order for each student', async () => {
  // With a random source that always returns 0, the shuffle result is predictable.
  const app = await createAppWithExam({ random: () => 0 });
  await app.loginAs(STUDENT_A);
  const { submission } = app.execution.startExam(app.exam.id);

  assert.deepEqual([...submission.questionOrder].sort(), [app.mc.id, app.tf.id].sort(), 'same questions');
  assert.deepEqual(submission.questionOrder, [app.tf.id, app.mc.id], 'order changed');
  assert.deepEqual([...submission.optionOrders[app.mc.id]].sort(), [0, 1, 2, 3], 'same answers');
  assert.deepEqual(submission.optionOrders[app.mc.id], [1, 2, 3, 0], 'answer order changed');
});

test('saves answers and lets the student resume after a disconnection', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  const first = app.execution.startExam(app.exam.id).submission;
  app.execution.saveAnswer(app.exam.id, app.mc.id, 1);

  app.time.now += 5 * MINUTE;
  const resumed = app.execution.startExam(app.exam.id).submission;
  assert.equal(resumed.id, first.id, 'same attempt');
  assert.equal(resumed.answers[app.mc.id], 1, 'answer kept');
  assert.deepEqual(resumed.questionOrder, first.questionOrder, 'same order');
  assert.equal(app.execution.getRemainingMs(app.exam.id), 25 * MINUTE, 'timer keeps running');
});

test('rejects answers that do not match the question type', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  await assert.throws(() => app.execution.saveAnswer(app.exam.id, app.mc.id, 7), ValidationError);
  await assert.throws(() => app.execution.saveAnswer(app.exam.id, app.tf.id, 'yes'), ValidationError);
});

test('calculates the grade immediately on submission', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  app.execution.saveAnswer(app.exam.id, app.mc.id, 1); // correct, 10 pts
  app.execution.saveAnswer(app.exam.id, app.tf.id, false); // wrong
  const submission = app.execution.submitExam(app.exam.id);
  assert.equal(submission.score, 10);
  assert.equal(submission.grade, 66.7);
  assert.ok(submission.isSubmitted());
});

test('a student cannot take the same exam twice', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  app.execution.submitExam(app.exam.id);
  await assert.throws(() => app.execution.startExam(app.exam.id), BusinessRuleError, 'only be taken once');
  await assert.throws(() => app.execution.submitExam(app.exam.id), BusinessRuleError);
});

test('a student cannot start an exam after the deadline', async () => {
  const app = await createAppWithExam();
  app.time.now = START + DAY + MINUTE;
  await app.loginAs(STUDENT_A);
  await assert.throws(() => app.execution.startExam(app.exam.id), BusinessRuleError, 'deadline');
  assert.equal(app.execution.getStudentExams().missed.length, 1);
});

test('submits automatically with the saved answers when time runs out', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  app.execution.saveAnswer(app.exam.id, app.tf.id, true); // correct, 5 pts

  app.time.now += 31 * MINUTE;
  await assert.throws(() => app.execution.saveAnswer(app.exam.id, app.mc.id, 1), BusinessRuleError, 'Time is up');
  const { submission } = app.execution.getExamResult(app.exam.id);
  assert.equal(submission.score, 5);
  assert.equal(submission.answers[app.mc.id], undefined, 'late answer not saved');
});

test('shows each student only their own past exams and grades', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  app.execution.submitExam(app.exam.id);

  await app.loginAs(STUDENT_B);
  assert.equal(app.execution.getExamHistory().length, 0);
  await assert.throws(() => app.execution.getExamResult(app.exam.id), ValidationError);

  await app.loginAs(STUDENT_A);
  assert.equal(app.execution.getExamHistory().length, 1);
});

// ---------- Statistics ----------

test('shows the teacher who is taking the exam right now', async () => {
  const app = await createAppWithExam();
  await app.loginAs(STUDENT_A);
  app.execution.startExam(app.exam.id);
  app.execution.saveAnswer(app.exam.id, app.mc.id, 0);

  await app.loginAs(TEACHER);
  const takers = app.statistics.getActiveExamTakers(app.exam.id);
  assert.equal(takers.length, 1);
  assert.equal(takers[0].studentName, STUDENT_A.fullName);
  assert.equal(takers[0].answeredCount, 1);
});

test('calculates class grades, average and per-question analysis', async () => {
  const app = await createAppWithExam();

  await app.loginAs(STUDENT_A); // both correct -> 100
  app.execution.startExam(app.exam.id);
  app.execution.saveAnswer(app.exam.id, app.mc.id, 1);
  app.execution.saveAnswer(app.exam.id, app.tf.id, true);
  app.execution.submitExam(app.exam.id);

  await app.loginAs(STUDENT_B); // only T/F correct -> 33.3
  app.execution.startExam(app.exam.id);
  app.execution.saveAnswer(app.exam.id, app.tf.id, true);
  app.execution.submitExam(app.exam.id);

  await app.loginAs(TEACHER);
  const stats = app.statistics.getExamStatistics(app.exam.id);
  assert.equal(stats.submittedCount, 2);
  assert.deepEqual(stats.grades.map((g) => g.grade), [33.3, 100]); // sorted by name: Omer, Yael
  assert.equal(stats.classAverage, 66.7);

  const [mcStats, tfStats] = stats.itemAnalysis;
  assert.deepEqual([mcStats.correct, mcStats.incorrect], [1, 1]);
  assert.deepEqual([tfStats.correct, tfStats.incorrect], [2, 0]);
});

// ---------- Persistence ----------

test('upgrades data saved by an older version of the database', async () => {
  const legacy = { users: [{ id: '000000018', fullName: 'Dana Levi', passwordHash: 'x', role: 'teacher' }] };
  const migrated = migrate(legacy);
  assert.equal(migrated.schemaVersion, SCHEMA_VERSION);
  assert.equal(migrated.users.length, 1);
  assert.deepEqual(migrated.exams, []);
  assert.deepEqual(migrated.submissions, []);
});
