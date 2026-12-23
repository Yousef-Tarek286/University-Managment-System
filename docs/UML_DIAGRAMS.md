# System Design & UML Diagrams — UniPortal

Architectural and UML documentation for the **University Learning Management & Academic Portal**.  
**Browse individually:** [`docs/diagrams/`](diagrams/README.md) (one clean file per diagram for easy viewing & presentation).  
See also: [`CLASS_DIAGRAM.md`](CLASS_DIAGRAM.md) and [`class_diagram.html`](class_diagram.html) for the detailed UML Class Diagram.

---

## 1. Use Case Diagram

```mermaid
flowchart LR
  Student(["Student"])
  Doctor(["Doctor (Instructor)"])
  Admin(["Administrator"])

  subgraph UniPortal["UniPortal System Boundary"]
    UC1["Login / Logout / Profile / Change Password"]
    UC2["View Notifications & Academic Calendar"]
    UC3["Browse Course Catalog (Sections)"]
    UC4["Enroll / Drop / Join & Leave Waitlist"]
    UC5["View Grades Overview"]
    UC6["Download Course Materials"]
    UC7["Take Quizzes (Autosave & Auto-Grade)"]
    UC8["Submit Assignments"]
    UC9["Upload / Delete Course Materials"]
    UC10["Post Course Announcements"]
    UC11["Manage Question Bank & Quizzes"]
    UC12["Grade Essays, Assignments & Export Reports"]
    UC13["Manage Users & Auto-Generated IDs"]
    UC14["Manage Semesters, Rooms & Section Courses"]
    UC15["Assign / Switch Course Doctors"]
    UC16["Post System-Wide Announcements"]
    UC17["View Admin Audit Logs"]
    UC18["View GPA Dashboard & Academic History"]
    UC19["Manage Course Gradebook & Publish Grades"]
    UC20["Configure GPA Policy & Override Grades"]
  end

  Student --> UC1
  Student --> UC2
  Student --> UC3
  Student --> UC4
  Student --> UC5
  Student --> UC6
  Student --> UC7
  Student --> UC8
  Student --> UC18

  Doctor --> UC1
  Doctor --> UC2
  Doctor --> UC3
  Doctor --> UC6
  Doctor --> UC9
  Doctor --> UC10
  Doctor --> UC11
  Doctor --> UC12
  Doctor --> UC19

  Admin --> UC1
  Admin --> UC2
  Admin --> UC3
  Admin --> UC6
  Admin --> UC9
  Admin --> UC10
  Admin --> UC13
  Admin --> UC14
  Admin --> UC15
  Admin --> UC16
  Admin --> UC17
  Admin --> UC19
  Admin --> UC20
```

---

## 2. Sequence Diagrams

### 2.1 Rate-Limited Login & Audit Logging

```mermaid
sequenceDiagram
  actor User
  participant FE as React Frontend
  participant RL as Rate Limiter
  participant API as Express Auth Route
  participant DB as PostgreSQL (Prisma)

  User->>FE: Submit email & password
  FE->>RL: POST /api/auth/login
  alt Limit exceeded (>10 requests)
    RL-->>FE: 429 Too many login attempts
  else Within limit
    RL->>API: Forward request
    API->>DB: Find user by email
    alt Invalid credentials or inactive user
      API->>DB: Insert AuditLog (LOGIN_FAILED)
      API-->>FE: 401 / 403 Error
    else Valid credentials
      API->>API: Verify bcrypt hash & sign JWT
      API->>DB: Insert AuditLog (LOGIN)
      API-->>FE: 200 OK (JWT token + user profile)
    end
  end
```

### 2.2 Course Enrollment, Waitlist & Auto-Promotion

```mermaid
sequenceDiagram
  actor S1 as Student A (Enrolled)
  actor S2 as Student B (Waitlisted)
  participant API as Express Enrollment Service
  participant DB as PostgreSQL (Prisma)

  S2->>API: POST /api/courses/:id/waitlist
  API->>DB: Verify course full & section rules
  DB-->>API: Insert Enrollment (status = WAITLISTED)
  API-->>S2: 201 Waitlisted

  S1->>API: DELETE /api/enrollments/:courseId
  API->>DB: BEGIN Transaction (SELECT ... FOR UPDATE)
  DB-->>API: Update Student A -> DROPPED
  DB-->>API: Find earliest WAITLISTED student (Student B)
  DB-->>API: Update Student B -> ENROLLED
  DB-->>API: Insert Notification for Student B
  API->>DB: COMMIT
  API-->>S1: 200 Dropped (Student B promoted)
```

### 2.3 Assignment Creation & Student Submission

```mermaid
sequenceDiagram
  actor Doctor
  actor Student
  participant API as Assignment Service
  participant DB as PostgreSQL (Prisma)

  Doctor->>API: POST /api/courses/:id/assignments
  API->>DB: Verify doctor owns course, valid dueDate & maxScore
  DB-->>API: Insert Assignment
  API-->>Doctor: 201 Created

  Student->>API: POST /api/assignments/:id/submissions
  API->>DB: Verify enrolled & before dueDate
  DB-->>API: Insert Submission (text / fileUrl)
  API-->>Student: 201 Submitted
```
