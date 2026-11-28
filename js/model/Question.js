import { ValidationError } from '../utils/errors.js';

export const QuestionTypes = Object.freeze({
  MULTIPLE_CHOICE: 'multiple-choice',
  TRUE_FALSE: 'true-false',
});

/**
 * Base class for exam questions (abstract).
 * Only closed questions exist, so every question can be graded automatically.
 * New question types are added by extending this class (SRS: extensibility).
 */
export class Question {
  constructor({ id, text, points }) {
    if (new.target === Question) {
      throw new TypeError('Question is abstract. Use a concrete question type.');
    }

    const trimmedText = String(text ?? '').trim();
    if (!trimmedText) {
      throw new ValidationError('Please enter the question text.');
    }

    const numericPoints = Number(points);
    if (!Number.isFinite(numericPoints) || numericPoints <= 0) {
      throw new ValidationError('Points must be a number greater than 0.');
    }

    this.id = id;
    this.text = trimmedText;
    this.points = numericPoints;
  }

  /** @returns {string} one of QuestionTypes */
  get type() {
    throw new Error('Subclasses must implement the type getter.');
  }

  /** @returns {boolean} whether the given answer is correct */
  isCorrect(answer) { // eslint-disable-line no-unused-vars
    throw new Error('Subclasses must implement isCorrect().');
  }

  /** @returns {boolean} whether the value has the right shape for this question */
  isValidAnswer(answer) { // eslint-disable-line no-unused-vars
    throw new Error('Subclasses must implement isValidAnswer().');
  }

  toJSON() {
    return { id: this.id, type: this.type, text: this.text, points: this.points };
  }
}
