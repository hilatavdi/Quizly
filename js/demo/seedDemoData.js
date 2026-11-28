import { Teacher } from '../model/Teacher.js';
import { Student } from '../model/Student.js';
import { Exam, ExamStatus } from '../model/Exam.js';
import { QuestionTypes } from '../model/Question.js';
import { ExamSubmission } from '../model/ExamSubmission.js';
import { hashPassword } from '../utils/crypto.js';

const DEMO_PASSWORD = 'demo123';
const DAY_MS = 24 * 60 * 60 * 1000;

export const DEMO_ACCOUNTS = [
  { label: 'Teacher', id: '000000018', password: DEMO_PASSWORD, name: 'Dana Levi' },
  { label: 'Student', id: '000000026', password: DEMO_PASSWORD, name: 'Yael Cohen' },
];
const SECOND_STUDENT = { id: '000000034', name: 'Omer Mizrahi' };

/**
 * Adds sample data so the app can be tried right away.
 * @returns {Promise<boolean>} false if the sample data already exists
 */
export async function seedDemoData(db, now = Date.now()) {
  const [teacherAccount, studentAccount] = DEMO_ACCOUNTS;
  if (db.findUserById(teacherAccount.id)) return false;

  const createdAt = new Date(now).toISOString();
  const user = async (Type, id, fullName) => new Type({
    id, fullName, passwordHash: await hashPassword(DEMO_PASSWORD, id), createdAt,
  });

  const teacher = await user(Teacher, teacherAccount.id, teacherAccount.name);
  db.saveUser(teacher);
  db.saveUser(await user(Student, studentAccount.id, studentAccount.name));
  db.saveUser(await user(Student, SECOND_STUDENT.id, SECOND_STUDENT.name));

  const exam = new Exam({
    id: 'exam_demo_software_engineering',
    title: 'Software Engineering – Quiz 1',
    teacherId: teacher.id,
    timeLimitMinutes: 20,
    deadline: new Date(now + 14 * DAY_MS).toISOString(),
    status: ExamStatus.PUBLISHED,
    createdAt,
    questions: [
      {
        id: 'q_demo_1',
        type: QuestionTypes.MULTIPLE_CHOICE,
        text: 'Which architectural pattern separates the data, the user interface and the control logic?',
        points: 20,
        options: ['Model-View-Controller (MVC)', 'Singleton', 'Pipe and Filter', 'Client-Server'],
        correctIndex: 0,
      },
      {
        id: 'q_demo_2',
        type: QuestionTypes.TRUE_FALSE,
        text: 'A UML sequence diagram shows how objects interact over time.',
        points: 20,
        correctAnswer: true,
      },
      {
        id: 'q_demo_3',
        type: QuestionTypes.MULTIPLE_CHOICE,
        text: 'Which document defines the functional and non-functional requirements of a system?',
        points: 20,
        options: ['SRS', 'Class diagram', 'Test plan', 'User manual'],
        correctIndex: 0,
      },
      {
        id: 'q_demo_4',
        type: QuestionTypes.TRUE_FALSE,
        text: 'Non-functional requirements describe what the system does, rather than how well it does it.',
        points: 20,
        correctAnswer: false,
      },
      {
        id: 'q_demo_5',
        type: QuestionTypes.MULTIPLE_CHOICE,
        text: 'Which UML relationship represents inheritance?',
        points: 20,
        options: ['Generalization', 'Association', 'Dependency', 'Aggregation'],
        correctIndex: 0,
      },
    ],
  });
  db.saveExam(exam);

  // One student has already taken the exam, so the teacher's statistics are not empty.
  const startedAt = now - DAY_MS;
  const submission = new ExamSubmission({
    id: 'sub_demo_1',
    examId: exam.id,
    studentId: SECOND_STUDENT.id,
    questionOrder: exam.questions.map((q) => q.id),
    answers: { q_demo_1: 0, q_demo_2: true, q_demo_3: 1, q_demo_4: false, q_demo_5: 0 },
    startedAt: new Date(startedAt).toISOString(),
  });
  submission.submit(exam, startedAt + 12 * 60 * 1000);
  db.saveSubmission(submission);

  return true;
}
