<h1 align="center">Quizly – Exam Management System</h1>

<p align="center">
  An online exam and quiz platform with automatic grading, real-time tracking and class analytics.<br>
  From requirements and UML design to a working implementation.<br>
  <em>Software Engineering course project · 2026</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Architecture-MVC-0052CC" alt="MVC">
  <img src="https://img.shields.io/badge/Modeling-UML-1E90FF" alt="UML">
  <img src="https://img.shields.io/badge/Docs-SRS-00A3BF" alt="SRS">
  <img src="https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Dependencies-none-2EA44F" alt="No dependencies">
</p>

<p align="center">
  <a href="https://hilatavdi.github.io/Quizly/"><strong>▶ Try the live demo</strong></a>
</p>

---

## Overview

**Quizly** makes digital exams easier to create, run and grade for teachers and students. Students get their grade the moment they submit. Teachers stop grading by hand and can follow the whole class's progress throughout the semester.

The project covers the full path from design to code:

1. **Requirements:** a Software Requirements Specification (SRS) with stakeholder analysis, functional and non-functional requirements
2. **Design:** an MVC architecture, UML sequence diagrams for the core use cases, and UML class diagrams
3. **Implementation:** a working web application that follows the design class by class, with automated tests

## Repository Contents

| Path | Description |
|---|---|
| [`docs/Quizly_SRS.pdf`](docs/Quizly_SRS.pdf) | Software Requirements Specification: stakeholders, functional and non-functional requirements |
| [`docs/Quizly_UML_Architecture.pdf`](docs/Quizly_UML_Architecture.pdf) | MVC architecture and UML sequence diagrams |
| [`docs/diagrams/`](docs/diagrams) | Diagram images taken from the architecture document |
| [`index.html`](index.html), [`css/`](css), [`js/`](js) | The web application |
| [`tests/`](tests) | Automated tests |

> The original design documents are written in Hebrew.

## Stakeholders

| Type | Stakeholder | Interest |
|---|---|---|
| Direct | Teachers / Lecturers | Grading time drops sharply, and class progress is visible right away |
| Direct | Students | Instant grades, and answers are saved if the connection drops |
| Indirect | Institution management | Averages across courses and faculties at a glance |
| Indirect | Recruiters | Candidates can be compared across relevant courses |

## Key Functional Requirements

**Teachers**
- Create exams with **multiple-choice** and **true/false** questions
- Set the points for each question, a **time limit** and a **deadline**
- See which students are taking the exam right now
- View class grades, the **class average** and **item analysis** (how many students got each question right or wrong)

**Students**
- See the exams they still need to take
- Each student gets the **questions and answers in a random order**
- A **countdown timer** runs during the exam, and answers are saved as they go
- The **final grade appears right after submitting**, and past exams and grades stay available

**Business rules**
- No open-ended questions that need manual grading
- An exam can't be edited once students have started it
- A student can't enter an exam twice, or after the deadline

## Non-Functional Requirements

| Category | Requirement |
|---|---|
| Performance | The grade is calculated and shown in under **2 seconds** after submission |
| Availability | **99%** uptime during exam periods |
| Usability | A new user can handle basic tasks within **5 minutes**, with no training |
| Storage | Total storage under **500 MB** during the pilot |
| Security | Teacher accounts require a username and password, and correct answers stay hidden until the exam |
| Privacy | Students see only their own grades, and personal IDs are strongly protected |
| Maintainability | New question types can be added without downtime |
| Operational | Exam data from earlier database versions can still be restored and viewed after software updates |

## System Architecture (MVC)

<p align="center">
  <img src="docs/diagrams/mvc-architecture.png" alt="MVC Architecture" width="700">
</p>

| Layer | Components | Responsibility |
|---|---|---|
| **View** | `LoginView`, `TeacherDashboardView`, `StudentDashboardView`, `ActiveExamView` | The screens users see and interact with |
| **Controller** | `AuthController`, `ExamManagementController`, `ExamExecutionController`, `StatisticsController` | Takes user actions from the View and calls the right logic in the Model |
| **Model** | `User`, `Teacher`, `Student`, `Exam`, `Question`, `MultipleChoiceQuestion`, `TrueFalseQuestion`, `ExamSubmission` | The system's data and business logic |

## UML Class Diagrams

The class diagrams describe the classes of the MVC architecture above, exactly as they are implemented in [`js/`](js).

### Model

