# Minutes of Meeting (MoM) — UniPortal
**Project:** University Learning Management & Academic Portal (`Yousef-Tarek286/University-Managment-System`)  
**Team Members:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed

---

## Meeting 1 — Project Kickoff & Phase 1 Planning
- **Date:** 2026-11-27
- **Facilitator:** Yousef Tarek
- **Attendees:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed
- **Agenda:**
  1. Finalize project scope, tech stack, and Prisma database schema.
  2. Divide Phase 1 workload into three parallel tracks (`docs/TASK_DISTRIBUTION.md`).
  3. Set up GitHub repository branching rules and GitHub Project board.
- **Key Decisions:**
  - Use **React + TypeScript + Vite** (Frontend), **Node.js + Express + Prisma** (Backend), and **PostgreSQL** (Database).
  - Enforce feature-branch workflow (`feature/*`) with Pull Requests into `main`.
- **Action Items:**
  | Action Item | Owner | Linked Issues | Status |
  | :--- | :--- | :--- | :--- |
  | Implement JWT Auth, RBAC, User Profile & Admin Users | Mohamed Osama | #7, #8, #9, #10, #11 | Done |
  | Implement Courses, Semesters, Enrollment & Doctor Rosters | Yousef Tarek | #12, #13, #14, #15, #16 | Done |
  | Build MainLayout, Course Details, Materials, Announcements & Dashboards | Mohamed Ahmed | #17, #18, #19, #20, #21 | Done |

---

## Meeting 2 — Phase 1 Review & Phase 2 Sprint Planning
- **Date:** 2026-12-08
- **Facilitator:** Mohamed Ahmed
- **Attendees:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed
- **Agenda:**
  1. Review Phase 1 MVP deliverables and UI unification (`#26`, `#27`).
  2. Plan Phase 2 features, automated testing, CI/CD, and cloud migration (`docs/task_distribution_phase2.md`).
  3. Finalize `docs/SRS.md` and `README.md`.
- **Key Decisions:**
  - Migrate database, file storage, and hosting to **Azure** (Azure PostgreSQL, Azure Blob Storage, Azure App Service) via GitHub Actions (`ci-cd.yml`).
  - Require unit tests (`backend/tests/`) for new Phase 2 modules (Assignments & Quizzes).
- **Action Items:**
  | Action Item | Owner | Linked Issues / PRs | Status |
  | :--- | :--- | :--- | :--- |
  | Assignments & Student Submissions + Unit Tests | Mohamed Osama | #28, PR #46 | Merged |
  | Quizzes, Question Bank, Automated Grading & Analytics | Yousef Tarek | #31, #40, #47 | Done |
  | Azure Migration & CI/CD Pipeline (`ci-cd.yml`) | Yousef Tarek | #33, #37, #38, #39 | Done |
  | Notifications Center, Academic Calendar & SRS Docs | Mohamed Ahmed | #34, #35, #36, PR #42 | Done |

---

## Meeting 3 — Quality Management, WBS & Final Handover Sync
- **Date:** 2026-12-12
- **Facilitator:** Yousef Tarek
- **Attendees:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed
- **Agenda:**
  1. Review remaining open Phase 2 issues (`#29`, `#30`, `#32`, `#44`).
  2. Establish formal Project Management artifacts: **WBS**, **Quality Management Tool**, and **Minutes of Meeting**.
  3. Align WBS tasks and dependencies for Microsoft Project scheduling.
- **Key Decisions:**
  - Standardize quality gates around `.github/workflows/ci-cd.yml` and `tests.yml` (Node 22, `npm test`, `npx tsc -b`, `npm run build`).
  - Document the full WBS (`docs/WBS.md`) and Quality Management Plan (`docs/QUALITY_MANAGEMENT.md`) in the repository and link them to the UniPortal GitHub Project.
- **Action Items:**
  | Action Item | Owner | Linked Issue | Target |
  | :--- | :--- | :--- | :--- |
  | Complete Security Hardening & Admin Audit Logs | Mohamed Osama | #29 | Next Sprint |
  | Complete System Design & UML Diagrams | Mohamed Osama | #30 | Next Sprint |
  | Complete Course Waitlist & Student Grades Overview | Yousef Tarek | #32 | Next Sprint |
  | Improve Academic Schedule & Calendar Functionality | Mohamed Ahmed | #44 | Next Sprint |
  | Publish WBS, Quality Management Tool & MoM in `docs/` | All Team | GitHub Project | Done |
