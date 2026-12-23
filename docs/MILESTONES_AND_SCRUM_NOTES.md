# Milestones and scrum meeting notes

Project: University Learning Management & Academic Portal (`Yousef-Tarek286/University-Managment-System`)
Team: Yousef Tarek, Mohamed Osama, Mohamed Ahmed
Workflow: Agile / Scrum across 4 sprints (Phase 1 and Phase 2)

## Project milestones

| Milestone | Dates | Status | Deliverables and PRs |
| :--- | :--- | :--- | :--- |
| M1: Phase 1 MVP | 2026-11-27 to 2026-11-30 | Done | JWT auth and `AuthContext` (PR #1), shared layout and theme (PR #2), profile and admin user pages (PR #6, #22), course catalog and enrollment, doctor rosters, dashboards (PR #25), UI integration (PR #27) |
| M2: Azure migration and CI/CD | 2026-12-07 to 2026-12-10 | Done | Azure PostgreSQL, Blob Storage and App Service setup (PR #38, #39), `ci-cd.yml`, initial quizzes (PR #40), auto-generated user IDs (PR #43), calendar, notifications and SRS (PR #42) |
| M3: Phase 2 features | 2026-12-11 to 2026-12-15 | Done | Assignments and submissions with tests (PR #46), Moodle-inspired quiz system and question bank (PR #47), waitlist and grades overview (PR #49), dark mode and UI fixes (PR #50), doctor reassignment and user directory cleanup (PR #51) |
| M4: Security, testing, GPA and handover | 2026-12-16 to 2026-12-21 | Done | Audit logs and rate limiting (PR #52), notification auth fix and `/notifications` page (PR #53), removed broken `tests2.yml`, audit logs sidebar link, expanded backend tests (`testing`), updated docs (`documentation`), GPA and gradebook system (`GPA`) |

## Sprint 1: Phase 1 MVP (2026-11-27 to 2026-11-30)

### Finished since last meeting
- Picked the stack (React + TypeScript + Vite, Node.js + Express + Prisma, PostgreSQL) and wrote the initial `schema.prisma` so everyone could build in parallel.
- Set up the GitHub repo, feature branch workflow, and Phase 1 task split in `docs/TASK_DISTRIBUTION.md`.

### Problems faced and fixes
- Multiple layout and routing PRs stayed open at once and caused merge conflicts in `App.tsx` and `CourseDetailsPage.tsx`. We resolved them together and switched to smaller PRs after pulling `main`.
- Dashboard components needed the final return shape from `useAuth`, so Mohamed Osama finalized `AuthContext` in PR #1 the same day.
- One enrollment file was written in CommonJS while the backend uses ESM. We converted it to ESM during the merge into `main`.

### Task distribution
- Yousef Tarek: Semesters, courses, student registration (`STU-03`), capacity checks, doctor rosters, `MyCoursesPage`, and `AdminCoursesPage`.
- Mohamed Osama: JWT login (`AuthContext`), `authenticateToken` and `authorizeRole` middleware, `<ProtectedRoute>`, profile management (PR #6), and admin user management (PR #22).
- Mohamed Ahmed: `MainLayout` and light/dark theme toggle (PR #2), `CourseDetailsPage`, course materials upload/download, announcements feed, and student/doctor dashboards (PR #25).

Merged: PR #1, #2, #6, #22, #25, and #27.

## Sprint 2: Azure migration, CI/CD and scheduling (2026-12-07 to 2026-12-10)

### Finished since last meeting
- Phase 1 MVP (PR #1, #2, #6, #22, #25, #27) was merged. All three roles could log in, browse courses, register, upload materials, and post announcements locally.

### Problems faced and fixes
- Azure PostgreSQL firewall blocked local IPs and caused `500 Internal Server Error` on login. We added developer IPs to the firewall rules in Azure Portal.
- Azure for Students policy blocked creating an Azure Static Web App. We configured Express in `backend/server.js` to serve the built Vite app from `backend/public` on Azure App Service inside `ci-cd.yml`.
- After pulling `main`, local Prisma clients were out of date (`avatarUrl` errors). We started running `npx prisma generate --config prisma7.config.ts` after schema pulls and inside GitHub Actions.
- Manual student and employee numbers let admins create duplicates. We replaced them with auto-generated `STU-YYYY-XXXX` and `DOC-YYYY-XXXX` IDs, a department dropdown, and a password generator.

### Task distribution
- Yousef Tarek: Azure migration and `ci-cd.yml` (PR #38, #39), initial quizzes (PR #40), and auto-generated user IDs and account creation form updates (PR #43).
- Mohamed Ahmed: Academic calendar endpoint and page, initial notifications center, and initial SRS docs (PR #42).
- Mohamed Osama: `Assignment` and `Submission` Prisma schema design and test runner setup (`node --test` and `esmock`).

Merged: PR #38, #39, #40, #42, and #43.

## Sprint 3: Phase 2 features and testing (2026-12-11 to 2026-12-15)

### Finished since last meeting
- Azure PostgreSQL, Blob Storage, App Service, and `ci-cd.yml` were live.
- Initial quizzes, calendar, notifications UI, auto-generated IDs, and section scheduling were merged into `main`.

### Problems faced and fixes
- Several newer pages ignored shared CSS theme tokens and looked broken in dark mode. Yousef updated them to use the shared light/dark tokens in PR #50.
- `/api/notifications` routes were registered after `errorHandler`, missed `authenticateToken`, and read `?userId=` from the query string. We assigned the fix to Sprint 4 (PR #53).
- Over 20 old test courses cluttered the Azure database. We cleaned them up and recreated the active courses with proper Lecture/Lab/Tutorial section scheduling.
- Admin User Directory still showed deactivated accounts and two remove buttons. We hid inactive users from the active directory, blocked avatar edits on inactive users, and kept one `Remove` button (PR #51).

### Task distribution
- Yousef Tarek: Moodle-inspired quiz system and question bank with 8 question types, autosave, server-side grading, analytics, and CSV export (PR #47), waitlist with `FOR UPDATE` locking and grades overview (PR #49), dark mode and UI fixes (PR #50), and course doctor reassignment and user directory cleanup (PR #51).
- Mohamed Osama: Assignments and student submissions with `assignment.controller.test.js` and `assignment.service.test.js` (PR #46), then started security hardening (`AuditLog` and rate limiting).
- Mohamed Ahmed: Fix notification backend route ordering and auth, and build a `/notifications` page.

Merged: PR #46, #47, #49, #50, and #51.

## Sprint 4: Security hardening, testing, GPA and handover (2026-12-16 to 2026-12-21)

### Finished since last meeting
- Assignments, quiz system, waitlist and grades overview, UI fixes, doctor reassignment, and user directory cleanup were merged and synced to Azure PostgreSQL.

### Problems faced and fixes
- PR #52 added a duplicate `.github/workflows/tests2.yml` without `npx prisma generate --config prisma7.config.ts`, which failed on `main`. We removed it in `3326f8e`, keeping `tests.yml` and `ci-cd.yml`.
- Merging PR #52 caused a conflict on PR #53 in `frontend/src/App.tsx` because both PRs added imports on line 22. We kept both `NotificationsPage` and `AuditLogsPage` (`3023115`).
- `/admin/audit-logs` had no sidebar link in `MainLayout.tsx`. We added `Audit Logs` to `NAV_LINKS.ADMIN` (`9d60c17`).
- `/gpa` returned "Failed to load GPA report" until we ran `npx prisma db push --config prisma7.config.ts` to create `GpaPolicy` and the new `Enrollment` grade columns on Azure PostgreSQL. We also seeded 3 semesters of demo data with `backend/seed-gpa-demo.js`.
- `README.md` was missing the live URL, `SRS.md` was missing Phase 2 features, only the class diagram existed, and several Phase 1 modules had no tests. We added the missing docs and tests on `documentation` and `testing` and merged them into `main`.

### Task distribution
- Yousef Tarek: Reviewed and merged PR #52 and #53, removed `tests2.yml`, added the Audit Logs sidebar link, added backend tests on `testing` (auth, users, courses, enrollment, notifications and calendar), updated `README.md`, `SRS.md`, `UML_DIAGRAMS.md`, `CLASS_DIAGRAM.md`, and scrum notes on `documentation`, and built the GPA and gradebook system on `GPA` (with `gpa.test.js`).
- Mohamed Osama: Security hardening, `AuditLog` model, `AuditLogsPage`, rate limiting (`loginLimiter`, `passwordChangeLimiter`), and 3 test files (PR #52).
- Mohamed Ahmed: Fixed `/api/notifications` auth, scoping, and middleware order, auto-created notifications on announcements, fixed `/api/calendar/events` field names, and added `NotificationsPage` (PR #53).

### Handover items
- Warm up `https://ums-backend-api-b2anbecedse7ffhy.uaenorth-01.azurewebsites.net/` a couple of minutes before presenting and run a quick check on Admin, Doctor, and Student accounts.
- Stop the Azure App Service and PostgreSQL server after grading to save Azure for Students credits.
