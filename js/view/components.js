import { el } from '../utils/dom.js';
import { QuizlyError } from '../utils/errors.js';
import { Roles } from '../model/User.js';

export function renderHeader(user, onLogout) {
  return el('header', { class: 'app-header' },
    el('div', { class: 'brand' },
      el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'Q'),
      el('span', { class: 'brand-name' }, 'Quizly')),
    user && el('div', { class: 'header-user' },
      el('span', { class: 'user-name' }, user.fullName),
      el('span', { class: `badge badge-${user.role}` }, user.role === Roles.TEACHER ? 'Teacher' : 'Student'),
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: onLogout }, 'Log out')));
}

export function alertBox(message, type = 'error') {
  return el('div', { class: `alert alert-${type}`, role: type === 'error' ? 'alert' : 'status' }, message);
}

/** Replaces the content of a message area with a single alert. */
export function showMessage(container, message, type = 'error') {
  container.replaceChildren(alertBox(message, type));
}

/** User-facing text for an error. Unexpected errors are logged, not shown. */
export function errorMessage(error) {
  if (error instanceof QuizlyError) return error.message;
  console.error(error);
  return 'Something went wrong. Please try again.';
}

export function field(label, control, hint) {
  return el('label', { class: 'field' },
    el('span', { class: 'field-label' }, label),
    control,
    hint && el('span', { class: 'field-hint' }, hint));
}

export function statCard(label, value, note) {
  return el('div', { class: 'stat-card' },
    el('span', { class: 'stat-label' }, label),
    el('span', { class: 'stat-value' }, value),
    note && el('span', { class: 'stat-note' }, note));
}

export function emptyState(text) {
  return el('p', { class: 'empty-state' }, text);
}
