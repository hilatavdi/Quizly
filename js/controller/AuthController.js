import { Roles } from '../model/User.js';
import { Teacher } from '../model/Teacher.js';
import { Student } from '../model/Student.js';
import { hashPassword } from '../utils/crypto.js';
import { isValidIsraeliId } from '../utils/validation.js';
import { ValidationError, AccessError } from '../utils/errors.js';

export const MIN_PASSWORD_LENGTH = 6;

/** Registration, login and logout (login() / logout() in the architecture). */
export class AuthController {
  constructor(db) {
    this.db = db;
  }

  /**
   * Registers a new user with full name, ID number and user type (SRS).
   * A password is also required, so only the account owner can log in.
   */
  async register({ fullName, id, role, password }) {
    const name = String(fullName ?? '').trim().replace(/\s+/g, ' ');
    if (!name.includes(' ')) {
      throw new ValidationError('Please enter your full name (first and last name).');
    }

    const idNumber = String(id ?? '').trim();
    if (!isValidIsraeliId(idNumber)) {
      throw new ValidationError('Please enter a valid 9-digit ID number.');
    }

    if (role !== Roles.TEACHER && role !== Roles.STUDENT) {
      throw new ValidationError('Please choose a user type: teacher or student.');
    }

    if (String(password ?? '').length < MIN_PASSWORD_LENGTH) {
      throw new ValidationError(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }

    if (this.db.findUserById(idNumber)) {
      throw new ValidationError('A user with this ID number already exists.');
    }

    const passwordHash = await hashPassword(password, idNumber);
    const UserType = role === Roles.TEACHER ? Teacher : Student;
    const user = new UserType({ id: idNumber, fullName: name, passwordHash });

    this.db.saveUser(user);
    this.db.setSessionUserId(user.id);
    return user;
  }

  async login(id, password) {
    const idNumber = String(id ?? '').trim();
    const user = this.db.findUserById(idNumber);
    const passwordHash = await hashPassword(String(password ?? ''), idNumber);

    if (!user || user.passwordHash !== passwordHash) {
      throw new ValidationError('Incorrect ID number or password.');
    }

    this.db.setSessionUserId(user.id);
    return user;
  }

  logout() {
    this.db.clearSession();
  }

  getCurrentUser() {
    const userId = this.db.getSessionUserId();
    return userId ? this.db.findUserById(userId) : null;
  }

  /**
   * Returns the logged-in user, optionally requiring a specific user type.
   * Every controller action goes through this check.
   */
  requireUser(role) {
    const user = this.getCurrentUser();
    if (!user) {
      throw new AccessError('Please log in first.');
    }
    if (role && user.role !== role) {
      throw new AccessError('This action is not available for your user type.');
    }
    return user;
  }
}
