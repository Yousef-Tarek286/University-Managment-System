# Milestones & Scrum Meeting Notes — UniPortal

**Project:** University Learning Management & Academic Portal (`Yousef-Tarek286/University-Managment-System`)  
**Team:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed  
**Methodology:** Agile / Scrum (4 Sprints across Phase 1 & Phase 2)  
**Companion Document:** See [`MINUTES_OF_MEETING.md`](MINUTES_OF_MEETING.md) for formal meeting minutes.

---

## 1. Project Milestones

| Milestone | Target Window | Status | Key Deliverables & Linked PRs |
| :--- | :--- | :---: | :--- |
| **M1 — Phase 1 Core MVP** | 2026-11-27 – 2026-11-30 | Completed | JWT Auth & `AuthContext` (PR #1), Shared Layout & Theme (PR #2), User Profile & Admin Controls (PR #6, #22), Student Course Registration & Enrollment, Doctor Rosters, Dashboards (PR #25), UI Integration (PR #27) |
| **M2 — Cloud Migration & CI/CD** | 2026-12-07 – 2026-12-10 | Completed | Azure PostgreSQL, Blob Storage & App Service migration (PR #38, #39), GitHub Actions `ci-cd.yml`, Initial Quizzes (PR #40), Auto-incrementing User IDs (PR #43), Calendar, Notifications & SRS (PR #42) |
| **M3 — Phase 2 Core Features** | 2026-12-11 – 2026-12-15 | Completed | Assignments & Submissions + Unit Tests (PR #46), Moodle-Inspired Quiz System & Question Bank (PR #47), Course Waitlist & Grades Overview (PR #49), UI Unification & Dark Mode Polish (PR #50), Admin Doctor Assignment & Account Removal Fix (PR #51) |
| **M4 — Security, QA & Final Handover** | 2026-12-16 – 2026-12-19 | Completed | Audit Logs & Auth Rate Limiting (PR #52), Authenticated Notification System & `/notifications` page (PR #53), CI workflow cleanup (`tests2.yml` removal), Live Azure DB sync, Admin Audit Logs sidebar link, Updated `README.md`, `SRS.md`, `UML_DIAGRAMS.md`, and `CLASS_DIAGRAM.md` |

---

## 2. Sprint 1 — Phase 1 MVP & Foundations (2026-11-27 – 2026-11-30)

### Sprint Planning (2026-11-27)
- **Sprint Goal:** Deliver a working Phase 1 MVP with authentication, role-based dashboards, course registration, materials, and announcements.
- **Commitments:**
  - **Mohamed Osama:** JWT authentication, `AuthContext`, profile management, admin user controls.
  - **Yousef Tarek:** Semesters, courses, enrollment & registration logic, doctor rosters.
  - **Mohamed Ahmed:** `MainLayout`, shared UI components, dashboards, course materials & announcements.

### Mid-Sprint Standup Summary (2026-11-28)
- **Yousef Tarek:**
  - *Done:* Aligned enrollment module to ESM; resolved merge conflicts in `server.js` and `feature/doctor-courses-roster`.
  - *Next:* Finalize student course registration (`STU-03`) and capacity checks.
  - *Blockers:* Minor merge conflicts in `App.tsx` and `CourseDetailsPage.tsx` after shared layout merge — resolved together with Mohamed Ahmed.
- **Mohamed Osama:**
  - *Done:* Merged Login/Auth PR #1 and finished JWT middleware.
  - *Next:* Open PR #6 for user profile management and password changes.
  - *Blockers:* None.
- **Mohamed Ahmed:**
  - *Done:* Merged `shared-layout` PR #2 with light/dark mode toggle.
  - *Next:* Complete `StudentDashboard` and `DoctorDashboard` summaries.
  - *Blockers:* Waiting for final `useAuth` shape from PR #1 (resolved same day).

### Sprint 1 Review (2026-11-30)
- **Completed:** PR #1, #2, #6, #22, #25, #27 merged into `main`. All three roles can log in and navigate their core workflows.
- **Carried Over:** Cloud hosting, automated testing, and Phase 2 interactive modules.

### Sprint 1 Retrospective
- **What went well:** Parallel feature branching worked smoothly; clear ownership prevented duplicated backend code.
- **What could improve:** `App.tsx` and `server.js` accumulated merge conflicts because PRs stayed open too long before rebasing.
- **Action Item:** Merge smaller PRs more frequently and pull `main` before opening PRs.

---

## 3. Sprint 2 — Azure Migration, CI/CD & Scheduling (2026-12-07 – 2026-12-10)

### Sprint Planning (2026-12-07)
- **Sprint Goal:** Move database and hosting to Azure, automate builds/deployments with GitHub Actions, and start Phase 2 features.
- **Commitments:**
  - **Yousef Tarek:** Azure migration (`azure-migration`), `ci-cd.yml` workflow, initial Quizzes & Assessments feature, auto-incrementing user IDs.
  - **Mohamed Ahmed:** Academic calendar, initial notifications center, SRS & Phase 2 documentation.
  - **Mohamed Osama:** Begin Assignments & Submissions backend design.

### Standup Highlights (2026-12-08)
- **Yousef Tarek:**
  - *Done:* Azure PostgreSQL Flexible Server and App Service configured; PR #38/#39 merged for CI/CD; PR #40 merged for initial quizzes.
  - *Next:* Improve account creation (`admin_control`) with auto-generated `STU-YYYY-XXXX` / `DOC-YYYY-XXXX` IDs, department dropdown, and password generator.
  - *Blockers:* Azure firewall blocked local dev IPs until allowed in portal; documented for team.
- **Mohamed Ahmed:**
  - *Done:* Implemented Academic Calendar aggregation endpoint and initial notification UI (PR #42).
  - *Next:* Refine section-based schedule UX and fix course details integration.
  - *Blockers:* Local `prisma generate` mismatch on `avatarUrl` after pulling `main` — resolved by regenerating Prisma client.
- **Mohamed Osama:**
  - *Done:* Finalized `Assignment` and `Submission` Prisma schema design.
  - *Next:* Build controller/service layer and unit tests using `node --test` and `esmock`.
  - *Blockers:* None.

### Sprint 2 Review (2026-12-09)
- **Completed:** PR #38, #39, #40, #42, and #43 merged. App Service live deployment pipeline operational.
- **Notes:** Decided to standardize Prisma 7 CLI invocations with `--config prisma7.config.ts`.

### Sprint 2 Retrospective
- **What went well:** Moving to Azure caught environment and SSL configuration issues early.
- **What could improve:** Remind teammates to run `npx prisma generate --config prisma7.config.ts` and `db push` whenever schema changes merge.
- **Action Item:** Enforce `prisma generate` inside all GitHub Actions workflows.

---

## 4. Sprint 3 — Phase 2 Core Features & Testing (2026-12-11 – 2026-12-15)

### Sprint Planning (2026-12-11)
- **Sprint Goal:** Complete all major Phase 2 academic features with automated backend tests and unified UI design.
- **Commitments:**
  - **Mohamed Osama:** Assignments & Submissions with unit tests (PR #46).
  - **Yousef Tarek:** Full Moodle-inspired Quiz System & Question Bank (PR #47), Course Waitlist & Grades Overview (PR #49), UI polish (PR #50), Admin course doctor reassignment & user directory cleanup (PR #51).
  - **Mohamed Ahmed:** Review notification bugs and prepare Phase 2 project management docs.

### Standup Highlights (2026-12-13)
- **Mohamed Osama:**
  - *Done:* PR #46 merged with `Assignment`/`Submission` endpoints and `assignment.controller.test.js` / `assignment.service.test.js`.
  - *Next:* Start Security Hardening (`AuditLog` model + `express-rate-limit`).
  - *Blockers:* None.
- **Yousef Tarek:**
  - *Done:* PR #47 merged (8 question types, Question Bank, autosave, server-side grading, manual essay grading, analytics & CSV export) and synced to Azure PostgreSQL. PR #49 merged (Waitlist with `FOR UPDATE` locking + Grades Overview).
  - *Next:* Unify light/dark design tokens across all new pages (PR #50) and add inline Doctor assignment dropdown on `AdminCoursesPage` (PR #51).
  - *Blockers:* None.
- **Mohamed Ahmed:**
  - *Done:* Identified that `/api/notifications` routes were registered after `errorHandler` and lacked `authenticateToken`.
  - *Next:* Fix notification routes, auto-create notifications on announcements, and build `/notifications` page.
  - *Blockers:* None.

### Sprint 3 Review (2026-12-15)
- **Completed:** PR #46, #47, #49, #50, and #51 merged. Test suite grew significantly with automated quiz grading, security, waitlist, and doctor-assignment tests. Cleaned up old test courses in Azure PostgreSQL.

### Sprint 3 Retrospective
- **What went well:** Using `node --test` + `esmock` made backend tests fast and runnable without hitting a live database.
- **What could improve:** Some newly added pages initially bypassed shared CSS tokens; PR #50 resolved the visual drift.
- **Action Item:** Always use the shared `api` client and theme tokens for new UI components.

---

## 5. Sprint 4 — Security Hardening, QA & Handover (2026-12-16 – 2026-12-19)

### Sprint Planning (2026-12-16)
- **Sprint Goal:** Harden security, fix notification system bugs, verify CI/CD & live Azure deployment, and finalize all Phase 2 documentation.

### Standup Highlights (2026-12-18)
- **Mohamed Osama:**
  - *Done:* Opened PR #52 with `AuditLog` schema, `AuditLogsPage`, `loginLimiter` / `passwordChangeLimiter`, and 3 new test files (`adminAuditAccess.test.js`, `auditLog.test.js`, `rateLimiter.test.js`).
  - *Review Note:* Duplicate workflow `tests2.yml` omitted `npx prisma generate --config prisma7.config.ts` and failed on `main`.
- **Mohamed Ahmed:**
  - *Done:* Opened PR #53 fixing `/api/notifications` middleware order, scoping queries to `req.user.id`, auto-generating announcement notifications, fixing `/api/calendar/events` field names, and adding `NotificationsPage`. Added `WBS.md`, `QUALITY_MANAGEMENT.md`, and `MINUTES_OF_MEETING.md`.
- **Yousef Tarek:**
  - *Done:* Reviewed & merged PR #52; removed duplicate `tests2.yml`; resolved merge conflict in `frontend/src/App.tsx` on PR #53 and merged it; verified Azure PostgreSQL schema sync and live App Service HTTP 200; added the **Audit Logs** sidebar link for admins.
  - *Next:* Finalize `README.md`, `SRS.md`, `UML_DIAGRAMS.md`, `CLASS_DIAGRAM.md`, and Scrum notes on `documentation` branch for final review.

### Sprint 4 Review & Final Handover (2026-12-19)
- **Completed:**
  - All feature branches merged cleanly into `main`.
  - Live Azure App Service & PostgreSQL database verified and in sync.
  - Complete documentation suite finalized (`README.md`, `SRS.md`, `UML_DIAGRAMS.md`, `CLASS_DIAGRAM.md`, `WBS.md`, `QUALITY_MANAGEMENT.md`, `MINUTES_OF_MEETING.md`, `MILESTONES_AND_SCRUM_NOTES.md`).
- **Pre-Demo Action Items:**
  - Run a final smoke test on the live Azure URL after merging `documentation`.
  - Close remaining completed GitHub issues (#29, #30).
  - Stop Azure App Service and PostgreSQL resources after grading to conserve Azure for Students credits.
