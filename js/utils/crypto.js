/**
 * Hashes a password with SHA-256, salted with the user's ID number,
 * so plain-text passwords are never stored.
 */
export async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Creates a unique identifier such as "exam_3f2a...". */
export function generateId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}
