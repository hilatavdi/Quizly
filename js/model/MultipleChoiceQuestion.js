import { Question, QuestionTypes } from './Question.js';
import { ValidationError } from '../utils/errors.js';

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

/**
 * A question with several answers, exactly one of them correct.
 * Answers are stored by their original index, so shuffling the display
 * order for each student never changes how the answer is graded.
 */
export class MultipleChoiceQuestion extends Question {
  constructor({ id, text, points, options, correctIndex }) {
    super({ id, text, points });

    const cleanOptions = (options ?? []).map((option) => String(option ?? '').trim());
    if (cleanOptions.some((option) => !option)) {
      throw new ValidationError('Answers cannot be empty.');
    }
    if (cleanOptions.length < MIN_OPTIONS || cleanOptions.length > MAX_OPTIONS) {
      throw new ValidationError(`A multiple-choice question needs ${MIN_OPTIONS} to ${MAX_OPTIONS} answers.`);
    }
    if (new Set(cleanOptions).size !== cleanOptions.length) {
      throw new ValidationError('Each answer must be different.');
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= cleanOptions.length) {
      throw new ValidationError('Please mark the correct answer.');
    }

    this.options = cleanOptions;
    this.correctIndex = correctIndex;
  }

  get type() {
    return QuestionTypes.MULTIPLE_CHOICE;
  }

  isValidAnswer(optionIndex) {
    return Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < this.options.length;
  }

  isCorrect(optionIndex) {
    return optionIndex === this.correctIndex;
  }

  toJSON() {
    return { ...super.toJSON(), options: [...this.options], correctIndex: this.correctIndex };
  }
}
