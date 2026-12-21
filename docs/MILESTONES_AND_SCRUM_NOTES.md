# Milestones & Scrum Meeting Notes — UniPortal

**Project:** University Learning Management & Academic Portal (`Yousef-Tarek286/University-Managment-System`)  
**Team:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed  
**Methodology:** Agile / Scrum (4 Sprints across Phase 1 & Phase 2)

Each sprint below explicitly documents three items:
1. **What We Finished Since the Last Meeting**
2. **Problems Faced & How We Fixed Them**
3. **New Work Distributed (Everyone's Part)**

---

## 1. Project Milestones

| Milestone | Target Window | Status | Key Deliverables & Linked PRs |
| :--- | :--- | :---: | :--- |
| **M1 — Phase 1 Core MVP** | 2026-11-27 – 2026-11-30 | Completed | JWT Auth & `AuthContext` (PR #1), Shared Layout & Theme (PR #2), User Profile & Admin Controls (PR #6, #22), Student Course Registration & Enrollment, Doctor Rosters, Dashboards (PR #25), UI Integration (PR #27) |
| **M2 — Cloud Migration & CI/CD** | 2026-12-07 – 2026-12-10 | Completed | Azure PostgreSQL, Blob Storage & App Service migration (PR #38, #39), GitHub Actions `ci-cd.yml`, Initial Quizzes (PR #40), Auto-incrementing User IDs (PR #43), Calendar, Notifications & SRS (PR #42) |
| **M3 — Phase 2 Core Features** | 2026-12-11 – 2026-12-15 | Completed | Assignments & Submissions + Unit Tests (PR #46), Moodle-Inspired Quiz System & Question Bank (PR #47), Course Waitlist & Grades Overview (PR #49), UI Unification & Dark Mode Polish (PR #50), Admin Doctor Assignment & Account Removal Fix (PR #51) |
| **M4 — Security, QA, GPA & Handover** | 2026-12-16 – 2026-12-21 | Completed | Audit Logs & Auth Rate Limiting (PR #52), Authenticated Notification System & `/notifications` page (PR #53), CI workflow cleanup (`tests2.yml`), Admin Audit Logs sidebar link, Expanded Backend Test Suite (`testing`), Updated Documentation (`documentation`), Complete **GPA & Academic Performance System** (`GPA`) |

---

## 2. Sprint 1 — Phase 1 MVP & Foundations (2026-11-27 – 2026-11-30)

### 1. What We Finished Since the Last Meeting
- Completed initial project kickoff, finalized the tech stack (**React + TypeScript + Vite**, **Node.js + Express + Prisma**, **PostgreSQL**), and established the shared canonical `schema.prisma` so all three members could work in parallel.
- Set up the GitHub repository, feature-branch workflow, and Phase 1 task distribution (`docs/TASK_DISTRIBUTION.md`).

### 2. Problems Faced & How We Fixed Them
- **Merge conflicts in `App.tsx` and `CourseDetailsPage.tsx`:** Occurred because multiple layout/routing PRs stayed open in parallel before rebasing. *Fix:* Resolved conflicts together and agreed to keep PRs smaller and pull `main` before opening PRs.
- **Auth context shape mismatch:** Dashboard components waited on the final `useAuth` return type from the login PR. *Fix:* Finalized the shared `AuthContext` interface in PR #1 the same day.
- **Module syntax mismatch in enrollment code:** One module used CommonJS while the backend runs ESM. *Fix:* Converted the enrollment module to ESM during the merge into `main`.

### 3. New Work Distributed (Everyone's Part)
- **Yousef Tarek (My Part):** Semesters, courses, student course registration (`STU-03`), capacity enforcement, doctor rosters, `MyCoursesPage`, and `AdminCoursesPage`.
- **Mohamed Osama:** JWT login/auth (`AuthContext`), `authenticateToken` / `authorizeRole` middleware, `<ProtectedRoute>`, user profile management (PR #6), and admin user management (PR #22).
- **Mohamed Ahmed:** Shared `MainLayout` & light/dark theme toggle (PR #2), `CourseDetailsPage`, course materials upload/download, announcements feed, and `StudentDashboard` / `DoctorDashboard` summaries (PR #25).

*Sprint 1 Outcome:* PR #1, #2, #6, #22, #25, and #27 merged into `main`.

---

## 3. Sprint 2 — Azure Migration, CI/CD & Scheduling (2026-12-07 – 2026-12-10)

### 1. What We Finished Since the Last Meeting
- Finished and merged the full **Phase 1 Core MVP** (PR #1, #2, #6, #22, #25, #27): all three roles could log in, browse courses, register, upload materials, and post announcements locally.

### 2. Problems Faced & How We Fixed Them
- **Azure PostgreSQL firewall blocked local dev IPs:** Developers received `500 Internal Server Error` on login. *Fix:* Whitelisted developer IPs in the Azure Portal firewall rules and documented the setup.
- **Azure Static Web Apps deployment blocked by policy:** Could not create a Static Web App under the student subscription policy. *Fix:* Configured Express in `backend/server.js` to serve the built Vite frontend from `backend/public` on **Azure App Service** inside `ci-cd.yml`.
- **Local Prisma client mismatch (`avatarUrl` errors):** After pulling `main`, local Prisma clients didn't match the updated schema. *Fix:* Standardized running `npx prisma generate --config prisma7.config.ts` and enforced it inside GitHub Actions workflows.
- **Duplicate/manual student & employee numbers:** Admins could accidentally assign duplicate IDs. *Fix:* Implemented auto-incrementing year-based IDs (`STU-YYYY-XXXX` / `DOC-YYYY-XXXX`), department dropdown, and password generator.

### 3. New Work Distributed (Everyone's Part)
- **Yousef Tarek (My Part):** Azure migration & GitHub Actions `ci-cd.yml` pipeline (PR #38, #39), initial Quizzes & Assessments feature (PR #40), and auto-incrementing user IDs + improved account creation (PR #43).
- **Mohamed Ahmed:** Academic Calendar aggregation endpoint & UI, initial Notifications Center, and initial SRS docs (PR #42).
- **Mohamed Osama:** Design `Assignment` and `Submission` Prisma schema and plan unit testing setup (`node --test` + `esmock`).

*Sprint 2 Outcome:* PR #38, #39, #40, #42, and #43 merged. Live Azure deployment pipeline operational.

---

## 4. Sprint 3 — Phase 2 Core Features & Testing (2026-12-11 – 2026-12-15)

### 1. What We Finished Since the Last Meeting
- Azure PostgreSQL, Blob Storage, App Service, and GitHub Actions `ci-cd.yml` were live.
- Initial Quizzes, Academic Calendar, Notifications UI, auto-incrementing IDs, and section-based scheduling were merged to `main`.

### 2. Problems Faced & How We Fixed Them
- **Visual drift on newly added pages:** Some new pages didn't use shared CSS design tokens and broke in dark mode. *Fix:* Unified all pages and components under UniPortal light/dark tokens in PR #50.
- **Notification routes registered after `errorHandler` & missing auth:** Discovered `/api/notifications` lacked `authenticateToken` and trusted `?userId=`. *Fix:* Scoped fix for Sprint 4 (PR #53).
- **Cluttered test courses on Azure DB & pre-section courses:** Over 20 old test courses accumulated. *Fix:* Cleaned up Azure PostgreSQL and rebuilt remaining courses with proper Lecture/Lab/Tutorial section scheduling.
- **Deactivated users still visible & duplicate Delete buttons:** Admin User Directory showed deactivated accounts and two remove buttons. *Fix:* Hid deactivated users from active directory, blocked avatar edits on inactive users, and kept a single `Remove` button (PR #51).

### 3. New Work Distributed (Everyone's Part)
- **Yousef Tarek (My Part):** Full Moodle-inspired Quiz System & Question Bank (8 question types, autosave, server-side grading, analytics, CSV export — PR #47), Course Waitlist with `FOR UPDATE` locking & Grades Overview (PR #49), UI polish & dark mode unification (PR #50), and Admin course doctor reassignment + User Directory cleanup (PR #51).
- **Mohamed Osama:** Assignments & Student Submissions with unit tests (`assignment.controller.test.js`, `assignment.service.test.js` — PR #46), and begin Security Hardening (`AuditLog` + rate limiting).
- **Mohamed Ahmed:** Fix notification backend routing/security and build a dedicated `/notifications` page.

*Sprint 3 Outcome:* PR #46, #47, #49, #50, and #51 merged cleanly into `main`.

---

## 5. Sprint 4 — Security Hardening, QA, GPA & Final Handover (2026-12-16 – 2026-12-21)

### 1. What We Finished Since the Last Meeting
- Assignments & Submissions, full Moodle-inspired Quiz System, Course Waitlist & Grades Overview, UI unification, and Admin doctor assignment/user cleanup were all merged and synced to Azure PostgreSQL.

### 2. Problems Faced & How We Fixed Them
- **Duplicate CI workflow (`tests2.yml`) failed on `main`:** Added in PR #52 without `npx prisma generate --config prisma7.config.ts`. *Fix:* Removed `.github/workflows/tests2.yml` (`3326f8e`), leaving `tests.yml` and `ci-cd.yml` green.
- **Merge conflict on PR #53 (`frontend/src/App.tsx`):** Both PR #52 and PR #53 added route imports at line 22. *Fix:* Resolved by keeping both `NotificationsPage` and `AuditLogsPage` imports (`3023115`).
- **Missing Admin sidebar link for Audit Logs:** `/admin/audit-logs` route existed without a nav link. *Fix:* Added **Audit Logs** to `NAV_LINKS.ADMIN` in `MainLayout.tsx` (`9d60c17`).
- **GPA dashboard failed with *"Failed to load GPA report"*:** New `GpaPolicy` table and `Enrollment` grade columns weren't pushed to Azure PostgreSQL yet. *Fix:* Ran `npx prisma db push --config prisma7.config.ts` and seeded realistic 3-semester GPA demo data (`backend/seed-gpa-demo.js`).
- **Documentation gaps vs. grading rubric:** `README.md` lacked live URL, `SRS.md` missed Phase 2 features, only Class Diagram existed, and Phase 1 features lacked tests. *Fix:* Created `documentation` and `testing` branches to fill every gap and merged into `main`.

### 3. New Work Distributed (Everyone's Part)
- **Yousef Tarek (My Part):** Reviewed & merged PR #52 and PR #53; fixed CI (`tests2.yml` removal); added Audit Logs sidebar link; expanded backend test suite (`testing` branch — Auth, Users, Courses, Enrollment, Notifications/Calendar); finalized `README.md`, `SRS.md`, `UML_DIAGRAMS.md`, `CLASS_DIAGRAM.md`, and Scrum notes (`documentation` branch); built and seeded the complete **GPA & Academic Performance System** (`GPA` branch, including `gpa.test.js`).
- **Mohamed Osama:** Implemented Security Hardening, `AuditLog` schema, `AuditLogsPage`, auth rate limiting (`loginLimiter`, `passwordChangeLimiter`), and 3 test files (PR #52).
- **Mohamed Ahmed:** Fixed `/api/notifications` auth/scoping/middleware order, auto-notifications on announcements, `/api/calendar/events` field names, and added `NotificationsPage` (PR #53).

*Sprint 4 Outcome:* All features, tests, CI/CD, live Azure deployment, and documentation are merged into `main` and ready for Tuesday's discussion.

### Final Pre-Discussion Action Items
- Close Issue #29 (`Phase 2: Security Hardening & Admin Audit Logs`).
- Warm up `https://ums-backend-api-b2anbecedse7ffhy.uaenorth-01.azurewebsites.net/` 2–3 minutes before presenting and run a quick smoke test across Admin, Doctor, and Student accounts.
- Stop Azure App Service and PostgreSQL server after grading to preserve Azure for Students credits.
