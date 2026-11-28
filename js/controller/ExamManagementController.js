import { Roles } from '../model/User.js';
import { Exam } from '../model/Exam.js';
import { createQuestion } from '../model/questionFactory.js';
import { generateId } from '../utils/crypto.js';
import { ValidationError, BusinessRuleError } from '../utils/errors.js';
import { requireOwnedExam } from './shared.js';

/**
 * Exam creation by the teacher (createExam() / addQuestion() in the architecture).
 * See sequence diagram "Use Case 1: Teacher Creates an Exam".
 */
export class ExamManagementController {
  constructor(db, auth, clock = () => Date.now()) {
    this.db = db;
    this.auth = auth;
    this.clock = clock;
  }

  createExam({ title, timeLimitMinutes, deadline }) {
    const teacher = this.auth.requireUser(Roles.TEACHER);

    const deadlineTime = new Date(deadline).getTime();
    if (Number.isNaN(deadlineTime)) {
      throw new ValidationError('Please choose a valid deadline.');
    }
    if (deadlineTime <= this.clock()) {
      throw new ValidationError('The deadline must be in the future.');
    }

    const exam = new Exam({
      id: generateId('exam'),
      title,
      teacherId: teacher.id,
      timeLimitMinutes: Number(timeLimitMinutes),
      deadline,
      createdAt: new Date(this.clock()).toISOString(),
    });
    this.db.saveExam(exam);
    return exam;
  }

  getMyExams() {
    const teacher = this.auth.requireUser(Roles.TEACHER);
    return this.db
      .getExams()
      .filter((exam) => exam.teacherId === teacher.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getExam(examId) {
    const teacher = this.auth.requireUser(Roles.TEACHER);
    return requireOwnedExam(this.db, teacher, examId);
  }

  /** An exam is locked once any student has started it (SRS). */
  isExamLocked(examId) {
    return this.db.getSubmissions({ examId }).length > 0;
  }

  /** Adds a multiple-choice or true/false question with its points. */
  addQuestion(examId, details) {
    const exam = this.#getEditableExam(examId);
    const question = createQuestion({ ...details, id: generateId('q') });
    exam.addQuestion(question);
    this.db.saveExam(exam);
    return question;
  }

  removeQuestion(examId, questionId) {
    const exam = this.#getEditableExam(examId);
    exam.removeQuestion(questionId);
    this.db.saveExam(exam);
  }

  /** Makes the exam visible to students. */
  publishExam(examId) {
    const exam = this.getExam(examId);
    exam.publish();
    this.db.saveExam(exam);
    return exam;
  }

  #getEditableExam(examId) {
    const exam = this.getExam(examId);
    if (this.isExamLocked(examId)) {
      throw new BusinessRuleError('Students have already started this exam, so its questions can no longer be changed.');
    }
    return exam;
  }
}
