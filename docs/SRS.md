# Software Requirements Specification (SRS)
**UniPortal — University Learning Management & Academic Portal**

**Live Application:** https://ums-backend-api-b2anbecedse7ffhy.uaenorth-01.azurewebsites.net/  
**Repository:** `Yousef-Tarek286/University-Managment-System`  
**Team:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed

---

## 1. Introduction

### 1.1 Purpose
This document specifies the functional requirements, non-functional requirements, Role-Based Access Control (RBAC) matrix, data model summary, and REST API contract for **UniPortal**, a full-stack University Learning Management & Academic Portal.

### 1.2 Scope
UniPortal centralizes university academic workflows across three roles (**Student**, **Doctor**, and **Admin**), including course scheduling and enrollment, waitlists, materials, announcements, notifications, academic calendar, assignments, a Moodle-inspired quiz engine with automated grading, student grades overview, a full **GPA & Academic Performance System**, and security audit logging.

---

## 2. Functional Requirements

### 2.1 Authentication, Authorization & Security Hardening
- **FR-AUTH-01:** Users authenticate with email and password via `POST /api/auth/login` and receive a signed JWT.
- **FR-AUTH-02:** Passwords are stored exclusively as `bcrypt` hashes; deactivated accounts (`isActive = false`) cannot log in or modify profile avatars.
- **FR-AUTH-03:** Protected routes validate JWTs (`authenticateToken`) and enforce role permissions (`authorizeRole`) independently of the frontend.
- **FR-AUTH-04:** Rate limiting protects sensitive authentication endpoints (`loginLimiter`: 10 attempts, `passwordChangeLimiter`: 5 attempts).
- **FR-AUTH-05:** Security-relevant events (`LOGIN`, `LOGIN_FAILED`, `USER_CREATED`, `USER_DEACTIVATED`, `COURSE_ARCHIVED`, `ROLE_CHANGED`) are recorded in `AuditLog` with user ID, entity details, IP address, and timestamp.
- **FR-AUTH-06:** Admins can inspect, filter, and paginate audit logs at `/admin/audit-logs`.

### 2.2 User & Account Administration
- **FR-USER-01:** Admins can create Student, Doctor, and Admin accounts with auto-incremented year-based identifiers (`STU-YYYY-XXXX` / `DOC-YYYY-XXXX`), department selection, and optional auto-generated secure passwords.
- **FR-USER-02:** Admins can deactivate users (hiding them from the active User Directory and preventing login/avatar edits).
- **FR-USER-03:** Users can view/update their profile picture and change their password.

### 2.3 Semesters, Rooms & Section-Based Courses
- **FR-COURSE-01:** Admins can manage academic semesters (`startDate`, `endDate`, `isActive`, `registrationOpen`) and preset rooms (`Room`).
- **FR-COURSE-02:** Courses are structured into **Lecture**, **Tutorial**, and **Lab** sections with auto-incremented section numbers, single-slot timing per section, room selection, and conflict validation between lecture/tutorial/lab of the same section.
- **FR-COURSE-03:** Admins can assign, switch, or clear the assigned **Doctor** on a course both at creation and after creation (`PATCH /api/courses/:id/doctor`).
- **FR-COURSE-04:** Admins can archive courses (`CourseStatus.ARCHIVED`), generating an `AuditLog` entry.

### 2.4 Enrollment, Waitlist & Grades Overview
- **FR-ENR-01:** Students browse available course sections and enroll only when the course is active, capacity allows, and section matching rules are satisfied (e.g., matching lecture/tutorial/lab section numbers; no duplicate lecture enrollment for the same course).
- **FR-ENR-02:** When a section is full, students can join (`POST /api/courses/:id/waitlist`) or leave (`DELETE /api/courses/:id/waitlist`) the waitlist.
- **FR-ENR-03:** When an enrolled student drops a course, the earliest waitlisted student is automatically promoted and notified using row-level database locking (`FOR UPDATE`) to prevent race conditions.
- **FR-ENR-04:** Students can view aggregated quiz and assignment grades per enrolled course (`GET /api/enrollments/grades`), respecting quiz `gradingMethod` and `ReviewVisibility` rules.

