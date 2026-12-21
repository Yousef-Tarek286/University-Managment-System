# System Design & UML Diagrams — UniPortal

Architectural and UML documentation for the **University Learning Management & Academic Portal**.  
**Browse individually:** [`docs/diagrams/`](diagrams/README.md) (one clean file per diagram for easy viewing & presentation).  
See also: [`CLASS_DIAGRAM.md`](CLASS_DIAGRAM.md) and [`class_diagram.html`](class_diagram.html) for the detailed UML Class Diagram.

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Client Browser"]
    UI["React 19 + TypeScript + Vite SPA"]
  end

  subgraph CI["GitHub Actions CI/CD"]
    GHA["Build, Typecheck, Test & Deploy"]
  end

  subgraph Azure["Microsoft Azure Cloud"]
    APP["Azure App Service\n(Node.js 22 / Express 5 API + Static SPA)"]
    DB[("Azure Database for PostgreSQL\nFlexible Server (Prisma 7)")]
    BLOB[("Azure Blob Storage\n(Course Materials)")]
  end

  UI -- "HTTPS / REST JSON (JWT Bearer)" --> APP
  APP -- "Parameterized SQL (@prisma/adapter-pg)" --> DB
  APP -- "Upload / Download Stream" --> BLOB
  GHA -- "Deploy bundle (ci-cd.yml)" --> APP
```

---

## 2. Use Case Diagram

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

## 3. Sequence Diagrams

### 3.1 Rate-Limited Login & Audit Logging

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

### 3.2 Course Enrollment, Waitlist & Auto-Promotion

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

### 3.3 Quiz Attempt, Autosave & Automated Grading

```mermaid
sequenceDiagram
  actor Student
  participant FE as QuizAttemptPage
  participant API as Quiz Controller / Service
  participant DB as PostgreSQL (Prisma)

  Student->>FE: Start Quiz
  FE->>API: POST /api/quizzes/:id/attempts
  API->>DB: Check enrollment, window, maxAttempts
  API->>DB: Create QuizAttempt + AttemptQuestions
  API-->>FE: Attempt payload (answer keys redacted)

  loop While taking quiz
    Student->>FE: Select / type answer or flag question
    FE->>API: PATCH /api/attempts/:attemptId/answers
    API->>DB: Verify ownership & not expired, upsert StudentAnswer
    API-->>FE: 200 Saved
  end

  Student->>FE: Confirm Submit
  FE->>API: POST /api/attempts/:attemptId/submit
  API->>DB: Grade objective questions server-side
  alt Contains ESSAY question
    API->>DB: Set status = PENDING_GRADING
  else All objective
    API->>DB: Set status = GRADED & compute percentage
  end
  API-->>FE: 200 Score / review payload (per ReviewVisibility)
```

### 3.4 Assignment Creation & Student Submission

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

### 3.5 Final Grade Publishing & Weighted GPA Calculation

```mermaid
sequenceDiagram
  actor Doctor
  actor Student
  participant API as GPA Service
  participant DB as PostgreSQL (Prisma)

  Doctor->>API: PUT /api/gpa/courses/:courseId/students/:studentId/grade (publish=true)
  API->>DB: Load active GpaPolicy & verify doctor owns course
  API->>API: Resolve letterGrade & gradePoints from scale
  API->>DB: Update Enrollment (isGradePublished=true)
  API->>DB: Insert AuditLog (GRADE_PUBLISHED)
  API->>DB: Insert Notification for Student
  API-->>Doctor: 200 Grade published

  Student->>API: GET /api/gpa/me
  API->>DB: Load student Enrollments + Semesters + GpaPolicy
  API->>API: Compute weighted Semester GPA & CGPA (published only, repeat policy applied)
  API-->>Student: 200 Full GPA report & academic standing
```

---

## 4. Entity-Relationship Diagram (Core Schema)

```mermaid
erDiagram
  USER ||--o{ COURSE : "teaches"
  USER ||--o{ ENROLLMENT : "enrolls"
  USER ||--o{ ENROLLMENT : "publishes_grade"
  USER ||--o{ COURSE_MATERIAL : "uploads"
  USER ||--o{ ANNOUNCEMENT : "posts"
  USER ||--o{ NOTIFICATION : "receives"
  USER ||--o{ QUIZ : "creates"
  USER ||--o{ QUIZ_ATTEMPT : "takes"
  USER ||--o{ SUBMISSION : "submits"
  USER ||--o{ AUDIT_LOG : "triggers"
  GPA_POLICY ||--o{ ENROLLMENT : "governs_calculation"

  SEMESTER ||--o{ COURSE : "contains"
  COURSE ||--o{ ENROLLMENT : "has"
  COURSE ||--o{ COURSE_MATERIAL : "has"
  COURSE ||--o{ ANNOUNCEMENT : "has"
  COURSE ||--o{ ASSIGNMENT : "has"
  COURSE ||--o{ QUIZ : "has"
  COURSE ||--o{ QUESTION_CATEGORY : "organizes"
  COURSE ||--o{ QUESTION : "owns"

  ASSIGNMENT ||--o{ SUBMISSION : "receives"

  QUESTION_CATEGORY ||--o{ QUESTION : "groups"
  QUESTION ||--o{ QUESTION_OPTION : "offers"
  QUIZ ||--o{ QUIZ_QUESTION : "includes"
  QUESTION ||--o{ QUIZ_QUESTION : "referenced_by"
  QUIZ ||--o{ QUIZ_ATTEMPT : "has"
  QUIZ_ATTEMPT ||--o{ ATTEMPT_QUESTION : "snapshots"
  QUIZ_ATTEMPT ||--o{ STUDENT_ANSWER : "records"
  QUESTION ||--o{ STUDENT_ANSWER : "answered_in"
```
