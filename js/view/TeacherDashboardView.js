import { el, appendChildren, setChildren } from '../utils/dom.js';
import { QuestionTypes } from '../model/Question.js';
import { MAX_OPTIONS } from '../model/MultipleChoiceQuestion.js';
import { MAX_TIME_LIMIT_MINUTES } from '../model/Exam.js';
import {
  formatCountdown, formatDateTime, formatNumber, maskId, toDateTimeLocalValue,
} from '../utils/format.js';
import {
  renderHeader, field, alertBox, showMessage, errorMessage, statCard, emptyState,
} from './components.js';

const RESULTS_REFRESH_MS = 5000;
const DEFAULT_OPTION_INPUTS = 4;

/**
 * The teacher's area: create exams, add questions, publish,
 * and follow results (live takers, grades, class average, item analysis).
 */
export class TeacherDashboardView {
  constructor({ auth, examManagement, statistics, onLogout }) {
    this.auth = auth;
    this.examManagement = examManagement;
    this.statistics = statistics;
    this.onLogout = onLogout;

    this.selectedExamId = null;
    this.tab = 'questions';
    this.flash = null;
    this.refreshTimer = null;
    this.onStorage = () => this.refreshResults?.();
  }

  render(root) {
    this.root = root;
    window.addEventListener('storage', this.onStorage);
    this.#renderPage();
  }

  destroy() {
    clearInterval(this.refreshTimer);
    window.removeEventListener('storage', this.onStorage);
  }

  #renderPage() {
    clearInterval(this.refreshTimer);
    this.refreshTimer = null;
    this.refreshResults = null;

    const main = el('main', { class: 'page' });
    this.root.replaceChildren(renderHeader(this.auth.getCurrentUser(), this.onLogout), main);

