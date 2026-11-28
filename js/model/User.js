export const Roles = Object.freeze({
  TEACHER: 'teacher',
  STUDENT: 'student',
});

/**
 * Base class for every system user (abstract).
 * Each user type exposes only the actions relevant to it (SRS: role-based options).
 */
export class User {
  constructor({ id, fullName, passwordHash, createdAt = new Date().toISOString() }) {
    if (new.target === User) {
      throw new TypeError('User is abstract. Create a Teacher or a Student instead.');
    }
    this.id = id;
    this.fullName = fullName;
    this.passwordHash = passwordHash;
    this.createdAt = createdAt;
  }

  /** @returns {'teacher' | 'student'} */
  get role() {
    throw new Error('Subclasses must implement the role getter.');
  }

  canCreateExams() {
    return false;
  }

  canTakeExams() {
    return false;
  }

  toJSON() {
    return {
      id: this.id,
      fullName: this.fullName,
      passwordHash: this.passwordHash,
      role: this.role,
      createdAt: this.createdAt,
    };
  }
}
