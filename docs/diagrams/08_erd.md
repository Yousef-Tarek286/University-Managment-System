# 8. Entity-Relationship Diagram (ERD)

Visualizes the core relational PostgreSQL tables and foreign keys defined in [`backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma).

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

← [Back to Diagram Index](README.md)
