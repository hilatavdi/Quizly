import { BusinessRuleError } from '../utils/errors.js';

/**
 * One student's attempt at one exam.
 * Stores the student's personal question and answer order, the saved answers
 * and, after submission, the final grade.
 */
export class ExamSubmission {
  constructor({
    id,
    examId,
    studentId,
    questionOrder,
    optionOrders = {},
    answers = {},
    startedAt,
    submittedAt = null,
    score = null,
    grade = null,
  }) {
    this.id = id;
    this.examId = examId;
    this.studentId = studentId;
    this.questionOrder = [...questionOrder];
    this.optionOrders = { ...optionOrders };
    this.answers = { ...answers };
    this.startedAt = startedAt;
    this.submittedAt = submittedAt;
    this.score = score;
    this.grade = grade;
  }

  isSubmitted() {
    return this.submittedAt !== null;
  }

  /** The time limit counts from the moment the student opened the exam. */
  getEndTime(exam) {
    return new Date(this.startedAt).getTime() + exam.timeLimitMs;
  }

  getRemainingMs(exam, now = Date.now()) {
    return Math.max(0, this.getEndTime(exam) - now);
  }

  isExpired(exam, now = Date.now()) {
    return !this.isSubmitted() && now >= this.getEndTime(exam);
  }

  getAnsweredCount() {
    return Object.keys(this.answers).length;
  }

  setAnswer(questionId, value) {
    if (this.isSubmitted()) {
      throw new BusinessRuleError('This exam was already submitted, so answers can no longer be changed.');
    }
    this.answers[questionId] = value;
  }

  /** Grade = points earned / total points * 100, rounded to one decimal. */
  calculateFinalGrade(exam) {
    const score = exam.questions.reduce(
      (sum, question) => sum + (question.isCorrect(this.answers[question.id]) ? question.points : 0),
      0,
    );
    const totalPoints = exam.totalPoints;
    const grade = totalPoints ? Math.round((score / totalPoints) * 1000) / 10 : 0;
    return { score, totalPoints, grade };
  }

  submit(exam, now = Date.now()) {
    if (this.isSubmitted()) {
      throw new BusinessRuleError('You have already submitted this exam. Each exam can only be taken once.');
    }
    const { score, grade } = this.calculateFinalGrade(exam);
    this.score = score;
    this.grade = grade;
    this.submittedAt = new Date(now).toISOString();
  }

  toJSON() {
    return {
      id: this.id,
      examId: this.examId,
      studentId: this.studentId,
      questionOrder: [...this.questionOrder],
      optionOrders: { ...this.optionOrders },
      answers: { ...this.answers },
      startedAt: this.startedAt,
      submittedAt: this.submittedAt,
      score: this.score,
      grade: this.grade,
    };
  }
}
