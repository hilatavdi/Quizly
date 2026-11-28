import { Question } from './Question.js';
import { createQuestion } from './questionFactory.js';
import { ValidationError, BusinessRuleError } from '../utils/errors.js';

export const ExamStatus = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
});

export const MAX_TIME_LIMIT_MINUTES = 600;

/**
 * An exam created by a teacher.
 * Holds its questions and computes class-level statistics from submissions.
 */
export class Exam {
  constructor({
    id,
    title,
    teacherId,
    timeLimitMinutes,
    deadline,
    questions = [],
    status = ExamStatus.DRAFT,
    createdAt = new Date().toISOString(),
  }) {
    const cleanTitle = String(title ?? '').trim();
    if (!cleanTitle) {
      throw new ValidationError('Please enter an exam title.');
    }

    const minutes = Number(timeLimitMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_TIME_LIMIT_MINUTES) {
      throw new ValidationError(`The time limit must be a whole number between 1 and ${MAX_TIME_LIMIT_MINUTES} minutes.`);
    }

    const deadlineDate = new Date(deadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      throw new ValidationError('Please choose a valid deadline.');
    }

    this.id = id;
    this.title = cleanTitle;
    this.teacherId = teacherId;
    this.timeLimitMinutes = minutes;
    this.deadline = deadlineDate.toISOString();
    this.questions = questions.map((q) => (q instanceof Question ? q : createQuestion(q)));
    this.status = status;
    this.createdAt = createdAt;
  }

  get totalPoints() {
    return this.questions.reduce((sum, q) => sum + q.points, 0);
  }

  get timeLimitMs() {
    return this.timeLimitMinutes * 60 * 1000;
  }

  isPublished() {
    return this.status === ExamStatus.PUBLISHED;
  }

  /** Students cannot enter the exam after the deadline (SRS). */
  isPastDeadline(now = Date.now()) {
    return now > new Date(this.deadline).getTime();
  }

  getQuestion(questionId) {
    return this.questions.find((q) => q.id === questionId) ?? null;
  }

  addQuestion(question) {
    this.questions.push(question);
  }

  removeQuestion(questionId) {
    const index = this.questions.findIndex((q) => q.id === questionId);
    if (index === -1) {
      throw new ValidationError('Question not found.');
    }
    this.questions.splice(index, 1);
  }

  publish() {
    if (this.questions.length === 0) {
      throw new BusinessRuleError('Add at least one question before publishing the exam.');
    }
    this.status = ExamStatus.PUBLISHED;
  }

  /**
   * Average grade of all submitted attempts, rounded to one decimal.
   * @returns {number | null} null when nobody has submitted yet
   */
  calculateClassAverage(submissions) {
    const graded = submissions.filter((s) => s.isSubmitted());
    if (graded.length === 0) return null;
    const total = graded.reduce((sum, s) => sum + s.grade, 0);
    return Math.round((total / graded.length) * 10) / 10;
  }

  /**
   * For each question: how many students answered correctly and how many did not.
   * An unanswered question counts as incorrect.
   */
  generateItemAnalysis(submissions) {
    const graded = submissions.filter((s) => s.isSubmitted());
    return this.questions.map((question, index) => {
      const correct = graded.filter((s) => question.isCorrect(s.answers[question.id])).length;
      const incorrect = graded.length - correct;
      return {
        questionId: question.id,
        number: index + 1,
        text: question.text,
        correct,
        incorrect,
        successRate: graded.length ? Math.round((correct / graded.length) * 100) : null,
      };
    });
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      teacherId: this.teacherId,
      timeLimitMinutes: this.timeLimitMinutes,
      deadline: this.deadline,
      questions: this.questions.map((q) => q.toJSON()),
      status: this.status,
      createdAt: this.createdAt,
    };
  }
}
