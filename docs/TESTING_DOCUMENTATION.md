# Testing documentation

All backend tests run with Node's built-in test runner (`node --test`) and `esmock` to mock Prisma, so the suite runs without touching the live database.

Run the tests from `backend/`:

```bash
cd backend
npm test
```

Current status: 91 tests passing across 16 files (27 suites).

## Testing types used

- Unit testing: checking individual functions and services in isolation with a mocked database (for example, GPA math in `gpa.test.js`).
- Component and interface testing: checking controllers, middleware, and HTTP status codes (`400`, `401`, `403`, `404`, `409`, `429`).
- Integration testing: running middleware and routes together on a temporary Express test server (for example, `adminAuditAccess.test.js`, `auth.test.js`, and `rateLimiter.test.js`).
- Validation testing: confirming normal valid inputs work as expected.
- Defect testing: sending invalid inputs (bad IDs, past deadlines, duplicate emails, archived courses) to verify errors are handled cleanly.
- Boundary and equivalence partitioning: testing edge values and grade/input groups (all 12 GPA grade bands, `-5` and `101`, capacity `0`, empty semesters, and the 10th vs. 11th login attempt).
- Security testing: checking role access (`401`/`403`), cross-student isolation, answer-key redaction, stripping `passwordHash`, rate limiting, and audit logs.
- Automated regression testing: running all 91 tests automatically in GitHub Actions on every PR and push to `main`.

## Test files

### Auth, security and audit logs

| File | Tests | What it checks |
| :--- | :---: | :--- |
| [`auth.test.js`](../backend/tests/auth.test.js) | 7 | Rejects missing, invalid, and inactive tokens; checks `authorizeRole`; strips `passwordHash` from `/api/auth/me`; validates and updates passwords on `/api/auth/change-password`. |
| [`rateLimiter.test.js`](../backend/tests/rateLimiter.test.js) | 2 | Blocks the 11th login attempt and the 6th password change attempt with `429`. |
| [`adminAuditAccess.test.js`](../backend/tests/adminAuditAccess.test.js) | 1 | Allows only admins on `/api/admin/audit-logs` (`401` unauthenticated, `403` student/doctor, `200` admin). |
| [`auditLog.test.js`](../backend/tests/auditLog.test.js) | 5 | Records `USER_CREATED`, `LOGIN`, `LOGIN_FAILED`, `USER_DEACTIVATED`, and `COURSE_ARCHIVED` audit events. |

### Users and courses

| File | Tests | What it checks |
| :--- | :---: | :--- |
| [`user.test.js`](../backend/tests/user.test.js) | 4 | Role filter validation; auto-generated `STU-YYYY-XXXX` and `DOC-YYYY-XXXX` IDs with audit logs; rejects creating admin accounts and duplicate emails; deactivates users while blocking self-deactivation. |
| [`course.test.js`](../backend/tests/course.test.js) | 4 | Remaining seat and waitlist counts; blocks unenrolled students and unassigned doctors from `getCourseById`; validates name, capacity, and duplicate codes; seeds preset rooms when empty. |
| [`courseDoctor.test.js`](../backend/tests/courseDoctor.test.js) | 4 | Assigns or clears a course doctor; rejects non-doctor or inactive users; returns `404` for missing courses. |

### Enrollment, waitlist and grades

| File | Tests | What it checks |
| :--- | :---: | :--- |
| [`enrollment.test.js`](../backend/tests/enrollment.test.js) | 4 | Rejects invalid course IDs, archived courses, duplicate lecture sections, and mismatched lab/tutorial sections. |
| [`waitlistGrades.test.js`](../backend/tests/waitlistGrades.test.js) | 8 | Rejects waitlisting when seats are open or on duplicates; FIFO ordering; auto-promotion and notification on drop; leaving the waitlist; quiz and assignment grade aggregation while hiding unreleased scores. |

### Assignments and communications

| File | Tests | What it checks |
| :--- | :---: | :--- |
| [`assignment.controller.test.js`](../backend/tests/assignment.controller.test.js) | 4 | Invalid course/assignment IDs, `201` on create, and listing assignments. |
| [`assignment.service.test.js`](../backend/tests/assignment.service.test.js) | 10 | Course ownership, non-empty titles, future deadlines, positive `maxScore`, enrollment checks, non-empty submissions, and deadline enforcement. |
| [`communications.test.js`](../backend/tests/communications.test.js) | 3 | Notification scoping to `req.user.id`, invalid IDs, ownership checks, `read-all`, deduplicated announcement recipients excluding the author, and calendar sorting. |

### Quiz system

| File | Tests | What it checks |
| :--- | :---: | :--- |
| [`quiz.test.js`](../backend/tests/quiz.test.js) | 7 | Quiz creation and `totalMarks`, missing title/questions/correct option validation, full/partial/zero scoring, and duplicate attempt prevention. |
| [`quizGrading.test.js`](../backend/tests/quizGrading.test.js) | 8 | Validation for all 8 question types, partial credit, essay `PENDING_GRADING` status, `HIGHEST`/`AVERAGE`/`FIRST`/`LAST` policies, answer-key redaction, and `ReviewVisibility`. |
| [`quizSecurity.test.js`](../backend/tests/quizSecurity.test.js) | 7 | Blocks unassigned doctors, unenrolled students, expired quizzes, extra attempts, cross-student access, editing submitted attempts, and deleting bank questions that already have answers. |

### GPA system

| File | Tests | What it checks |
| :--- | :---: | :--- |
| [`gpa.test.js`](../backend/tests/gpa.test.js) | 13 | All 12 grade bands, out-of-range grades, standing thresholds, weighted CGPA across multiple semesters, hiding draft grades, failed-course toggle, all 3 repeat policies, empty semesters, lab/tutorial credit deduplication, custom scales, revised published grades, policy validation, authorization, audit logs, and notifications. |