```mermaid
classDiagram
    direction TB

    class User {
        <<abstract>>
        +String id
        +String fullName
        -String passwordHash
        +String createdAt
        +role() String
        +canCreateExams() boolean
        +canTakeExams() boolean
    }
    class Teacher {
        +role() String
        +canCreateExams() boolean
    }
    class Student {
        +role() String
        +canTakeExams() boolean
    }

    class Exam {
        +String id
        +String title
        +String teacherId
        +int timeLimitMinutes
        +Date deadline
        +ExamStatus status
        +Question[] questions
        +totalPoints() number
        +isPublished() boolean
        +isPastDeadline(now) boolean
        +getQuestion(questionId) Question
        +addQuestion(question)
        +removeQuestion(questionId)
        +publish()
        +calculateClassAverage(submissions) number
        +generateItemAnalysis(submissions) ItemStats[]
    }

    class Question {
        <<abstract>>
        +String id
        +String text
        +number points
        +type() QuestionType
        +isValidAnswer(answer) boolean
        +isCorrect(answer) boolean
    }
    class MultipleChoiceQuestion {
        +String[] options
        +int correctIndex
        +isValidAnswer(optionIndex) boolean
        +isCorrect(optionIndex) boolean
    }
    class TrueFalseQuestion {
        +boolean correctAnswer
        +isValidAnswer(value) boolean
        +isCorrect(value) boolean
    }

    class ExamSubmission {
        +String id
        +String examId
        +String studentId
        +String[] questionOrder
        +Map optionOrders
        +Map answers
        +Date startedAt
        +Date submittedAt
        +number score
        +number grade
        +isSubmitted() boolean
        +getRemainingMs(exam, now) number
        +isExpired(exam, now) boolean
        +setAnswer(questionId, value)
        +calculateFinalGrade(exam) GradeResult
        +submit(exam, now)
    }

    class ExamStatus {
        <<enumeration>>
        DRAFT
        PUBLISHED
    }

    User <|-- Teacher
    User <|-- Student
    Question <|-- MultipleChoiceQuestion
    Question <|-- TrueFalseQuestion

    Teacher "1" --> "0..*" Exam : creates
    Exam "1" *-- "0..*" Question : contains
    Exam ..> ExamStatus
    Student "1" --> "0..*" ExamSubmission : submits
    ExamSubmission "0..*" --> "1" Exam : attempt of
```

- **Inheritance:** `Teacher` and `Student` extend the abstract `User`, and each one exposes only the actions of its user type. `MultipleChoiceQuestion` and `TrueFalseQuestion` extend the abstract `Question`, so a new question type can be added without changing the grading code.
- **One attempt per exam:** each `ExamSubmission` belongs to one student and one exam, and stores that student's personal order of questions and answers.
- **Publishing:** an exam can be published only once it has at least one question.

### Controllers and persistence

```mermaid
classDiagram
    direction LR

    class AuthController {
        +register(details) User
        +login(id, password) User
        +logout()
        +getCurrentUser() User
        +requireUser(role) User
    }
    class ExamManagementController {
        +createExam(details) Exam
        +getMyExams() Exam[]
        +addQuestion(examId, details) Question
        +removeQuestion(examId, questionId)
        +publishExam(examId) Exam
        +isExamLocked(examId) boolean
    }
    class ExamExecutionController {
        +getStudentExams() ExamGroups
        +startExam(examId) Attempt
        +saveAnswer(examId, questionId, answer)
        +submitExam(examId) ExamSubmission
        +getRemainingMs(examId) number
        +getExamHistory() ExamResult[]
    }
    class StatisticsController {
        +getExamStatistics(examId) ExamStatistics
        +getActiveExamTakers(examId) ActiveTaker[]
    }
    class QuizlyDB {
        +findUserById(id) User
        +saveUser(user)
        +getExams() Exam[]
        +findExamById(id) Exam
        +saveExam(exam)
        +getSubmissions(filter) ExamSubmission[]
        +findSubmission(examId, studentId) ExamSubmission
        +saveSubmission(submission)
    }

    ExamManagementController --> AuthController : checks user type
    ExamExecutionController --> AuthController : checks user type
    StatisticsController --> AuthController : checks user type
    AuthController --> QuizlyDB
    ExamManagementController --> QuizlyDB
    ExamExecutionController --> QuizlyDB
    StatisticsController --> QuizlyDB
```

## UML Sequence Diagrams

### Use Case 1: Teacher Creates an Exam
The teacher creates an exam with a deadline and a time limit, then adds multiple-choice or true/false questions.

<p align="center">
  <img src="docs/diagrams/sequence-1-teacher-creates-exam.png" alt="Teacher Creates an Exam" width="750">
</p>

### Use Case 2: Student Takes and Submits an Exam
The questions and answers are shuffled for each student, and a timer starts. When the student submits, the grade is calculated, saved and shown right away.

