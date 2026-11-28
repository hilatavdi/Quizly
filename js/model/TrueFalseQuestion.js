import { Question, QuestionTypes } from './Question.js';
import { ValidationError } from '../utils/errors.js';

/** A statement the student marks as true or false. */
export class TrueFalseQuestion extends Question {
  constructor({ id, text, points, correctAnswer }) {
    super({ id, text, points });

    if (typeof correctAnswer !== 'boolean') {
      throw new ValidationError('Please choose the correct answer (true or false).');
    }
    this.correctAnswer = correctAnswer;
  }

  get type() {
    return QuestionTypes.TRUE_FALSE;
  }

  isValidAnswer(value) {
    return typeof value === 'boolean';
  }

  isCorrect(value) {
    return value === this.correctAnswer;
  }

  toJSON() {
    return { ...super.toJSON(), correctAnswer: this.correctAnswer };
  }
}
