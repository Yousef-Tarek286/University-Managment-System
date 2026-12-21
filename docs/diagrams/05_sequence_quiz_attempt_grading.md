# 5. Sequence Diagram — Quiz Attempt, Autosave & Automated Grading

Illustrates answer-key redaction, autosave during timed attempts, server-side grading, manual essay handling, and `ReviewVisibility` enforcement.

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

← [Back to Diagram Index](README.md)
