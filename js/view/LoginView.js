import { el } from '../utils/dom.js';
import { Roles } from '../model/User.js';
import { MIN_PASSWORD_LENGTH } from '../controller/AuthController.js';
import { DEMO_ACCOUNTS } from '../demo/seedDemoData.js';
import { renderHeader, field, showMessage, errorMessage } from './components.js';

/** Login and registration screen. */
export class LoginView {
  constructor({ auth, onLogin, onLoadDemo }) {
    this.auth = auth;
    this.onLogin = onLogin;
    this.onLoadDemo = onLoadDemo;
    this.mode = 'login';
  }

  render(root) {
    this.root = root;
    const messages = el('div', { class: 'messages', 'aria-live': 'polite' });
    const form = this.mode === 'login' ? this.#loginForm(messages) : this.#registerForm(messages);

    const tab = (mode, label) => el('button', {
      type: 'button',
      class: `tab ${this.mode === mode ? 'tab-active' : ''}`,
      'aria-selected': String(this.mode === mode),
      role: 'tab',
      onclick: () => { this.mode = mode; this.render(root); },
    }, label);

    root.replaceChildren(
      renderHeader(null),
      el('main', { class: 'auth-page' },
        el('section', { class: 'auth-intro' },
          el('h1', {}, 'Exams that grade themselves.'),
          el('p', {}, 'Quizly lets teachers build multiple-choice and true/false exams, and gives students their grade the moment they submit.')),
        el('section', { class: 'card auth-card' },
          el('div', { class: 'tabs', role: 'tablist' }, tab('login', 'Log in'), tab('register', 'Register')),
          messages,
          form),
        this.#demoCard()),
    );
  }

  #loginForm(messages) {
    const id = el('input', { name: 'id', inputmode: 'numeric', autocomplete: 'username', maxlength: '9', required: true });
    const password = el('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true });

    return el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault();
        try {
          await this.auth.login(id.value, password.value);
          this.onLogin();
        } catch (error) {
          showMessage(messages, errorMessage(error));
        }
      },
    },
    field('ID number', id),
    field('Password', password),
    el('button', { class: 'btn btn-primary btn-block', type: 'submit' }, 'Log in'));
  }

  #registerForm(messages) {
    const fullName = el('input', { name: 'fullName', autocomplete: 'name', required: true });
    const id = el('input', { name: 'id', inputmode: 'numeric', autocomplete: 'username', maxlength: '9', required: true });
    const password = el('input', {
      name: 'password', type: 'password', autocomplete: 'new-password', minlength: String(MIN_PASSWORD_LENGTH), required: true,
    });
    const roleOption = (value, label) => el('label', { class: 'choice' },
      el('input', { type: 'radio', name: 'role', value, required: true }), label);

    return el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault();
        const role = event.currentTarget.querySelector('input[name="role"]:checked')?.value;
        try {
          await this.auth.register({ fullName: fullName.value, id: id.value, role, password: password.value });
          this.onLogin();
        } catch (error) {
          showMessage(messages, errorMessage(error));
        }
      },
    },
    field('Full name', fullName),
    field('ID number', id, '9 digits'),
    el('fieldset', { class: 'field' },
      el('legend', { class: 'field-label' }, 'I am a'),
      el('div', { class: 'choices' }, roleOption(Roles.TEACHER, 'Teacher'), roleOption(Roles.STUDENT, 'Student'))),
    field('Password', password, `At least ${MIN_PASSWORD_LENGTH} characters`),
    el('button', { class: 'btn btn-primary btn-block', type: 'submit' }, 'Create account'));
  }

  #demoCard() {
    const messages = el('div', { class: 'messages', 'aria-live': 'polite' });
    const account = ({ label, id, password }) => el('li', {},
      el('strong', {}, label), ': ', el('code', {}, id), ' / ', el('code', {}, password));

    return el('section', { class: 'card demo-card' },
      el('h2', {}, 'Just looking around?'),
      el('p', { class: 'muted' }, 'Load sample data (a teacher, two students and a published exam), then log in with one of these accounts:'),
      el('ul', { class: 'demo-accounts' }, DEMO_ACCOUNTS.map(account)),
      messages,
      el('button', {
        class: 'btn btn-secondary',
        type: 'button',
        onclick: async () => {
          try {
            const created = await this.onLoadDemo();
            showMessage(messages, created ? 'Sample data loaded. You can log in now.' : 'Sample data is already loaded.', 'success');
          } catch (error) {
            showMessage(messages, errorMessage(error));
          }
        },
      }, 'Load sample data'));
  }
}
