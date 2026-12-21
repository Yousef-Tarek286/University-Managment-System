# 4. Sequence Diagram — Course Enrollment, Waitlist & Auto-Promotion

Illustrates race-condition-safe seat management using PostgreSQL row-level locking (`SELECT ... FOR UPDATE`), FIFO promotion, and automatic notifications.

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

← [Back to Diagram Index](README.md)
