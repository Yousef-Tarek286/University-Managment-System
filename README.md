# UniPortal — University Learning Management & Academic Portal

A full-stack university learning management system designed to centralize academic and learning activities for **Students**, **Doctors (Instructors)**, and **Administrators**.

## Live Deployment

- **Production URL (Azure App Service):** https://ums-backend-api-b2anbecedse7ffhy.uaenorth-01.azurewebsites.net/
- **Database:** Azure Database for PostgreSQL Flexible Server
- **Storage:** Azure Blob Storage (course materials & attachments)
- **CI/CD:** GitHub Actions (`.github/workflows/ci-cd.yml` and `.github/workflows/tests.yml`)

> **Note:** On the first request after a period of inactivity, Azure App Service may take ~15–30 seconds to cold-start.

## Key Features

### Students
- Browse course catalog by **Lecture**, **Tutorial**, and **Lab** sections with conflict/section-matching rules
- Enroll, drop, and join/leave **course waitlists** (auto-promotion + notifications on drop)
- View aggregated **Grades Overview** across quizzes and assignments
- Download course materials (PDF / PPTX)
- Take Moodle-inspired **quizzes** (8 question types, countdown timer, autosave, flagging, automatic grading, and configurable review visibility)
- Submit **assignments** and view grades/feedback
- View **Academic Calendar**, **Course & University Announcements**, and **Notifications Center**

### Doctors (Instructors)
- View assigned courses and enrolled class rosters
- Upload and delete course materials
- Post course-specific announcements (automatically generates student notifications)
- Create, publish, edit, preview, and close **quizzes**; manage a reusable **Question Bank** with categories and random draws
- Manually grade essay questions, regrade attempts, view analytics/reports, and export results to CSV
- Create and manage **assignments** and grade student submissions

### Administrators
- Create, manage, and deactivate users (auto-incrementing year-based Student/Employee IDs, department dropdown, generated passwords)
- Manage **semesters**, **rooms**, and **section-based courses** (with per-section conflict checks)
- Assign, switch, or clear doctors on existing courses after creation
- Post system-wide announcements
- Inspect security **Audit Logs** (`/admin/audit-logs`) with filtering by action, user, and date

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, React Router, Axios
- **Backend:** Node.js 22 (ESM), Express 5, Prisma ORM 7 (`@prisma/adapter-pg`), JWT, bcrypt, `express-rate-limit`, Multer
- **Database & Cloud:** PostgreSQL (Azure Flexible Server), Azure Blob Storage, Azure App Service
- **Testing & CI/CD:** Node.js built-in test runner (`node --test` + `esmock`), GitHub Actions

## Local Setup

### Prerequisites
- Node.js 22+
- PostgreSQL database (local or Azure Database for PostgreSQL)

### 1. Backend
```bash
cd backend
npm install
```

Create `backend/.env` with your configuration:
```env
DATABASE_URL="postgresql://<USER>:<PASSWORD>@<HOST>:5432/postgres?sslmode=require"
JWT_SECRET="replace_with_a_strong_secret"
PORT=3000
CLIENT_ORIGIN="http://localhost:5173"

# Optional: Azure Blob Storage for course materials
AZURE_STORAGE_CONNECTION_STRING="DefaultEndpointsProtocol=https;..."
AZURE_STORAGE_CONTAINER_NAME="materials"
```

Generate the Prisma client, sync the schema, and start the server:
```bash
npx prisma generate --config prisma7.config.ts
npx prisma db push --config prisma7.config.ts
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

By default, Vite serves the frontend at `http://localhost:5173` and connects to the backend at `http://localhost:3000/api` (configurable via `VITE_API_URL`).

## Testing & Verification Commands

```bash
# Run backend automated test suite (10 test files)
cd backend
npm test

# Frontend TypeScript check & production build
cd frontend
npx tsc -b
npm run build
```

## Documentation

- [Software Requirements Specification (SRS)](docs/SRS.md)
- [UML & System Design Diagrams](docs/UML_DIAGRAMS.md) (Architecture, Use Case, Sequence, ERD)
- [Class Diagram (Markdown)](docs/CLASS_DIAGRAM.md) | [Class Diagram (HTML)](docs/class_diagram.html)
- [Work Breakdown Structure (WBS)](docs/WBS.md)
- [Quality Management Tool & Plan](docs/QUALITY_MANAGEMENT.md)
- [Minutes of Meeting (MoM)](docs/MINUTES_OF_MEETING.md)
- [Milestones & Scrum Meeting Notes](docs/MILESTONES_AND_SCRUM_NOTES.md)
- [Phase 1 Task Distribution](docs/TASK_DISTRIBUTION.md)
- [Phase 2 Task Distribution](docs/task_distribution_phase2.md)

## Team
- Yousef Tarek
- Mohamed Osama
- Mohamed Ahmed
