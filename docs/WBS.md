# Work Breakdown Structure (WBS) — UniPortal
**Project:** University Learning Management & Academic Portal (`Yousef-Tarek286/University-Managment-System`)  
**Team:** Yousef Tarek, Mohamed Osama, Mohamed Ahmed  
**Methodology:** Iterative / Agile (Phase 1 Core + Phase 2 Advanced Features, Testing, CI/CD & Documentation)

---

## 1. WBS Hierarchy Overview

```text
1.0 UniPortal (University Management System)
├── 1.1 Project Initiation & Planning
│   ├── 1.1.1 Requirements Gathering & SRS Baseline
│   ├── 1.1.2 Database Schema & Architecture Design (Prisma + PostgreSQL)
│   ├── 1.1.3 Task Distribution & GitHub Project Setup
│   └── 1.1.4 Milestone: Planning & Design Sign-off
├── 1.2 Phase 1 — Core Academic Portal
│   ├── 1.2.1 Authentication & User Management (Mohamed Osama)
│   │   ├── 1.2.1.1 JWT Login & Bcrypt Password Hashing (#7)
│   │   ├── 1.2.1.2 Role-Based Route Protection (RBAC) (#8)
│   │   ├── 1.2.1.3 User Profile & Password Change (#9)
│   │   ├── 1.2.1.4 Admin User Management & ID Generation (#10, #43)
│   │   └── 1.2.1.5 Logout & Session Invalidation (#11)
│   ├── 1.2.2 Courses, Semesters & Enrollment (Yousef Tarek)
│   │   ├── 1.2.2.1 Course Browsing & Catalog (#12)
│   │   ├── 1.2.2.2 Student Enrollment & Capacity Enforcement (#13)
│   │   ├── 1.2.2.3 Enrolled Courses View (#14)
│   │   ├── 1.2.2.4 Admin Course & Semester Management (#15)
│   │   └── 1.2.2.5 Doctor Assigned Courses & Roster (#16)
│   ├── 1.2.3 Shared UI Shell, Materials & Announcements (Mohamed Ahmed)
│   │   ├── 1.2.3.1 MainLayout, Design System & Dark Mode (#17, #27)
│   │   ├── 1.2.3.2 Course Details Hub (#18, #45)
│   │   ├── 1.2.3.3 Course Materials Upload & Download (#19)
│   │   ├── 1.2.3.4 Announcements System (#20)
│   │   └── 1.2.3.5 Student & Doctor Dashboard Summaries (#21)
│   └── 1.2.4 Milestone: Phase 1 MVP Release
├── 1.3 Phase 2 — Assessments, Collaboration & Cloud Migration
│   ├── 1.3.1 Assignments & Student Submissions (#28) (Mohamed Osama)
│   ├── 1.3.2 Security Hardening & Admin Audit Logs (#29) (Mohamed Osama)
│   ├── 1.3.3 Quizzes, Question Bank & Automated Grading (#31, #47) (Yousef Tarek)
│   ├── 1.3.4 Course Waitlist & Student Grades Overview (#32) (Yousef Tarek)
│   ├── 1.3.5 In-App Notifications Center (#34) (Mohamed Ahmed)
│   ├── 1.3.6 Academic Calendar & Schedule (#35, #44) (Mohamed Ahmed)
│   └── 1.3.7 Milestone: Phase 2 Feature Complete
├── 1.4 Quality Management, Testing & CI/CD
│   ├── 1.4.1 Backend Unit & Security Tests (`node --test`)
│   ├── 1.4.2 Frontend TypeScript Check & Build Verification (`tsc -b`, `vite build`)
│   ├── 1.4.3 GitHub Actions CI/CD Pipeline (`.github/workflows/ci-cd.yml`, `tests.yml`) (#33)
│   ├── 1.4.4 Azure Cloud Database, Storage & App Service Deployment (#37)
│   └── 1.4.5 Milestone: Production Deployment & QA Sign-off
└── 1.5 Project Management & Documentation
    ├── 1.5.1 Software Requirements Specification (`docs/SRS.md`) (#36)
    ├── 1.5.2 UML & System Modeling (`docs/CLASS_DIAGRAM.md`, `docs/diagrams/`) (#30)
    ├── 1.5.3 Quality Management Tool & Checklist (`docs/QUALITY_MANAGEMENT.md`)
    ├── 1.5.4 Minutes of Meeting (`docs/MINUTES_OF_MEETING.md`)
    ├── 1.5.5 WBS & Microsoft Project Schedule (`docs/WBS.md`)
    └── 1.5.6 Milestone: Final Project Handover
```

