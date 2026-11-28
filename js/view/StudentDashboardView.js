import { el, appendChildren } from '../utils/dom.js';
import { formatCountdown, formatDateTime, formatNumber } from '../utils/format.js';
import {
  renderHeader, alertBox, errorMessage, emptyState,
} from './components.js';

/** The student's area: exams to take, exams in progress and past grades. */
export class StudentDashboardView {
  constructor({ auth, examExecution, onLogout, navigate }) {
    this.auth = auth;
    this.examExecution = examExecution;
    this.onLogout = onLogout;
    this.navigate = navigate;
  }

  render(root) {
    const main = el('main', { class: 'page' });
    root.replaceChildren(renderHeader(this.auth.getCurrentUser(), this.onLogout), main);

    let groups;
    try {
      groups = this.examExecution.getStudentExams();
    } catch (error) {
      main.append(alertBox(errorMessage(error)));
      return;
    }

    appendChildren(main,
      el('div', { class: 'page-heading' },
        el('h1', {}, 'My exams'),
        el('p', { class: 'muted' }, 'Exams you need to take, and the grades you received.')),

      groups.inProgress.length > 0 && el('section', { class: 'card card-highlight' },
        el('h2', {}, 'In progress'),
        el('div', { class: 'exam-cards' }, groups.inProgress.map((item) => this.#examCard(item, {
          label: 'Resume exam',
          note: `${formatCountdown(item.submission.getRemainingMs(item.exam))} left`,
          onClick: () => this.navigate(`#/exam/${item.exam.id}`),
        })))),

      el('section', { class: 'card' },
        el('h2', {}, 'Exams to take'),
        groups.available.length
          ? el('div', { class: 'exam-cards' }, groups.available.map((item) => this.#examCard(item, {
            label: 'Start exam',
            note: `Due ${formatDateTime(item.exam.deadline)}`,
            onClick: () => this.#confirmStart(item.exam),
          })))
          : emptyState('You have no exams to take right now.')),

      el('section', { class: 'card' },
        el('h2', {}, 'My grades'),
        groups.completed.length
          ? el('div', { class: 'table-wrap' }, el('table', { class: 'table' },
            el('thead', {}, el('tr', {}, ['Exam', 'Submitted', 'Points', 'Grade'].map((h) => el('th', { scope: 'col' }, h)))),
            el('tbody', {}, groups.completed.map(({ exam, submission }) => el('tr', {},
              el('td', {}, exam.title),
              el('td', {}, formatDateTime(submission.submittedAt)),
              el('td', {}, `${formatNumber(submission.score)} / ${formatNumber(exam.totalPoints)}`),
              el('td', {}, el('strong', {}, formatNumber(submission.grade))))))))
          : emptyState('You have not submitted any exams yet.')),

      groups.missed.length > 0 && el('section', { class: 'card' },
        el('h2', {}, 'Missed'),
        el('ul', { class: 'plain-list' }, groups.missed.map(({ exam }) => el('li', {},
          el('strong', {}, exam.title),
          el('span', { class: 'muted' }, ` · deadline passed on ${formatDateTime(exam.deadline)}`))))),
    );
  }

  #examCard({ exam, teacherName }, { label, note, onClick }) {
    return el('article', { class: 'exam-card' },
      el('h3', {}, exam.title),
      teacherName && el('p', { class: 'muted' }, teacherName),
      el('ul', { class: 'exam-card-meta' },
        el('li', {}, `${exam.questions.length} questions`),
        el('li', {}, `${exam.timeLimitMinutes} minutes`),
        el('li', {}, note)),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: onClick }, label));
  }

  #confirmStart(exam) {
    const ok = window.confirm(
      `"${exam.title}" has ${exam.questions.length} questions and a ${exam.timeLimitMinutes}-minute time limit.\n\n`
      + 'The timer starts as soon as you begin, and you can submit only once. Start now?',
    );
    if (ok) this.navigate(`#/exam/${exam.id}`);
  }
}
