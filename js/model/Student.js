import { User, Roles } from './User.js';

/** A student: takes exams and sees only their own grades. */
export class Student extends User {
  get role() {
    return Roles.STUDENT;
  }

  canTakeExams() {
    return true;
  }
}
