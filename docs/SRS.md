# Software Requirements Specification (SRS)
**University Learning Management & Academic Portal**

## 1. Introduction
This document specifies the functional and non-functional requirements, role-based access control (RBAC) matrix, and API summary for the University Learning Management & Academic Portal.

## 2. Functional Requirements
- **Authentication & User Management:** JWT login, role-based route protection, profile management, and admin user creation/activation.
- **Courses & Enrollment:** Semester management, course catalog browsing, capacity-enforced student enrollment, and doctor class rosters.
- **Course Materials:** Upload, listing, download, and deletion of PDF/PPTX lecture materials via cloud/local storage.
- **Announcements:** Course-specific and system-wide announcements with role-based authoring.
- **Notifications Center:** Real-time unread count badge, notification feed, and mark-as-read / mark-all-read actions.
- **Academic Calendar:** Aggregated schedule of semester dates, assignment due dates, and quiz dates.

## 3. Non-Functional Requirements
- **Security:** Passwords hashed with `bcrypt`; API routes protected by JWT (`authenticateToken`) and role checks (`authorizeRole`).
- **Usability:** Responsive layout supporting light and dark modes across desktop and mobile viewports.
- **Reliability:** PostgreSQL database managed via Prisma ORM with schema-level constraints.

## 4. Role-Based Access Control (RBAC) Matrix
| Feature | Student | Doctor | Admin |
| :--- | :---: | :---: | :---: |
| Browse & Enroll in Courses | ✅ | ❌ | ❌ |
| Upload / Delete Course Materials | ❌ | ✅ | ✅ |
| Download Course Materials | ✅ | ✅ | ✅ |
| Post Course Announcements | ❌ | ✅ | ✅ |
| Post System-Wide Announcements | ❌ | ❌ | ✅ |
| Manage Users & Semesters | ❌ | ❌ | ✅ |
| View Notifications & Calendar | ✅ | ✅ | ✅ |

## 5. API Summary
- **Auth:** `POST /api/auth/login`, `GET /api/auth/me`
- **Courses & Enrollments:** `GET /api/courses`, `POST /api/enrollments`, `GET /api/enrollments/my-courses`
- **Materials:** `POST /api/courses/:id/materials`, `GET /api/courses/:id/materials`, `GET /api/materials/:id/download`, `DELETE /api/materials/:id`
- **Announcements:** `POST /api/announcements`, `GET /api/courses/:id/announcements`, `GET /api/announcements/feed`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **Calendar:** `GET /api/calendar/events`