### 2.5 Course Materials
- **FR-MAT-01:** Doctors (for their assigned courses) and Admins can upload PDF/PPTX course materials (stored via Azure Blob Storage or local storage).
- **FR-MAT-02:** Enrolled students, assigned doctors, and admins can list and download materials.
- **FR-MAT-03:** Doctors and Admins can delete uploaded materials.

### 2.6 Announcements, Notifications & Academic Calendar
- **FR-ANN-01:** Doctors can post announcements for courses they teach; Admins can post course or system-wide announcements.
- **FR-NOTIF-01:** Posting a course or system-wide announcement automatically creates `Notification` rows for the target recipients.
- **FR-NOTIF-02:** Authenticated users view their notifications on `/notifications`, see an unread badge in the navbar, and can mark individual or all notifications as read. Queries are strictly scoped to `req.user.id`.
- **FR-CAL-01:** Users view an aggregated Academic Calendar containing semester start/end dates, assignment due dates, and quiz dates.

### 2.7 Assignments & Submissions
- **FR-ASN-01:** Doctors can create assignments for their courses with title, description, future due date, and positive `maxScore`.
- **FR-ASN-02:** Enrolled students can view course assignments (seeing only their own submissions) and submit text and/or file attachments before the deadline.
- **FR-ASN-03:** Doctors can review and grade student submissions with score and feedback.

