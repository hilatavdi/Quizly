/**
 * Error types used across the application.
 * Views show the message of any QuizlyError directly to the user.
 */
export class QuizlyError extends Error {
  constructor(message) {
    super(message);
    this.name = new.target.name;
  }
}

/** Invalid input, e.g. an empty field or a malformed ID number. */
export class ValidationError extends QuizlyError {}

/** The current user is not allowed to perform the action. */
export class AccessError extends QuizlyError {}

/** The action breaks one of the system rules defined in the SRS. */
export class BusinessRuleError extends QuizlyError {}
