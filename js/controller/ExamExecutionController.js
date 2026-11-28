import { Roles } from '../model/User.js';
import { QuestionTypes } from '../model/Question.js';
import { ExamSubmission } from '../model/ExamSubmission.js';
import { generateId } from '../utils/crypto.js';
import { shuffle } from '../utils/shuffle.js';
import { ValidationError, BusinessRuleError } from '../utils/errors.js';
import { finalizeIfExpired } from './shared.js';

/**
 * Running an exam for a student (startExam() / submitExam() in the architecture).
 * See sequence diagram "Use Case 2: Student Takes and Submits Exam".
 */
export class ExamExecutionController {
  constructor(db, auth, { clock = () => Date.now(), random = Math.random } = {}) {
    this.db = db;
    this.auth = auth;
    this.clock = clock;
    this.random = random;
  }

  /**
   * The student's exams, grouped by state:
   * available (can start), inProgress (can resume), completed, missed (deadline passed).
   */
  getStudentExams() {
    const student = this.auth.requireUser(Roles.STUDENT);
    const now = this.clock();
    const groups = { available: [], inProgress: [], completed: [], missed: [] };

    for (const exam of this.db.getExams().filter((e) => e.isPublished())) {
      const submission = this.db.findSubmission(exam.id, student.id);
      if (submission) finalizeIfExpired(this.db, exam, submission, now);

      const item = { exam, submission, teacherName: this.db.findUserById(exam.teacherId)?.fullName ?? '' };
      if (submission?.isSubmitted()) groups.completed.push(item);
      else if (submission) groups.inProgress.push(item);
      else if (exam.isPastDeadline(now)) groups.missed.push(item);
      else groups.available.push(item);
    }

    groups.available.sort((a, b) => a.exam.deadline.localeCompare(b.exam.deadline));
    groups.completed.sort((a, b) => b.submission.submittedAt.localeCompare(a.submission.submittedAt));
    return groups;
  }

  /**
   * Starts the exam, or resumes it after a disconnection.
   * A new attempt gets its own random order of questions and answers.
   * @returns {{ exam, submission, autoSubmitted: boolean }}
   */
  startExam(examId) {
    const student = this.auth.requireUser(Roles.STUDENT);
    const now = this.clock();
    const exam = this.db.findExamById(examId);
    if (!exam || !exam.isPublished()) {
      throw new ValidationError('Exam not found.');
    }

    const existing = this.db.findSubmission(examId, student.id);
    if (existing?.isSubmitted()) {
      throw new BusinessRuleError('You have already submitted this exam. Each exam can only be taken once.');
    }
    if (existing) {
      const autoSubmitted = finalizeIfExpired(this.db, exam, existing, now);
      return { exam, submission: existing, autoSubmitted };
    }

    if (exam.isPastDeadline(now)) {
      throw new BusinessRuleError('The deadline for this exam has passed.');
    }

    const optionOrders = {};
    for (const question of exam.questions) {
      if (question.type === QuestionTypes.MULTIPLE_CHOICE) {
        optionOrders[question.id] = shuffle(question.options.map((_, index) => index), this.random);
      }
    }

    const submission = new ExamSubmission({
      id: generateId('sub'),
      examId,
      studentId: student.id,
      questionOrder: shuffle(exam.questions.map((q) => q.id), this.random),
      optionOrders,
      startedAt: new Date(now).toISOString(),
    });
    this.db.saveSubmission(submission);
    return { exam, submission, autoSubmitted: false };
  }

  /** Saves one answer immediately, so nothing is lost if the connection drops. */
  saveAnswer(examId, questionId, answer) {
    const { exam, submission } = this.#getOpenAttempt(examId);
    const question = exam.getQuestion(questionId);
    if (!question) {
      throw new ValidationError('Question not found.');
    }
    if (!question.isValidAnswer(answer)) {
      throw new ValidationError('Invalid answer.');
    }
    submission.setAnswer(questionId, answer);
    this.db.saveSubmission(submission);
  }

  /** Submits the exam and returns the graded submission. */
  submitExam(examId) {
    const student = this.auth.requireUser(Roles.STUDENT);
    const exam = this.db.findExamById(examId);
    const submission = exam && this.db.findSubmission(examId, student.id);
    if (!submission) {
      throw new ValidationError('You have not started this exam.');
    }
    submission.submit(exam, this.clock());
    this.db.saveSubmission(submission);
    return submission;
  }

  getRemainingMs(examId) {
    const student = this.auth.requireUser(Roles.STUDENT);
    const exam = this.db.findExamById(examId);
    const submission = exam && this.db.findSubmission(examId, student.id);
    if (!submission) return 0;
    return submission.getRemainingMs(exam, this.clock());
  }

  /** The student's own submitted result for one exam. */
  getExamResult(examId) {
    const student = this.auth.requireUser(Roles.STUDENT);
    const exam = this.db.findExamById(examId);
    const submission = exam && this.db.findSubmission(examId, student.id);
    if (!submission?.isSubmitted()) {
      throw new ValidationError('No submitted result found for this exam.');
    }
    return { exam, submission };
  }

  /** Past exams and grades of the logged-in student only. */
  getExamHistory() {
    return this.getStudentExams().completed;
  }

  #getOpenAttempt(examId) {
    const student = this.auth.requireUser(Roles.STUDENT);
    const exam = this.db.findExamById(examId);
    const submission = exam && this.db.findSubmission(examId, student.id);
    if (!submission) {
      throw new ValidationError('You have not started this exam.');
    }
    if (finalizeIfExpired(this.db, exam, submission, this.clock())) {
      throw new BusinessRuleError('Time is up. Your exam was submitted automatically with the answers you saved.');
    }
    if (submission.isSubmitted()) {
      throw new BusinessRuleError('This exam was already submitted.');
    }
    return { exam, submission };
  }
}
