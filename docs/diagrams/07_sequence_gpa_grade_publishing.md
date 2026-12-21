# 7. Sequence Diagram — Final Grade Publishing & Weighted GPA Calculation

Illustrates publishing a final course grade with `AuditLog` tracking, student notification, and server-side credit-weighted Semester GPA / CGPA calculation.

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

← [Back to Diagram Index](README.md)