    if (this.selectedExamId) this.#renderExamDetail(main);
    else this.#renderExamList(main);
  }

  #openExam(examId, tab = 'questions') {
    this.selectedExamId = examId;
    this.tab = tab;
    this.#renderPage();
  }

  #takeFlash() {
    const flash = this.flash;
    this.flash = null;
    return flash ? alertBox(flash, 'success') : null;
  }

  // ---------- Exam list ----------

  #renderExamList(main) {
    const exams = this.examManagement.getMyExams();
    const messages = el('div', { class: 'messages', 'aria-live': 'polite' }, this.#takeFlash());

    appendChildren(main,
      el('div', { class: 'page-heading' },
        el('h1', {}, 'My exams'),
        el('p', { class: 'muted' }, 'Create exams, add questions and follow your class results.')),
      messages,
      this.#createExamForm(messages),
      el('section', { class: 'card' },
        el('h2', {}, 'All exams'),
        exams.length ? this.#examsTable(exams) : emptyState('You have not created any exams yet.')),
    );
  }

  #createExamForm(messages) {
    const defaultDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    defaultDeadline.setHours(23, 59, 0, 0);

    const title = el('input', { name: 'title', required: true, placeholder: 'e.g. Data Structures – Midterm' });
    const timeLimit = el('input', {
      name: 'timeLimit', type: 'number', min: '1', max: String(MAX_TIME_LIMIT_MINUTES), step: '1', value: '60', required: true,
    });
    const deadline = el('input', {
      name: 'deadline', type: 'datetime-local', required: true, value: toDateTimeLocalValue(defaultDeadline),
    });

    return el('section', { class: 'card' },
      el('h2', {}, 'Create a new exam'),
      el('form', {
        class: 'form form-grid',
        onsubmit: (event) => {
          event.preventDefault();
          try {
            const exam = this.examManagement.createExam({
              title: title.value,
              timeLimitMinutes: Number(timeLimit.value),
              deadline: new Date(deadline.value).toISOString(),
            });
            this.flash = 'Exam created. Now add its questions.';
            this.#openExam(exam.id);
          } catch (error) {
            showMessage(messages, errorMessage(error));
          }
        },
      },
      field('Exam title', title),
      field('Time limit (minutes)', timeLimit, 'Counted from the moment a student opens the exam'),
      field('Deadline', deadline, 'Students cannot start the exam after this time'),
      el('div', { class: 'form-actions' },
        el('button', { class: 'btn btn-primary', type: 'submit' }, 'Create exam'))));
  }

  #examsTable(exams) {
    return el('div', { class: 'table-wrap' },
      el('table', { class: 'table' },
        el('thead', {}, el('tr', {},
          ['Exam', 'Status', 'Questions', 'Time limit', 'Deadline', ''].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, exams.map((exam) => el('tr', {},
          el('td', {}, el('strong', {}, exam.title)),
          el('td', {}, this.#statusBadges(exam)),
          el('td', {}, `${exam.questions.length} (${formatNumber(exam.totalPoints)} pts)`),
          el('td', {}, `${exam.timeLimitMinutes} min`),
          el('td', {}, formatDateTime(exam.deadline)),
          el('td', { class: 'cell-actions' },
            el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => this.#openExam(exam.id) }, 'Manage'),
            exam.isPublished() && el('button', {
              class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => this.#openExam(exam.id, 'results'),
            }, 'Results')))))));
  }

  #statusBadges(exam) {
    return el('span', { class: 'badges' },
      exam.isPublished()
        ? el('span', { class: 'badge badge-success' }, 'Published')
        : el('span', { class: 'badge badge-muted' }, 'Draft'),
      exam.isPastDeadline() && el('span', { class: 'badge badge-muted' }, 'Closed'),
      this.examManagement.isExamLocked(exam.id) && el('span', { class: 'badge badge-warning' }, 'Started'));
  }

  // ---------- Exam detail ----------

  #renderExamDetail(main) {
    let exam;
    try {
      exam = this.examManagement.getExam(this.selectedExamId);
    } catch (error) {
      this.selectedExamId = null;
      this.flash = null;
      this.#renderPage();
      return;
    }

    const messages = el('div', { class: 'messages', 'aria-live': 'polite' }, this.#takeFlash());
    const panel = el('div', { class: 'tab-panel', role: 'tabpanel' });
    const tab = (id, label) => el('button', {
      type: 'button',
      role: 'tab',
      class: `tab ${this.tab === id ? 'tab-active' : ''}`,
      'aria-selected': String(this.tab === id),
      onclick: () => this.#openExam(exam.id, id),
    }, label);

    appendChildren(main,
      el('button', {
        class: 'btn btn-ghost btn-sm back-link',
        type: 'button',
        onclick: () => { this.selectedExamId = null; this.#renderPage(); },
      }, '← All exams'),
      el('div', { class: 'page-heading page-heading-row' },
        el('div', {},
          el('h1', {}, exam.title),
          el('p', { class: 'muted exam-meta' },
            this.#statusBadges(exam),
            el('span', {}, `${exam.questions.length} questions · ${formatNumber(exam.totalPoints)} points`),
            el('span', {}, `${exam.timeLimitMinutes} min`),
            el('span', {}, `Deadline: ${formatDateTime(exam.deadline)}`))),
        !exam.isPublished() && el('button', {
          class: 'btn btn-primary',
          type: 'button',
          onclick: () => {
            try {
              this.examManagement.publishExam(exam.id);
              this.flash = 'The exam is published. Students can now see and take it.';
              this.#renderPage();
            } catch (error) {
              showMessage(messages, errorMessage(error));
            }
          },
        }, 'Publish exam')),
      messages,
      el('div', { class: 'tabs', role: 'tablist' }, tab('questions', 'Questions'), tab('results', 'Results & statistics')),
      panel,
    );

    if (this.tab === 'questions') {
      this.#renderQuestionsPanel(panel, exam, messages);
    } else {
      this.refreshResults = () => this.#renderResultsPanel(panel, exam.id);
      this.refreshResults();
      this.refreshTimer = setInterval(this.refreshResults, RESULTS_REFRESH_MS);
    }
  }

  #renderQuestionsPanel(panel, exam, messages) {
    const locked = this.examManagement.isExamLocked(exam.id);

    const questionItem = (question, index) => {
      const isMultipleChoice = question.type === QuestionTypes.MULTIPLE_CHOICE;
      const answers = isMultipleChoice
        ? question.options.map((option, i) => ({ text: option, correct: i === question.correctIndex }))
        : [{ text: 'True', correct: question.correctAnswer }, { text: 'False', correct: !question.correctAnswer }];

      return el('li', { class: 'question-item' },
        el('div', { class: 'question-item-head' },
          el('span', { class: 'question-number' }, `Q${index + 1}`),
          el('span', { class: 'badge badge-muted' }, isMultipleChoice ? 'Multiple choice' : 'True / False'),
          el('span', { class: 'badge badge-info' }, `${formatNumber(question.points)} pts`),
          !locked && el('button', {
            class: 'btn btn-ghost btn-sm btn-danger-text',
            type: 'button',
            'aria-label': `Remove question ${index + 1}`,
            onclick: () => {
              if (!window.confirm('Remove this question?')) return;
              try {
                this.examManagement.removeQuestion(exam.id, question.id);
                this.flash = 'Question removed.';
                this.#renderPage();
              } catch (error) {
                showMessage(messages, errorMessage(error));
              }
            },
          }, 'Remove')),
        el('p', { class: 'question-text' }, question.text),
        el('ul', { class: 'answer-list' }, answers.map((a) => el('li', { class: a.correct ? 'answer-correct' : '' },
          a.text, a.correct && el('span', { class: 'sr-only' }, ' (correct answer)')))));
    };

    setChildren(panel,
      locked && alertBox('Students have already started this exam, so its questions can no longer be changed.', 'info'),
      el('section', { class: 'card' },
        el('h2', {}, 'Questions'),
        exam.questions.length
          ? el('ol', { class: 'question-list' }, exam.questions.map(questionItem))
          : emptyState('No questions yet. Add the first one below.')),
      !locked && this.#addQuestionForm(exam, messages),
    );
  }

  #addQuestionForm(exam, messages) {
    const type = el('select', { name: 'type' },
      el('option', { value: QuestionTypes.MULTIPLE_CHOICE }, 'Multiple choice'),
      el('option', { value: QuestionTypes.TRUE_FALSE }, 'True / False'));
    const text = el('textarea', { name: 'text', rows: '3', required: true });
    const points = el('input', { name: 'points', type: 'number', min: '1', step: '1', value: '10', required: true });

    const optionRow = (index) => el('div', { class: 'option-row' },
      el('input', { type: 'radio', name: 'correctOption', value: String(index), 'aria-label': `Answer ${index + 1} is correct` }),
      el('input', { type: 'text', class: 'option-input', placeholder: `Answer ${index + 1}`, 'aria-label': `Answer ${index + 1}` }));
    const optionRows = el('div', { class: 'option-rows' },
      Array.from({ length: DEFAULT_OPTION_INPUTS }, (_, i) => optionRow(i)));
    const addOptionButton = el('button', {
      class: 'btn btn-ghost btn-sm',
      type: 'button',
      onclick: () => {
        const count = optionRows.children.length;
        if (count < MAX_OPTIONS) optionRows.append(optionRow(count));
        if (count + 1 >= MAX_OPTIONS) addOptionButton.disabled = true;
      },
    }, '+ Add answer');

    const multipleChoiceFields = el('fieldset', { class: 'field' },
      el('legend', { class: 'field-label' }, 'Answers'),
      el('span', { class: 'field-hint' }, 'Fill in at least 2 answers and select the correct one. Empty rows are ignored.'),
      optionRows,
      addOptionButton);

    const trueFalseFields = el('fieldset', { class: 'field', hidden: true },
      el('legend', { class: 'field-label' }, 'Correct answer'),
      el('div', { class: 'choices' },
        el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'correctBoolean', value: 'true' }), 'True'),
        el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'correctBoolean', value: 'false' }), 'False')));

    type.addEventListener('change', () => {
      const isMultipleChoice = type.value === QuestionTypes.MULTIPLE_CHOICE;
      multipleChoiceFields.hidden = !isMultipleChoice;
      trueFalseFields.hidden = isMultipleChoice;
    });

    const collectDetails = (form) => {
      const details = { type: type.value, text: text.value, points: Number(points.value) };
      if (type.value === QuestionTypes.MULTIPLE_CHOICE) {
        const filled = [...optionRows.children]
          .map((row) => ({ text: row.querySelector('.option-input').value.trim(), checked: row.querySelector('input[type="radio"]').checked }))
          .filter((option) => option.text);
        details.options = filled.map((option) => option.text);
        details.correctIndex = filled.findIndex((option) => option.checked);
      } else {
        const checked = form.querySelector('input[name="correctBoolean"]:checked');
        details.correctAnswer = checked ? checked.value === 'true' : undefined;
      }
      return details;
    };

    return el('section', { class: 'card' },
      el('h2', {}, 'Add a question'),
      el('form', {
        class: 'form',
        onsubmit: (event) => {
          event.preventDefault();
          try {
            this.examManagement.addQuestion(exam.id, collectDetails(event.currentTarget));
            this.flash = 'Question added.';
            this.#renderPage();
          } catch (error) {
            showMessage(messages, errorMessage(error));
            messages.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        },
      },
      el('div', { class: 'form-grid' }, field('Question type', type), field('Points', points)),
      field('Question', text),
      multipleChoiceFields,
      trueFalseFields,
      el('div', { class: 'form-actions' },
        el('button', { class: 'btn btn-primary', type: 'submit' }, 'Add question'))));
  }

  // ---------- Results ----------

  #renderResultsPanel(panel, examId) {
    let stats;
    let takers;
    try {
      stats = this.statistics.getExamStatistics(examId);
      takers = this.statistics.getActiveExamTakers(examId);
    } catch (error) {
      panel.replaceChildren(alertBox(errorMessage(error)));
      return;
    }
    const { exam } = stats;

    setChildren(panel,
      !exam.isPublished() && alertBox('This exam is still a draft. Publish it so students can take it.', 'info'),
      el('div', { class: 'stats-grid' },
        statCard('Submitted', String(stats.submittedCount)),
        statCard('Class average', stats.classAverage === null ? '—' : formatNumber(stats.classAverage), 'out of 100'),
        statCard('Taking it now', String(takers.length))),

      el('section', { class: 'card' },
        el('h2', {}, el('span', { class: 'live-dot', 'aria-hidden': 'true' }), 'Taking the exam now'),
        takers.length
          ? el('ul', { class: 'taker-list' }, takers.map((t) => el('li', {},
            el('strong', {}, t.studentName),
            el('span', { class: 'muted' }, `${t.answeredCount} of ${exam.questions.length} answered`),
            el('span', { class: 'muted' }, `${formatCountdown(t.remainingMs)} left`))))
          : emptyState('Nobody is taking this exam right now.')),

      el('section', { class: 'card' },
        el('h2', {}, 'Grades'),
        stats.grades.length
          ? el('div', { class: 'table-wrap' }, el('table', { class: 'table' },
            el('thead', {}, el('tr', {}, ['Student', 'ID number', 'Points', 'Grade', 'Submitted'].map((h) => el('th', { scope: 'col' }, h)))),
            el('tbody', {}, stats.grades.map((g) => el('tr', {},
              el('td', {}, g.studentName),
              el('td', {}, el('code', {}, maskId(g.studentId))),
              el('td', {}, `${formatNumber(g.score)} / ${formatNumber(exam.totalPoints)}`),
              el('td', {}, el('strong', {}, formatNumber(g.grade))),
              el('td', {}, formatDateTime(g.submittedAt)))))))
          : emptyState('No submissions yet.')),

      el('section', { class: 'card' },
        el('h2', {}, 'Question analysis'),
        el('p', { class: 'muted' }, 'How many students answered each question correctly. Unanswered questions count as incorrect.'),
        exam.questions.length
          ? el('div', { class: 'table-wrap' }, el('table', { class: 'table' },
            el('thead', {}, el('tr', {}, ['#', 'Question', 'Correct', 'Incorrect', 'Success rate'].map((h) => el('th', { scope: 'col' }, h)))),
            el('tbody', {}, stats.itemAnalysis.map((item) => el('tr', {},
              el('td', {}, String(item.number)),
              el('td', { class: 'cell-question' }, item.text),
              el('td', {}, String(item.correct)),
              el('td', {}, String(item.incorrect)),
              el('td', {}, item.successRate === null ? '—' : el('div', { class: 'meter' },
                el('div', { class: 'meter-bar', style: `width: ${item.successRate}%` }),
                el('span', { class: 'meter-label' }, `${item.successRate}%`))))))))
          : emptyState('This exam has no questions.')),
    );
  }
}
