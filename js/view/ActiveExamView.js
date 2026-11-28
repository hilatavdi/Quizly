import { el } from '../utils/dom.js';
import { QuestionTypes } from '../model/Question.js';
import { formatCountdown, formatNumber } from '../utils/format.js';
import { renderHeader, alertBox, errorMessage } from './components.js';

const WARNING_THRESHOLD_MS = 5 * 60 * 1000;

/**
 * The exam screen: questions in the student's personal random order,
 * a countdown timer, automatic saving of every answer, and the final grade.
 */
export class ActiveExamView {
  constructor({ auth, examExecution, examId, onLogout, navigate }) {
    this.auth = auth;
    this.examExecution = examExecution;
    this.examId = examId;
    this.onLogout = onLogout;
    this.navigate = navigate;
    this.timer = null;
  }

  render(root) {
    this.root = root;
    let attempt;
    try {
      attempt = this.examExecution.startExam(this.examId);
    } catch (error) {
      this.#renderShell(
        alertBox(errorMessage(error)),
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => this.navigate('#/') }, 'Back to my exams'),
      );
      return;
    }

    const { exam, submission, autoSubmitted } = attempt;
    if (submission.isSubmitted()) {
      this.#renderResult(exam, submission, autoSubmitted);
      return;
    }
    this.#renderExam(exam, submission);
  }

  destroy() {
    clearInterval(this.timer);
  }

  #renderShell(...content) {
    this.root.replaceChildren(
      renderHeader(this.auth.getCurrentUser(), this.onLogout),
      el('main', { class: 'page page-narrow' }, ...content),
    );
  }

  #renderExam(exam, submission) {
    const answers = { ...submission.answers };
    const total = exam.questions.length;

    const timerEl = el('span', { class: 'timer', role: 'timer', 'aria-live': 'off' });
    const progressEl = el('span', { class: 'muted' });
    const saveStatus = el('span', { class: 'save-status', 'aria-live': 'polite' }, 'Answers are saved automatically');
    const messages = el('div', { class: 'messages', 'aria-live': 'assertive' });

    const updateProgress = () => {
      progressEl.textContent = `${Object.keys(answers).length} of ${total} answered`;
    };

    const onAnswer = (questionId, value) => {
      try {
        this.examExecution.saveAnswer(exam.id, questionId, value);
        answers[questionId] = value;
        updateProgress();
        saveStatus.textContent = 'All answers saved';
        saveStatus.classList.add('save-status-ok');
      } catch (error) {
        this.#handleClosedAttempt(exam, error, messages);
      }
    };

    const questionCards = submission.questionOrder.map((questionId, index) => {
      const question = exam.getQuestion(questionId);
      if (!question) return null;
      const name = `answer-${question.id}`;

      const choices = question.type === QuestionTypes.MULTIPLE_CHOICE
        ? (submission.optionOrders[question.id] ?? question.options.map((_, i) => i)).map((optionIndex) => ({
          label: question.options[optionIndex], value: optionIndex,
        }))
        : [{ label: 'True', value: true }, { label: 'False', value: false }];

      return el('fieldset', { class: 'card exam-question' },
        el('legend', { class: 'exam-question-head' },
          el('span', { class: 'question-number' }, `Question ${index + 1} of ${total}`),
          el('span', { class: 'badge badge-info' }, `${formatNumber(question.points)} pts`)),
        el('p', { class: 'question-text' }, question.text),
        el('div', { class: 'exam-choices' }, choices.map((choice) => el('label', { class: 'exam-choice' },
          el('input', {
            type: 'radio',
            name,
            checked: answers[question.id] === choice.value,
            onchange: () => onAnswer(question.id, choice.value),
          }),
          el('span', {}, choice.label)))));
    });

    const submitButton = el('button', {
      class: 'btn btn-primary btn-lg',
      type: 'button',
      onclick: () => {
        const unanswered = total - Object.keys(answers).length;
        const warning = unanswered > 0
          ? `You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}. `
          : '';
        if (!window.confirm(`${warning}Submit the exam now? You will not be able to change your answers.`)) return;
        this.#submit(exam, false, messages);
      },
    }, 'Submit exam');

    this.root.replaceChildren(
      renderHeader(this.auth.getCurrentUser(), this.onLogout),
      el('div', { class: 'exam-bar' },
        el('div', { class: 'exam-bar-inner' },
          el('div', {}, el('strong', { class: 'exam-bar-title' }, exam.title), progressEl),
          el('div', { class: 'exam-bar-right' }, saveStatus, timerEl))),
      el('main', { class: 'page page-narrow' },
        messages,
        questionCards,
        el('div', { class: 'exam-footer' },
          el('button', {
            class: 'btn btn-ghost',
            type: 'button',
            onclick: () => this.navigate('#/'),
          }, 'Save and exit'),
          submitButton),
        el('p', { class: 'muted exam-footnote' },
          'If you leave or lose your connection, your answers stay saved and you can resume. The timer keeps running.')),
    );

    updateProgress();
    const tick = () => {
      const remaining = this.examExecution.getRemainingMs(exam.id);
      timerEl.textContent = formatCountdown(remaining);
      timerEl.classList.toggle('timer-warning', remaining <= WARNING_THRESHOLD_MS);
      if (remaining <= 0) this.#submit(exam, true, messages);
    };
    tick();
    this.timer = setInterval(tick, 1000);
  }

  #submit(exam, autoSubmitted, messages) {
    clearInterval(this.timer);
    try {
      const submission = this.examExecution.submitExam(exam.id);
      this.#renderResult(exam, submission, autoSubmitted);
    } catch (error) {
      this.#handleClosedAttempt(exam, error, messages);
    }
  }

  /** If the attempt was already closed (e.g. time ran out), show the result instead of an error. */
  #handleClosedAttempt(exam, error, messages) {
    try {
      const { submission } = this.examExecution.getExamResult(exam.id);
      clearInterval(this.timer);
      this.#renderResult(exam, submission, true);
    } catch {
      messages.replaceChildren(alertBox(errorMessage(error)));
    }
  }

  #renderResult(exam, submission, autoSubmitted) {
    clearInterval(this.timer);
    this.#renderShell(el('section', { class: 'card result-card' },
      el('div', { class: 'result-icon', 'aria-hidden': 'true' }, '✓'),
      el('h1', {}, 'Exam submitted'),
      el('p', { class: 'muted' }, exam.title),
      autoSubmitted && alertBox('Time ran out, so your exam was submitted automatically with the answers you saved.', 'info'),
      el('div', { class: 'result-grade' },
        el('span', { class: 'result-grade-value' }, formatNumber(submission.grade)),
        el('span', { class: 'result-grade-label' }, 'Your grade')),
      el('p', {}, `${formatNumber(submission.score)} of ${formatNumber(exam.totalPoints)} points`),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: () => this.navigate('#/') }, 'Back to my exams')));
  }
}
