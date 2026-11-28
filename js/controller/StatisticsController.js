import { Roles } from '../model/User.js';
import { requireOwnedExam, finalizeIfExpired } from './shared.js';

/**
 * Class results for the teacher (calculateClassAverage() / generateItemAnalysis()
 * in the architecture). See sequence diagram "Use Case 3: Teacher Views Exam Statistics".
 * Only the teacher who owns the exam can see its results.
 */
export class StatisticsController {
  constructor(db, auth, clock = () => Date.now()) {
    this.db = db;
    this.auth = auth;
    this.clock = clock;
  }

  getExamStatistics(examId) {
    const teacher = this.auth.requireUser(Roles.TEACHER);
    const exam = requireOwnedExam(this.db, teacher, examId);
    const submissions = this.#loadSubmissions(exam);
    const submitted = submissions.filter((s) => s.isSubmitted());

    const grades = submitted
      .map((s) => ({
        studentId: s.studentId,
        studentName: this.db.findUserById(s.studentId)?.fullName ?? 'Unknown student',
        score: s.score,
        grade: s.grade,
        submittedAt: s.submittedAt,
      }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));

    return {
      exam,
      grades,
      submittedCount: submitted.length,
      classAverage: exam.calculateClassAverage(submissions),
      itemAnalysis: exam.generateItemAnalysis(submissions),
    };
  }

  /** Students who are taking the exam right now. */
  getActiveExamTakers(examId) {
    const teacher = this.auth.requireUser(Roles.TEACHER);
    const exam = requireOwnedExam(this.db, teacher, examId);
    const now = this.clock();

    return this.#loadSubmissions(exam)
      .filter((s) => !s.isSubmitted())
      .map((s) => ({
        studentId: s.studentId,
        studentName: this.db.findUserById(s.studentId)?.fullName ?? 'Unknown student',
        startedAt: s.startedAt,
        answeredCount: s.getAnsweredCount(),
        remainingMs: s.getRemainingMs(exam, now),
      }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }

  /** Loads the exam's submissions, auto-submitting any whose time ran out. */
  #loadSubmissions(exam) {
    const now = this.clock();
    const submissions = this.db.getSubmissions({ examId: exam.id });
    submissions.forEach((s) => finalizeIfExpired(this.db, exam, s, now));
    return submissions;
  }
}
