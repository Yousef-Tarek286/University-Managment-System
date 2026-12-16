# Quality Management Tool & Plan — UniPortal
**Project:** University Learning Management & Academic Portal (`Yousef-Tarek286/University-Managment-System`)  
**Standard Alignment:** ISO/IEC 25010 (Software Quality Model) & IEEE 730 (Software Quality Assurance)

---

## 1. Quality Objectives & Metrics

| Quality Attribute | Metric / Target | Measurement Tool / Source | Current Status |
| :--- | :--- | :--- | :--- |
| **Functional Correctness** | 100% of P0/P1 acceptance criteria verified via unit & integration tests | `node --test tests/*.test.js` (`backend/tests/`) | Active (5 test suites) |
| **Type & Build Safety** | 0 TypeScript compilation errors & 0 Vite production bundle errors | `npx tsc -b && npm run build` (`frontend/`) | Passing in CI |
| **Syntax & Schema Integrity** | Valid Prisma client generation & Node syntax check before merge | `npx prisma generate --config prisma7.config.ts`, `node --check server.js` | Passing in CI |
| **Security & Access Control** | `bcrypt` password hashing, JWT `authenticateToken`, `authorizeRole`, enrollment checks | `quizSecurity.test.js`, `assignment.controller.test.js` | Verified |
| **CI/CD Reliability** | Automated build & test verification on every PR to `main` | `.github/workflows/ci-cd.yml` & `.github/workflows/tests.yml` | Active |
| **Code Review & Branch Hygiene** | 0 direct commits to `main`; all features merged via reviewed PRs | GitHub Pull Requests (`#1`–`#47`) | Enforced |

---

## 2. Automated Quality Gates (CI/CD Pipeline)

Every Pull Request targeting `main` must pass the following automated quality gates defined in [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml) and [`.github/workflows/tests.yml`](../.github/workflows/tests.yml):

1. **Gate 1 — Backend Schema & Syntax Check:**
   - `npm ci` in `backend/`
   - `npx prisma generate --config prisma7.config.ts`
   - `node --check server.js`
2. **Gate 2 — Backend Automated Test Suite (`npm test`):**
   - [`backend/tests/assignment.controller.test.js`](../backend/tests/assignment.controller.test.js) — Assignment controller RBAC, request validation, and error handling.
   - [`backend/tests/assignment.service.test.js`](../backend/tests/assignment.service.test.js) — Assignment creation, deadline enforcement, and student submission ownership.
   - [`backend/tests/quiz.test.js`](../backend/tests/quiz.test.js) — Core quiz creation and attempt rules.
   - [`backend/tests/quizGrading.test.js`](../backend/tests/quizGrading.test.js) — Automated grading logic for quiz attempts.
   - [`backend/tests/quizSecurity.test.js`](../backend/tests/quizSecurity.test.js) — Quiz access control, enrollment checks, and security boundaries.
3. **Gate 3 — Frontend TypeScript & Production Build:**
   - `npm ci` in `frontend/`
   - `npx tsc -b` (strict TypeScript compilation)
   - `npm run build` (Vite production bundle)
4. **Gate 4 — Deployment Readiness (on `push` to `main`):**
   - Bundles `frontend/dist/*` into `backend/public/` and deploys to Azure App Service (`azure/webapps-deploy@v3`).

---

## 3. Quality Assurance Checklist (Per Feature / PR)

Use this checklist before merging any Pull Request on GitHub:

- [ ] **Requirements Traceability:** Linked to a GitHub Issue (`Closes #<issue>`) and matches [`docs/SRS.md`](SRS.md).
- [ ] **RBAC & Security:** Routes protected by `authenticateToken` and `authorizeRole(...)`; sensitive inputs validated.
- [ ] **Database & Prisma:** Schema changes include a valid Prisma migration and `prisma generate` succeeds.
- [ ] **Unit / Integration Tests:** New backend logic includes tests in `backend/tests/*.test.js` and `npm test` passes.
- [ ] **Frontend Quality:** `npx tsc -b` and `npm run build` pass; works in both Light and Dark mode.
- [ ] **Peer Review:** At least one teammate reviews and approves the PR before merging to `main`.

---

## 4. Defect & Risk Tracking Matrix

| Risk / Defect Area | Severity | Mitigation / Quality Control | Owner |
| :--- | :---: | :--- | :--- |
| Concurrent course enrollment exceeding capacity | High | DB unique constraint `@@unique([studentId, courseId])` + transaction capacity check | Yousef Tarek |
| Unauthorized access to doctor/admin endpoints | Critical | `authenticateToken` + `authorizeRole` middleware + `quizSecurity.test.js` | Mohamed Osama |
| Late or duplicate assignment/quiz submissions | High | Server-side deadline & attempt checks tested in `assignment.service.test.js` & `quizGrading.test.js` | Mohamed Osama / Yousef Tarek |
| Frontend/Backend API mismatch in production | Medium | Same-origin `/api` build (`VITE_API_URL=/api`) tested in `ci-cd.yml` | Yousef Tarek / Mohamed Ahmed |
| Missing test coverage on remaining Phase 2 features | Medium | Add tests for Audit Logs (#29), Waitlist/Grades (#32), and Calendar (#44) before final handover | All Team |
