# UML diagrams index

Open any diagram below individually, or open [`index.html`](index.html) in your browser for an interactive viewer:

| # | Diagram | Purpose |
| :-: | :--- | :--- |
| 1 | [Use Case Diagram](02_use_case.md) | Maps all 20 system capabilities across Student, Doctor, and Admin. |
| 2 | [Sequence: Login and Audit Logging](03_sequence_login_audit.md) | Shows rate-limited authentication, `bcrypt` verification, JWT issuance, and `AuditLog` tracking. |
| 3 | [Sequence: Enrollment and Waitlist](04_sequence_enrollment_waitlist.md) | Shows `FOR UPDATE` row locking on drop and FIFO auto-promotion. |
| 4 | [Sequence: Quiz Attempt and Grading](05_sequence_quiz_attempt_grading.md) | Shows answer-key redaction, autosave, server-side grading, manual essay handling, and `ReviewVisibility`. |
| 5 | [Sequence: Assignment Submission](06_sequence_assignment_submission.md) | Shows assignment creation and deadline-enforced student submissions. |
| 6 | [Sequence: GPA and Grade Publishing](07_sequence_gpa_grade_publishing.md) | Shows final grade publishing, audit logging, notification, and weighted CGPA calculation. |
| 7 | [Class Diagram (Markdown)](../CLASS_DIAGRAM.md) / [HTML](../class_diagram.html) | Domain UML Class Diagram with all 19 Prisma models, 9 enums, and service methods. |

Combined file: [`../UML_DIAGRAMS.md`](../UML_DIAGRAMS.md).
