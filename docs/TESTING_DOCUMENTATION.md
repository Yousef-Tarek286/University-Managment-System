# Software Testing Documentation — UniPortal

This document maps UniPortal's automated test suite (**91 passing tests across 27 suites / 16 test files**) directly to the testing taxonomy in **Software Engineering Lectures 6–7 (Sommerville Chapter 8: Software Testing)**.

**Run command:**
```bash
cd backend
npm test
```

**Latest result:** `91 pass / 0 fail / 27 suites` (`~1.9s` via Node.js built-in test runner `node --test` + `esmock`).

---

## 1. Alignment with Lectures 6–7 (Sommerville Chapter 8)

| Lecture Concept | Status in UniPortal | How We Implemented / Handle It |
| :--- | :---: | :--- |
| **Static Verification / Inspections** | Implemented | Code reviews via Pull Requests, TypeScript static checks (`npx tsc -b`), and Node syntax checks (`node --check server.js`) in CI. |
| **Dynamic Verification (Testing)** | Implemented | `npm test` executes 91 automated tests against real service/controller/route logic with mocked DB (`esmock`). |
| **Validation Testing** (*expected use*) | Implemented | Verifies valid logins, quiz creation, grading math, GPA calculations, enrollment, waitlist promotion, and notification reads. |
| **Defect Testing** (*exposing invalid/edge cases*) | Implemented | Tests invalid IDs, out-of-range grades (`<0`, `>100`), expired quiz windows, duplicate attempts, full courses, archived courses, inactive users, and wrong roles. |
| **Automated Testing (Setup → Call → Assert)** | Implemented | Every test uses Node's `node:test` + `node:assert/strict`: sets up mock data/state, invokes the function/HTTP route, and asserts exact output/status codes. |
| **Unit Testing** | Implemented | Tests pure functions and single services in isolation (e.g., `resolveGradeFromScale`, `calculateGpaSummary`, `gradeQuestion`, `validateQuestion`, `aggregateStudentGrades`). |
| **Component & Interface Testing** | Implemented | Tests Express controllers, middleware, and HTTP route interfaces (parameter validation, null/missing inputs, status codes `400/401/403/404/409/429`). |
| **System / Use-Case Testing** | Partial | HTTP route tests in `auth.test.js`, `adminAuditAccess.test.js`, `rateLimiter.test.js`, and `communications.test.js` exercise middleware + routing together against an ephemeral `127.0.0.1` server. Full end-to-end browser tests (Playwright/Cypress) are not automated. |
| **Equivalence Partitioning & Boundary Testing** | Implemented | Tests across all 12 GPA grade bands (`A` through `F`), out-of-range boundaries (`-5`, `101`), `0` capacity, empty semesters (`[]`), and repeated attempts (`1` vs `2` attempts). |
| **Security Testing** | Implemented | RBAC enforcement (`401`/`403`), cross-student isolation (attempts & notifications), answer-key redaction during active quiz attempts, `passwordHash` stripping, `express-rate-limit` (`429`), and `AuditLog` verification. |
| **Regression Testing** | Implemented | All 91 tests run automatically on every PR and push to `main` via GitHub Actions (`.github/workflows/ci-cd.yml` and `.github/workflows/tests.yml`). |
| **Release Testing** | Implemented (Manual + CI) | CI builds the production frontend bundle (`vite build`) and deploys to Azure App Service (`HTTP 200` smoke test verified against live URL). |
| **Performance / Stress Testing** | Not Automated | Only rate-limiting flood behavior is automated (`rateLimiter.test.js`: 10 login / 5 password-change hits). Load/stress testing (e.g., k6/JMeter) is not implemented. |
| **User Testing (Alpha / Beta / Acceptance)** | Manual | Alpha/acceptance testing performed manually by team members across Student, Doctor, and Admin workflows on local and live Azure environments. |
| **Test-Driven Development (TDD)** | Partial | Most tests were written alongside or right after feature increments (test-first was not strictly enforced for every Phase 1 feature). |

---

## 2. Complete Catalog of Automated Test Files (16 Files, 91 Tests)

### 2.1 Authentication, Security & Audit Logs

| File | Tests | Lecture Type | What It Verifies |
| :--- | :---: | :--- | :--- |
| [`auth.test.js`](../backend/tests/auth.test.js) | 7 | Unit, Interface, Security | `authenticateToken` rejects missing (`401`), invalid (`401`), and inactive (`403`) tokens, attaches `req.user` on valid JWT; `authorizeRole` enforces roles (`403`); `GET /api/auth/me` strips `passwordHash`; `PUT /api/auth/change-password` validates length, wrong current password, and hashes update. |
| [`rateLimiter.test.js`](../backend/tests/rateLimiter.test.js) | 2 | Component, Security, Boundary | Verifies `loginLimiter` blocks the 11th attempt (`429`) and `passwordChangeLimiter` blocks the 6th attempt (`429`). |
| [`adminAuditAccess.test.js`](../backend/tests/adminAuditAccess.test.js) | 1 | Interface, System, Security | Starts an Express test server for `/api/admin/audit-logs`; verifies unauthenticated → `401`, Student → `403`, Doctor → `403`, Admin → `200`. |
| [`auditLog.test.js`](../backend/tests/auditLog.test.js) | 5 | Unit, Validation | Verifies `logAuditEvent` writes accurate records for `USER_CREATED`, `LOGIN`, `LOGIN_FAILED` (with null `userId`), `USER_DEACTIVATED`, and `COURSE_ARCHIVED`. |

### 2.2 Administration, Users & Courses

