# 6. Sequence Diagram — Assignment Creation & Student Submission

Illustrates doctor course ownership validation and deadline-enforced student submissions.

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

← [Back to Diagram Index](README.md)
