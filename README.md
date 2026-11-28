<h1 align="center">Quizly – Software Requirements & Architecture Design</h1>

<p align="center">
  An online exam and quiz management platform with automatic grading, real-time tracking and class analytics.<br>
  <em>Software Engineering course project · 2026</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Architecture-MVC-0052CC" alt="MVC">
  <img src="https://img.shields.io/badge/Modeling-UML-1E90FF" alt="UML">
  <img src="https://img.shields.io/badge/Docs-SRS-00A3BF" alt="SRS">
</p>

---

## Overview

**Quizly** makes digital exams easier to create, run and grade for teachers and students. Students get their grade the moment they submit. Teachers stop grading by hand and can follow the whole class's progress throughout the semester.

This repository contains the **design phase** of the system:

- A **Software Requirements Specification (SRS)**: stakeholder analysis, functional requirements and non-functional requirements
- A **software architecture** built on the **Model-View-Controller (MVC)** pattern
- **UML sequence diagrams** for the system's core use cases

## Repository Contents

| File | Description |
|---|---|
| [`docs/Quizly_SRS.pdf`](docs/Quizly_SRS.pdf) | Software Requirements Specification: stakeholders, functional and non-functional requirements |
| [`docs/Quizly_UML_Architecture.pdf`](docs/Quizly_UML_Architecture.pdf) | MVC architecture and UML sequence diagrams |
| [`docs/diagrams/`](docs/diagrams) | Diagram images taken from the architecture document |

> The original documents are written in Hebrew.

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

## Authors

- **Hila Tavdi**
- **Noa Sperling**

Developed as part of the **Software Engineering** course, 2026.