---

## 2. Detailed WBS Schedule Table (Microsoft Project Ready)

| WBS Code | Task Name | Type | Duration | Predecessors | Assigned Resource(s) | GitHub Issue / Status |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **1.0** | **UniPortal (University Management System)** | Summary | **38 days** | — | All Team | Active |
| **1.1** | **Project Initiation & Planning** | Summary | **5 days** | — | All Team | Done |
| 1.1.1 | Requirements Gathering & SRS Baseline | Task | 2 days | — | Mohamed Ahmed, All | Done |
| 1.1.2 | Database Schema & Architecture Design | Task | 2 days | 1.1.1 | Mohamed Osama, Yousef Tarek | Done |
| 1.1.3 | Task Distribution & GitHub Project Setup | Task | 1 day | 1.1.2 | Yousef Tarek | Done |
| 1.1.4 | *Planning & Design Sign-off* | Milestone | 0 days | 1.1.3 | All Team | Done |
| **1.2** | **Phase 1 — Core Academic Portal** | Summary | **12 days** | 1.1.4 | All Team | Done |
| **1.2.1** | **Authentication & User Management** | Summary | **10 days** | 1.1.4 | Mohamed Osama | Done |
| 1.2.1.1 | JWT Login & Bcrypt Password Hashing | Task | 2 days | 1.1.4 | Mohamed Osama | #7 (Closed) |
| 1.2.1.2 | Role-Based Route Protection (RBAC) | Task | 2 days | 1.2.1.1 | Mohamed Osama | #8 (Closed) |
| 1.2.1.3 | User Profile & Password Change | Task | 2 days | 1.2.1.2 | Mohamed Osama | #9 (Closed) |
| 1.2.1.4 | Admin User Management & ID Generation | Task | 3 days | 1.2.1.2 | Mohamed Osama | #10, #43 (Closed) |
| 1.2.1.5 | Logout & Session Invalidation | Task | 1 day | 1.2.1.1 | Mohamed Osama | #11 (Closed) |
| **1.2.2** | **Courses, Semesters & Enrollment** | Summary | **11 days** | 1.1.4 | Yousef Tarek | Done |
| 1.2.2.1 | Course Browsing & Catalog | Task | 2 days | 1.2.1.2 | Yousef Tarek | #12 (Closed) |
| 1.2.2.2 | Student Enrollment & Capacity Enforcement | Task | 3 days | 1.2.2.1 | Yousef Tarek | #13 (Closed) |
| 1.2.2.3 | Enrolled Courses View | Task | 2 days | 1.2.2.2 | Yousef Tarek | #14 (Closed) |
| 1.2.2.4 | Admin Course & Semester Management | Task | 2 days | 1.2.1.2 | Yousef Tarek | #15 (Closed) |
| 1.2.2.5 | Doctor Assigned Courses & Roster | Task | 2 days | 1.2.2.2 | Yousef Tarek | #16 (Closed) |
| **1.2.3** | **Shared UI Shell, Materials & Announcements** | Summary | **11 days** | 1.1.4 | Mohamed Ahmed | Done |
| 1.2.3.1 | MainLayout, Design System & Dark Mode | Task | 3 days | 1.1.4 | Mohamed Ahmed | #17, #27 (Closed) |
| 1.2.3.2 | Course Details Hub | Task | 2 days | 1.2.3.1, 1.2.2.1 | Mohamed Ahmed | #18, #45 (Closed) |
| 1.2.3.3 | Course Materials Upload & Download | Task | 2 days | 1.2.3.2 | Mohamed Ahmed | #19 (Closed) |
| 1.2.3.4 | Announcements System | Task | 2 days | 1.2.3.2 | Mohamed Ahmed | #20 (Closed) |
| 1.2.3.5 | Student & Doctor Dashboard Summaries | Task | 2 days | 1.2.3.1, 1.2.2.3 | Mohamed Ahmed | #21 (Closed) |
| 1.2.4 | *Phase 1 MVP Release* | Milestone | 0 days | 1.2.1, 1.2.2, 1.2.3 | All Team | Done |
| **1.3** | **Phase 2 — Assessments & Cloud Features** | Summary | **14 days** | 1.2.4 | All Team | In Progress |
| 1.3.1 | Assignments & Student Submissions | Task | 5 days | 1.2.4 | Mohamed Osama | #28 (PR #46 merged) |
| 1.3.2 | Security Hardening & Admin Audit Logs | Task | 4 days | 1.3.1 | Mohamed Osama | #29 (Open) |
| 1.3.3 | Quizzes, Question Bank & Automated Grading | Task | 6 days | 1.2.4 | Yousef Tarek | #31, #47 (Closed) |
| 1.3.4 | Course Waitlist & Student Grades Overview | Task | 4 days | 1.3.3 | Yousef Tarek | #32 (Open) |
| 1.3.5 | In-App Notifications Center | Task | 4 days | 1.2.4 | Mohamed Ahmed | #34 (Closed) |
| 1.3.6 | Academic Calendar & Schedule | Task | 4 days | 1.3.5 | Mohamed Ahmed | #35 (Closed), #44 (Open) |
| 1.3.7 | *Phase 2 Feature Complete* | Milestone | 0 days | 1.3.1–1.3.6 | All Team | Pending |
| **1.4** | **Quality Management, Testing & CI/CD** | Summary | **5 days** | 1.3.3 | All Team | In Progress |
| 1.4.1 | Backend Unit & Security Tests (`node --test`) | Task | 2 days | 1.3.1, 1.3.3 | Mohamed Osama, Yousef Tarek | Done |
| 1.4.2 | Frontend TypeScript Check & Build Verification | Task | 1 day | 1.3.6 | Mohamed Ahmed, Yousef Tarek | Done |
| 1.4.3 | GitHub Actions CI/CD Pipeline Setup | Task | 1 day | 1.4.1, 1.4.2 | Yousef Tarek | #33 (Closed) |
| 1.4.4 | Azure Database, Storage & App Service Deployment | Task | 1 day | 1.4.3 | Yousef Tarek | #37 (Closed) |
| 1.4.5 | *Production Deployment & QA Sign-off* | Milestone | 0 days | 1.4.4 | All Team | Done |
| **1.5** | **Project Management & Documentation** | Summary | **4 days** | 1.3.7 | All Team | In Progress |
| 1.5.1 | Software Requirements Specification (`docs/SRS.md`) | Task | 1 day | 1.2.4 | Mohamed Ahmed | #36 (Closed) |
| 1.5.2 | UML & System Modeling (`docs/CLASS_DIAGRAM.md`) | Task | 1 day | 1.3.1 | Mohamed Osama | #30 (Open) |
| 1.5.3 | Quality Management Tool (`docs/QUALITY_MANAGEMENT.md`) | Task | 1 day | 1.4.3 | All Team | Active |
| 1.5.4 | Minutes of Meeting (`docs/MINUTES_OF_MEETING.md`) | Task | 0.5 days | 1.1.3 | All Team | Active |
| 1.5.5 | WBS & Microsoft Project Schedule (`docs/WBS.md`) | Task | 0.5 days | 1.1.3 | Yousef Tarek | Active |
| 1.5.6 | *Final Project Handover* | Milestone | 0 days | 1.5.1–1.5.5 | All Team | Pending |
