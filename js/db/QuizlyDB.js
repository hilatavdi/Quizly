import { userFromJSON } from '../model/userFactory.js';
import { Exam } from '../model/Exam.js';
import { ExamSubmission } from '../model/ExamSubmission.js';

const DATA_KEY = 'quizly-db';
const SESSION_KEY = 'quizly-session';
export const SCHEMA_VERSION = 1;

/**
 * Persistence layer ("QuizlyDB" in the sequence diagrams).
 *
 * Data is kept in the browser's localStorage, so the demo runs without a server.
 * Every read goes to storage, which keeps several open tabs in sync
 * (e.g. a teacher watching who is taking an exam right now).
 * The storage object is injected, so tests can use an in-memory store
 * and a server-backed store could replace it without touching the controllers.
 */
export class QuizlyDB {
  constructor(storage) {
    this.storage = storage;
  }

  // ---- Users ----

  getUsers() {
    return this.#read().users.map(userFromJSON);
  }

  findUserById(id) {
    const data = this.#read().users.find((u) => u.id === id);
    return data ? userFromJSON(data) : null;
  }

  saveUser(user) {
    this.#upsert('users', user.toJSON());
  }

  // ---- Exams ----

  getExams() {
    return this.#read().exams.map((e) => new Exam(e));
  }

  findExamById(id) {
    const data = this.#read().exams.find((e) => e.id === id);
    return data ? new Exam(data) : null;
  }

  saveExam(exam) {
    this.#upsert('exams', exam.toJSON());
  }

  // ---- Submissions ----

  getSubmissions({ examId, studentId } = {}) {
    return this.#read()
      .submissions.filter((s) => (examId === undefined || s.examId === examId)
        && (studentId === undefined || s.studentId === studentId))
      .map((s) => new ExamSubmission(s));
  }

  findSubmission(examId, studentId) {
    return this.getSubmissions({ examId, studentId })[0] ?? null;
  }

  saveSubmission(submission) {
    this.#upsert('submissions', submission.toJSON());
  }

  // ---- Session ----

  getSessionUserId() {
    return this.storage.getItem(SESSION_KEY);
  }

  setSessionUserId(userId) {
    this.storage.setItem(SESSION_KEY, userId);
  }

  clearSession() {
    this.storage.removeItem(SESSION_KEY);
  }

  // ---- Internals ----

  #read() {
    const raw = this.storage.getItem(DATA_KEY);
    return migrate(raw ? JSON.parse(raw) : null);
  }

  #write(data) {
    this.storage.setItem(DATA_KEY, JSON.stringify(data));
  }

  #upsert(collection, record) {
    const data = this.#read();
    const index = data[collection].findIndex((item) => item.id === record.id);
    if (index === -1) data[collection].push(record);
    else data[collection][index] = record;
    this.#write(data);
  }
}

/**
 * Upgrades data saved by older versions of the app, so exams and grades
 * from earlier database versions stay readable after an update (SRS: operational).
 */
export function migrate(data) {
  if (!data) {
    return { schemaVersion: SCHEMA_VERSION, users: [], exams: [], submissions: [] };
  }

  const migrated = { ...data };
  if (!migrated.schemaVersion) {
    // Version 0 had no version field and could be missing collections.
    migrated.users = migrated.users ?? [];
    migrated.exams = migrated.exams ?? [];
    migrated.submissions = migrated.submissions ?? [];
    migrated.schemaVersion = 1;
  }
  return migrated;
}
