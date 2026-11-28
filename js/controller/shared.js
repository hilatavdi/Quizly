import { ValidationError, AccessError } from '../utils/errors.js';

/** Returns the exam if it exists and belongs to the given teacher. */
export function requireOwnedExam(db, teacher, examId) {
  const exam = db.findExamById(examId);
  if (!exam) {
    throw new ValidationError('Exam not found.');
  }
  if (exam.teacherId !== teacher.id) {
    throw new AccessError('You can only manage your own exams.');
  }
  return exam;
}

/**
 * If the student's time ran out, submits the exam automatically
 * with the answers saved so far.
 * @returns {boolean} whether the submission was finalized now
 */
export function finalizeIfExpired(db, exam, submission, now) {
  if (!submission.isExpired(exam, now)) return false;
  submission.submit(exam, now);
  db.saveSubmission(submission);
  return true;
}
