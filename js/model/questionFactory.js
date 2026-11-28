import { QuestionTypes } from './Question.js';
import { MultipleChoiceQuestion } from './MultipleChoiceQuestion.js';
import { TrueFalseQuestion } from './TrueFalseQuestion.js';
import { ValidationError } from '../utils/errors.js';

/**
 * Creates the right Question subclass for the given type.
 * Open-ended questions are not supported, because they would need
 * manual grading by the teacher (SRS).
 */
export function createQuestion(data) {
  switch (data?.type) {
    case QuestionTypes.MULTIPLE_CHOICE:
      return new MultipleChoiceQuestion(data);
    case QuestionTypes.TRUE_FALSE:
      return new TrueFalseQuestion(data);
    default:
      throw new ValidationError(
        'Only multiple-choice and true/false questions are supported. Open-ended questions are not supported.',
      );
  }
}
