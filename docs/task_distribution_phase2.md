# Phase 2 Task Distribution — University Management System (UniPortal)

**Objective:** Deliver Phase 2 features, automated testing, system modeling, SRS documentation, CI/CD, and live deployment with **equal workload** and **independent parallel tracks** so team members do not block each other.

**Workflow Rules (Mandatory for Grading):**
- Every feature must be developed on its own branch (`feature/<task-slug>`).
- No direct commits to `main` — all work must be merged via Pull Request (PR) with clear, individual commit histories.
- Every member must implement **at least 2 features** plus their assigned testing, documentation, and Scrum responsibilities.

---

## 1. Mohamed Osama — *Assignments, Security & System Modeling*

### Feature 1: Assignments & Student Submissions (`feature/assignments-submissions`)
- **Backend:**
  - Add `Assignment` and `Submission` Prisma models (title, description, dueDate, maxScore, courseId).
  - Endpoints: `POST /api/courses/:id/assignments` (Doctor), `GET /api/courses/:id/assignments` (Enrolled Student/Doctor), `POST /api/assignments/:id/submit` (Student), `GET /api/assignments/:id/submissions` (Doctor).
- **Frontend:**
  - Assignments section/modal for Doctors to create assignments and view submissions.
  - Student submission form (file/text) and submission status badge.
- **Tests:** Unit & integration tests for assignment creation, deadline validation, and submission ownership.

### Feature 2: Security Hardening & Admin Audit Logs (`feature/audit-logs-security`)
- **Backend:**
  - Add `AuditLog` Prisma model logging key actions (login, user creation/deactivation, course archive, role changes).
  - Add Express rate limiting on `/api/auth/login` and `/api/auth/change-password`.
  - Endpoint: `GET /api/admin/audit-logs` (Admin only).
- **Frontend:**
  - Audit Log viewer tab/page for Admins with action & date filtering.
- **Tests:** Tests for rate-limiting, audit log recording, and Admin-only access control.

### Engineering & Documentation Ownership:
- **System Design & Modeling (`docs/diagrams/`):**
  - Use Case Diagram (Student, Doctor, Admin).
  - Class Diagram (Database entities + Backend Service/Controller architecture).
  - Sequence Diagrams (Enrollment with `FOR UPDATE`, Assignment Submission, Login/JWT).

---

## 2. Yousef Tarek — *Quizzes, Course Grades/Waitlist & CI/CD Deployment*

### Feature 1: Quizzes & Automated Grading (`feature/quizzes-assessments`)
- **Backend:**
  - Add `Quiz`, `Question`, and `QuizAttempt` Prisma models.
  - Endpoints: `POST /api/courses/:id/quizzes` (Doctor), `GET /api/courses/:id/quizzes` (Enrolled Student/Doctor), `POST /api/quizzes/:id/attempt` (Student, auto-graded).
- **Frontend:**
  - Replace the Phase 2 placeholder in the **Quizzes** tab of `CourseDetailsPage` with a working quiz builder (Doctor) and interactive quiz taker + score summary (Student).
- **Tests:** Tests for quiz creation, duplicate attempt prevention, and automated score calculation.

### Feature 2: Course Waitlist & Student Grades Overview (`feature/grades-waitlist`)
- **Backend:**
  - Add `Waitlist` or `Grade` tracking: allow students to join a waitlist when a course is full (auto-notified/promoted on drop) OR view aggregated quiz/assignment grades per enrolled course.
  - Endpoints: `GET /api/enrollments/grades` (Student) and `POST /api/courses/:id/waitlist` (Student).
- **Frontend:**
  - Grades summary view on `StudentDashboard` / `MyCoursesPage` and Waitlist button on full `CourseCard`s.
- **Tests:** Tests for waitlist capacity edge cases and grade aggregation.

### Engineering & DevOps Ownership:
- **Automated CI/CD (`.github/workflows/ci.yml`):**
  - GitHub Actions pipeline running backend tests, frontend tests, TypeScript check (`npx tsc -b`), and production build (`npm run build`) on every PR.
- **Mandatory Live Deployment:**
  - Deploy Frontend (Vercel/Netlify) + Backend (Render/Railway/Azure via GitHub Student Developer Pack) connected to Supabase PostgreSQL & Storage.

---

## 3. Mohamed Ahmed — *Notifications, Academic Calendar & SRS Documentation*

### Feature 1: In-App Notifications Center (`feature/notifications-center`)
- **Backend:**
  - Add `Notification` Prisma model (`userId`, `title`, `message`, `isRead`, `createdAt`).
  - Endpoints: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`.
  - Trigger notifications when new announcements, quizzes, or assignments are posted.
- **Frontend:**
  - Notification bell icon + unread count badge in `MainLayout` navbar with dropdown panel and mark-as-read actions (light & dark mode).
- **Tests:** Tests for fetching user-scoped notifications and marking read/unread.

### Feature 2: Academic Calendar & Schedule (`feature/academic-calendar`)
- **Backend:**
  - Endpoint: `GET /api/calendar/events` aggregating the user's semester dates, assignment due dates, and quiz dates.
- **Frontend:**
  - `/calendar` page integrated into `MainLayout` sidebar showing upcoming deadlines and semester milestones in a clean monthly/agenda view.
- **Tests:** Tests for role-scoped calendar event aggregation.

### Engineering & Documentation Ownership:
- **SRS & Technical Documentation (`docs/SRS.md` & `README.md`):**
  - Complete Software Requirements Specification (functional/non-functional requirements, RBAC matrix, API summary).
  - Polished `README.md` with project overview, local setup, test commands, and **live deployed application URL**.

---

## 4. Shared Agile Responsibilities (All Members)
- **GitHub Project Backlog & Milestones:** Keep all Phase 2 issues updated (`Todo` → `In Progress` → `Done`) and link every PR (`Closes #<issue>`).
- **Scrum Notes (`docs/scrum/`):** Rotate/contribute weekly sprint planning, standup summaries, and sprint review notes inside `docs/scrum/`.
