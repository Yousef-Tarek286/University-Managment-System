# UML & System Design Diagrams — Index

Open any diagram below individually for a clean, focused view (GitHub renders Mermaid automatically):

| # | Diagram | Purpose in the Project |
| :-: | :--- | :--- |
| 1 | [System Architecture](01_system_architecture.md) | Shows how the React SPA, Azure App Service, Azure PostgreSQL, Azure Blob Storage, and GitHub Actions CI/CD connect in production. |
| 2 | [Use Case Diagram](02_use_case.md) | Maps all 20 system capabilities across **Student**, **Doctor**, and **Admin**. |
| 3 | [Sequence: Login & Audit Logging](03_sequence_login_audit.md) | Shows rate-limited authentication, `bcrypt` verification, JWT issuance, and `AuditLog` tracking. |
| 4 | [Sequence: Enrollment & Waitlist](04_sequence_enrollment_waitlist.md) | Shows atomic `FOR UPDATE` row locking when dropping a course and auto-promoting the earliest waitlisted student. |
| 5 | [Sequence: Quiz Attempt & Grading](05_sequence_quiz_attempt_grading.md) | Shows answer-key redaction, autosave, server-side grading, manual essay handling, and `ReviewVisibility`. |
| 6 | [Sequence: Assignment Submission](06_sequence_assignment_submission.md) | Shows assignment creation and deadline-enforced student submissions. |
| 7 | [Sequence: GPA & Grade Publishing](07_sequence_gpa_grade_publishing.md) | Shows publishing a final grade, audit logging, student notification, and weighted CGPA calculation. |
| 8 | [Entity-Relationship Diagram (ERD)](08_erd.md) | Visualizes the relational PostgreSQL tables and foreign keys defined in `backend/prisma/schema.prisma`. |
| 9 | [Class Diagram (Markdown)](../CLASS_DIAGRAM.md) / [HTML](../class_diagram.html) | Full domain UML Class Diagram with all 19 Prisma models, 9 enums, and service methods. |

*(All diagrams are also combined in [`../UML_DIAGRAMS.md`](../UML_DIAGRAMS.md).)*