### 2.8 Moodle-Inspired Quiz System & Automated Grading
- **FR-QUIZ-01:** Doctors can create, edit, save as draft, publish, preview, close, and delete quizzes for courses they teach, with configurable time limit, opening/closing window, `maxAttempts`, `maxGrade`, `passingGrade` (`<= totalMarks`), shuffling, navigation mode, `gradingMethod` (`HIGHEST`, `AVERAGE`, `FIRST`, `LAST`), and `ReviewVisibility` (`IMMEDIATE`, `AFTER_SUBMIT`, `AFTER_CLOSE`, `MANUAL_RELEASE`, `NEVER`).
- **FR-QUIZ-02:** Supports **8 question types**: `MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, `SHORT_ANSWER`, `NUMERICAL` (with tolerance), `ESSAY` (manual grading), `MATCHING`, and `FILL_BLANK`.
- **FR-QUIZ-03:** Reusable **Question Bank** organized by course and hierarchical `QuestionCategory`, supporting random question draws per quiz slot.
- **FR-QUIZ-04:** Students take quizzes via one-question-per-page or all-questions-on-one-page interface with countdown timer, progress panel, question flagging, autosave, resume, and confirmation modal.
- **FR-QUIZ-05:** Grading is executed strictly on the backend (never trusting client scores), with partial credit for objective multi-part types, manual essay grading, regrading, and answer-key redaction during active attempts.
- **FR-QUIZ-06:** Doctors can view quiz reports, filter attempts, inspect question-level performance, and export results to CSV.

### 2.9 GPA & Academic Performance System
- **FR-GPA-01:** Each credit-bearing course defines `creditHours` (default `3`, validated `1–12`); Labs and Tutorials do not double-count credit hours.
- **FR-GPA-02:** Calculates **Semester GPA** and **Cumulative GPA (CGPA)** strictly on the backend using $\sum(\text{Grade Points} \times \text{Credit Hours}) / \sum(\text{Credit Hours})$ — never by averaging semester GPAs.
- **FR-GPA-03:** Excludes unpublished/draft grades and courses without final grades from student-facing GPA calculations.
- **FR-GPA-04:** Supports configurable 12-band 4.0 grading scale (`A: 93–100 → 4.0` through `F: 0–59 → 0.0`), minimum passing grade, failed-course inclusion toggle, included enrollment statuses, academic standing thresholds (`Excellent`, `Very Good`, `Good`, `Academic Warning`), and repeated-course policies (`REPLACE_LATEST`, `REPLACE_HIGHEST`, `COUNT_BOTH`).
- **FR-GPA-05:** Doctors (for their own courses) and Admins manage final course grades via the **Gradebook** tab (Save Draft, Publish, Update, Publish All Drafts), triggering student notifications and `AuditLog` entries (`GRADE_UPDATED`, `GRADE_PUBLISHED`).
- **FR-GPA-06:** Students view their GPA dashboard (`/gpa`) featuring KPI cards, 0.00–4.00 visual progress indicator, semester trend line chart, semester selector with detailed course grade table and totals, clickable Academic Performance History table, and active Grading Scale reference.
- **FR-GPA-07:** Admins manage GPA settings and policies (`/admin/gpa`), recalculate stored letter grades/points across all enrollments, inspect student transcripts, and perform audited grade overrides (`GPA_POLICY_UPDATED`, `GRADE_PUBLISHED`).

---

## 3. Non-Functional Requirements

- **Security:** `bcrypt` password hashing, JWT authentication, strict RBAC, rate limiting on auth routes, ownership checks on notifications/attempts/submissions, answer-key redaction, SQL injection protection via Prisma parameterized queries, and `AuditLog` tracking.
- **Reliability & Integrity:** PostgreSQL relational schema with foreign keys, cascading deletes, unique constraints, indexes, transactions, and row-level locking for waitlist promotion.
- **Usability:** Responsive React UI supporting light and dark themes across desktop and mobile viewports.
- **Maintainability & Quality:** Modular MVC/service backend structure, TypeScript frontend, automated backend test suite (`node --test` + `esmock`), and GitHub Actions CI/CD verifying build, syntax, types, and tests before Azure deployment.
- **Cloud Hosting:** Deployed to Azure App Service with Azure Database for PostgreSQL Flexible Server and Azure Blob Storage.

---

## 4. Role-Based Access Control (RBAC) Matrix

| Feature | Student | Doctor | Admin |
| :--- | :---: | :---: | :---: |
| Login / Profile / Change Password / Notifications | ✅ | ✅ | ✅ |
| Browse Course Catalog & Calendar | ✅ | ✅ | ✅ |
| Enroll / Drop / Join & Leave Waitlist | ✅ | ❌ | ❌ |
| View Student Grades Overview | ✅ | ❌ | ❌ |
| Upload / Delete Course Materials | ❌ | ✅ (own courses) | ✅ |
| Download Course Materials | ✅ (enrolled) | ✅ | ✅ |
| Create / Publish / Grade Quizzes & Question Bank | ❌ | ✅ (own courses) | ✅ |
| Take Quizzes & View Allowed Reviews | ✅ (enrolled) | Preview only | ❌ |
| Create & Grade Assignments | ❌ | ✅ (own courses) | ✅ |
| Submit Assignments | ✅ (enrolled) | ❌ | ❌ |
| Post Course Announcements | ❌ | ✅ (own courses) | ✅ |
| Post System-Wide Announcements | ❌ | ❌ | ✅ |
| Manage Users, Semesters, Rooms & Courses | ❌ | ❌ | ✅ |
| Assign / Switch Course Doctor | ❌ | ❌ | ✅ |
| View Admin Audit Logs | ❌ | ❌ | ✅ |
| View Own GPA Dashboard & Transcript | ✅ | ❌ | ❌ |
| Enter / Publish Course Final Grades (Gradebook) | ❌ | ✅ (own courses) | ✅ |
| Configure GPA Policy, Recalculate & Override Grades | ❌ | ❌ | ✅ |

---

## 5. Data Model Summary

Defined in [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma):
- **Core:** `User`, `Semester`, `Room`, `Course` (incl. `creditHours`), `Enrollment` (incl. final published grade fields), `CourseMaterial`, `Announcement`, `Notification`, `AuditLog`, `GpaPolicy`
- **Assignments:** `Assignment`, `Submission`
- **Quizzes:** `Quiz`, `QuestionCategory`, `Question`, `QuestionOption`, `QuizQuestion`, `QuizAttempt`, `AttemptQuestion`, `StudentAnswer`

---

## 6. REST API Summary

- **Auth:** `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/change-password`
- **Users:** `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/status`, avatar upload/delete endpoints
- **Admin Audit Logs:** `GET /api/admin/audit-logs`
- **Semesters & Courses:** `GET/POST /api/semesters`, `GET/POST /api/courses`, `PATCH /api/courses/:id/doctor`, `PATCH /api/courses/:id/archive`, rooms endpoint
- **Enrollments, Waitlist & Grades:** `POST /api/enrollments`, `DELETE /api/enrollments/:courseId`, `GET /api/enrollments/my-courses`, `GET /api/enrollments/grades`, `POST/DELETE /api/courses/:id/waitlist`
- **GPA & Gradebook:** `GET /api/gpa/me`, `GET /api/gpa/policy`, `GET /api/gpa/courses/:courseId/gradebook`, `PUT /api/gpa/courses/:courseId/students/:studentId/grade`, `POST /api/gpa/courses/:courseId/publish-all`, `GET /api/gpa/admin/students`, `GET /api/gpa/admin/students/:studentId`, `PUT /api/gpa/admin/policy`, `POST /api/gpa/admin/recalculate`
- **Materials:** `POST /api/courses/:id/materials`, `GET /api/courses/:id/materials`, `GET /api/materials/:id/download`, `DELETE /api/materials/:id`
- **Announcements:** `POST /api/announcements`, `GET /api/courses/:id/announcements`, `GET /api/announcements/feed`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **Calendar:** `GET /api/calendar/events`
- **Assignments:** `POST/GET /api/courses/:id/assignments`, `POST /api/assignments/:id/submissions`, grading endpoints
- **Quizzes & Question Bank:** Quiz CRUD/publish/preview/close, Question Bank & Categories CRUD, `POST /api/quizzes/:id/attempts`, autosave, submit, manual essay grading, regrading, reports, and CSV export

---

## 7. Verification & Measurement

- **Automated Backend Tests (`node --test` + `esmock`):** Unit and route tests covering Auth, Users, Courses, Enrollments, Notifications/Calendar, Assignments, Quizzes (validation, grading, security), Waitlist & Grade Aggregation, Admin Audit Logs, Rate Limiting, Course Doctor Assignment, and GPA Engine/Policies.
- **Static & Build Verification (GitHub Actions):** `npx prisma generate --config prisma7.config.ts`, `node --check server.js`, `npm test`, `npx tsc -b`, and `npm run build` on every PR and push to `main`.
- **Cloud Verification:** Live deployment on Azure App Service (`HTTP 200`) synced with Azure Database for PostgreSQL Flexible Server.

---

## 8. Deferred / Future Enhancements (vs. Initial Long-Term Spec)

Compared against the initial long-term vision in [`PROJECT_SPECIFICATION.md`](PROJECT_SPECIFICATION.md), the following items were intentionally scoped out of Phases 1–2:
- **Teaching Assistant (TA) role** (`AUTH-06`, `ADM-04`, `ADM-09`): Simplified to 3 core roles (`STUDENT`, `DOCTOR`, `ADMIN`).
- **Attendance tracking** (`INS-08`, `INS-09`): Planned for a future release.
- **Financial balance & fees** (`STU-19`): Out of academic LMS scope for Phases 1–2.
- **Backend TypeScript migration:** Frontend uses TypeScript strictly; backend uses modular ESM JavaScript verified with `node --check` and automated tests.