<p align="center">
  <img src="docs/diagrams/sequence-2-student-takes-exam.png" alt="Student Takes and Submits Exam" width="750">
</p>

### Use Case 3: Teacher Views Exam Statistics
The system gathers all the submissions for an exam, calculates the class average and builds an item analysis for each question.

<p align="center">
  <img src="docs/diagrams/sequence-3-teacher-views-statistics.png" alt="Teacher Views Exam Statistics" width="750">
</p>

## Implementation

The application is written in plain **JavaScript (ES modules), HTML and CSS**, with no frameworks and no dependencies. Every class in the design has a matching file, and the folders follow the MVC layers:

```
js/
├── app.js                          # Wires the layers together and routes between screens
├── model/                          # Model
│   ├── User.js, Teacher.js, Student.js
│   ├── Question.js, MultipleChoiceQuestion.js, TrueFalseQuestion.js
│   ├── Exam.js
│   └── ExamSubmission.js
├── controller/                     # Controller
│   ├── AuthController.js
│   ├── ExamManagementController.js
│   ├── ExamExecutionController.js
│   └── StatisticsController.js
├── view/                           # View
│   ├── LoginView.js
│   ├── TeacherDashboardView.js
│   ├── StudentDashboardView.js
│   └── ActiveExamView.js
├── db/QuizlyDB.js                  # Persistence ("QuizlyDB" in the sequence diagrams)
└── utils/                          # Validation, hashing, shuffling, formatting
```

### Requirements traceability

| Requirement (SRS) | Where it is implemented |
|---|---|
| Registration with full name, ID number and user type | `AuthController.register()`, with ID check-digit validation |
| Each user type sees only its own options | `AuthController.requireUser()` guards every controller action |
| Multiple-choice and true/false questions with points | `MultipleChoiceQuestion`, `TrueFalseQuestion`, `ExamManagementController.addQuestion()` |
| No open-ended questions | `createQuestion()` accepts only the two closed question types |
| Time limit and deadline | `Exam.timeLimitMinutes`, `Exam.deadline`, `ExamSubmission.getRemainingMs()` |
| Random order of questions and answers for each student | `ExamExecutionController.startExam()` |
| Answers are saved, and the exam can be resumed after a disconnection | `ExamExecutionController.saveAnswer()` saves on every change |
| Timer, then automatic submission when time runs out | `ActiveExamView`, `finalizeIfExpired()` |
| Instant grade on submission | `ExamSubmission.calculateFinalGrade()` |
| No second attempt, no entry after the deadline | `ExamExecutionController.startExam()` |
| No editing after students have started | `ExamManagementController.isExamLocked()` |
| Who is taking the exam right now | `StatisticsController.getActiveExamTakers()` |
| Class grades, class average, per-question analysis | `StatisticsController.getExamStatistics()`, `Exam.calculateClassAverage()`, `Exam.generateItemAnalysis()` |
| Students see only their own grades | `ExamExecutionController.getExamHistory()` returns the logged-in student's results only |
| Passwords and ID numbers are protected | SHA-256 password hashing, and ID numbers are masked in the teacher's view |
| Data from earlier database versions stays readable | Versioned storage with `migrate()` in `QuizlyDB` |

### Live demo

The app runs on GitHub Pages: **<https://hilatavdi.github.io/Quizly/>**. Click **Load sample data** on the login screen and log in with one of the accounts below. All data stays in your own browser.

### Running locally

ES modules need to be served over HTTP, so start any static server in the project folder:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>. Click **Load sample data** on the login screen to try it with ready-made accounts:

| User type | ID number | Password |
|---|---|---|
| Teacher | `000000018` | `demo123` |
| Student | `000000026` | `demo123` |

### Tests

With the server running, open <http://localhost:8000/tests/>. The 26 tests cover registration and login, permissions by user type, exam creation rules, randomization, saving and resuming, automatic submission, grading and class statistics.

### Design notes

- **Persistence:** in this version, `QuizlyDB` saves data in the browser's `localStorage`, so the app runs without a server. The storage is passed in to `QuizlyDB`, so a server-backed database could replace it without changing the controllers. Because the data stays in one browser, the demo does not provide the server-side security of a production system, such as keeping the correct answers off the student's device.
- **Testability:** the controllers receive the clock and the random source as parameters, so tests can control time (deadlines, timers) and shuffling.
- **Safe rendering:** views build the page with DOM methods only, never `innerHTML`, so user text cannot inject HTML.

## Authors

The requirements specification (SRS), the MVC architecture and the UML sequence diagrams were created by:

- **Hila Tavdi**
- **Noa Sperling**

as part of the **Software Engineering** course, 2026.

The implementation and the UML class diagrams were added after the course, based on this original design.
