import { User, Roles } from './User.js';

/** A teacher / lecturer: creates exams and follows class results. */
export class Teacher extends User {
  get role() {
    return Roles.TEACHER;
  }

  canCreateExams() {
    return true;
  }
}