| File | Tests | Lecture Type | What It Verifies |
| :--- | :---: | :--- | :--- |
| [`user.test.js`](../backend/tests/user.test.js) | 4 | Component, Defect, Security | `getUsers` rejects invalid role filters (`400`); `createUser` generates `STU-YYYY-XXXX` / `DOC-YYYY-XXXX` IDs and logs `USER_CREATED`; rejects `ADMIN` creation (`400`) & duplicate emails (`409`); `updateUserStatus` deactivates users + logs `USER_DEACTIVATED`, blocks self-deactivation (`400`), returns `404` when missing. |
| [`course.test.js`](../backend/tests/course.test.js) | 4 | Unit, Defect, Security | Computes `remainingSeats` & `waitlistCount`; forbids unenrolled students and unassigned doctors from `getCourseById` (`403`); validates empty name, `0` capacity (`400`), duplicate code (`409`); auto-seeds preset rooms when table is empty. |
| [`courseDoctor.test.js`](../backend/tests/courseDoctor.test.js) | 4 | Unit, Defect | Assigns active doctor, clears doctor when `null`/empty, rejects non-doctor or inactive user (`400`), throws `404` when course missing. |

### 2.3 Enrollment, Waitlist & Grades Overview

| File | Tests | Lecture Type | What It Verifies |
| :--- | :---: | :--- | :--- |
| [`enrollment.test.js`](../backend/tests/enrollment.test.js) | 4 | Unit, Defect, Business Rules | Rejects invalid `courseId` (`400`), archived course (`400`), duplicate Lecture section (`409`), and mismatched Lab #2 when enrolled in Lecture #1 (`400`). |
| [`waitlistGrades.test.js`](../backend/tests/waitlistGrades.test.js) | 8 | Unit, Edge Case, Validation | Rejects joining waitlist when seats open (`400`) or duplicate join (`409`), FIFO position assignment, auto-promotion + notification on drop, leave waitlist (`200` / `404`); aggregates quiz + assignment grades by `gradingMethod` while hiding unreleased scores. |

### 2.4 Assignments & Communications

| File | Tests | Lecture Type | What It Verifies |
| :--- | :---: | :--- | :--- |
| [`assignment.controller.test.js`](../backend/tests/assignment.controller.test.js) | 4 | Interface, Component | Rejects invalid course ID / assignment ID, returns `201` on creation, returns assignments list. |
| [`assignment.service.test.js`](../backend/tests/assignment.service.test.js) | 10 | Unit, Defect, Security | Enforces course ownership (`403`), non-empty title, future deadline, positive `maxScore`, enrollment check, non-empty submission, and deadline enforcement. |
| [`communications.test.js`](../backend/tests/communications.test.js) | 3 | Interface, Security, Unit | Scopes notifications to `req.user.id`, blocks invalid ID (`400`) and other user's notification (`404`), tests `read-all`, deduplicates announcement recipients excluding author, and sorts calendar events chronologically. |

### 2.5 Moodle-Inspired Quiz System

| File | Tests | Lecture Type | What It Verifies |
| :--- | :---: | :--- | :--- |
| [`quiz.test.js`](../backend/tests/quiz.test.js) | 7 | Unit, Validation, Defect | Validates quiz creation & `totalMarks`, rejects missing title/questions/correct option, tests full/partial/zero score calculation, and duplicate attempt conflict (`409`). |
| [`quizGrading.test.js`](../backend/tests/quizGrading.test.js) | 8 | Unit, Equivalence Partition, Security | Validates all 8 question types (`MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, `SHORT_ANSWER`, `NUMERICAL`, `ESSAY`, `MATCHING`, `FILL_BLANK`), partial credit math, `PENDING_GRADING` for essays, `HIGHEST`/`AVERAGE`/`FIRST`/`LAST` grading policies, answer-key redaction, and `ReviewVisibility`. |
| [`quizSecurity.test.js`](../backend/tests/quizSecurity.test.js) | 7 | Security, Defect, State Transition | Blocks unassigned doctor (`403`), unenrolled student (`403`), expired quiz window (`400`), exceeded `maxAttempts` (`409`), cross-student attempt access (`403`), editing submitted attempt (`409`), and deleting bank questions with answers (`409`). |

### 2.6 GPA & Academic Performance System

| File | Tests | Lecture Type | What It Verifies |
| :--- | :---: | :--- | :--- |
| [`gpa.test.js`](../backend/tests/gpa.test.js) | 13 | Unit, Boundary, Security, Validation | Maps all 12 default grading bands (`A`–`F`), rejects `<0`/`>100`, resolves academic standing thresholds, computes exact worked example (`45.0 / 13 = 3.46`), computes true multi-semester weighted CGPA (never averaging semester GPAs), excludes unpublished/draft grades, toggles `includeFailedInGpa`, tests all 3 repeat policies (`REPLACE_LATEST`, `REPLACE_HIGHEST`, `COUNT_BOTH`), handles empty semesters and Lab/Tutorial dedup, verifies custom scales & revised published grades, validates policy payloads, blocks unauthorized doctors/students (`403`), and verifies `GRADE_PUBLISHED` audit log + student notification. |

---

## 3. Known Gaps & Honest Discussion Notes

If asked in the discussion what isn't covered by automated tests yet:
- **Frontend UI / E2E tests:** No automated Jest/Vitest/Playwright tests exist in `frontend/` — UI flows are verified manually and via TypeScript/build checks (`npx tsc -b`, `npm run build`).
- **Performance / Load testing:** No automated load/stress test suite (e.g., k6/Artillery); rate limiting is tested functionally.
- **TDD:** Not strictly followed for every early Phase 1 feature, though Phase 2 modules all ship with automated regression tests.
