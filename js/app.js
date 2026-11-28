import { QuizlyDB } from './db/QuizlyDB.js';
import { Roles } from './model/User.js';
import { AuthController } from './controller/AuthController.js';
import { ExamManagementController } from './controller/ExamManagementController.js';
import { ExamExecutionController } from './controller/ExamExecutionController.js';
import { StatisticsController } from './controller/StatisticsController.js';
import { LoginView } from './view/LoginView.js';
import { TeacherDashboardView } from './view/TeacherDashboardView.js';
import { StudentDashboardView } from './view/StudentDashboardView.js';
import { ActiveExamView } from './view/ActiveExamView.js';
import { seedDemoData } from './demo/seedDemoData.js';

// ---- Model / persistence ----
const db = new QuizlyDB(window.localStorage);

// ---- Controllers ----
const auth = new AuthController(db);
const examManagement = new ExamManagementController(db, auth);
const examExecution = new ExamExecutionController(db, auth);
const statistics = new StatisticsController(db, auth);

// ---- Views (simple hash router) ----
const root = document.getElementById('app');
let currentView = null;

function navigate(hash) {
  if (window.location.hash === hash) route();
  else window.location.hash = hash;
}

function logout() {
  auth.logout();
  navigate('#/');
}

function route() {
  currentView?.destroy?.();
  const user = auth.getCurrentUser();
  const examMatch = window.location.hash.match(/^#\/exam\/([\w-]+)$/);

  if (!user) {
    currentView = new LoginView({ auth, onLogin: () => navigate('#/'), onLoadDemo: () => seedDemoData(db) });
  } else if (user.role === Roles.TEACHER) {
    currentView = new TeacherDashboardView({ auth, examManagement, statistics, onLogout: logout });
  } else if (examMatch) {
    currentView = new ActiveExamView({ auth, examExecution, examId: examMatch[1], onLogout: logout, navigate });
  } else {
    currentView = new StudentDashboardView({ auth, examExecution, onLogout: logout, navigate });
  }

  currentView.render(root);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
