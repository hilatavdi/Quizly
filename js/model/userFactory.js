import { Roles } from './User.js';
import { Teacher } from './Teacher.js';
import { Student } from './Student.js';

/** Rebuilds the right User subclass from stored data. */
export function userFromJSON(data) {
  switch (data.role) {
    case Roles.TEACHER:
      return new Teacher(data);
    case Roles.STUDENT:
      return new Student(data);
    default:
      throw new Error(`Unknown user role: ${data.role}`);
  }
}
