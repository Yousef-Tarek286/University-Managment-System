# UML Class Diagram Specification
**UniPortal — University Learning Management & Academic Portal**

This document provides the domain / conceptual **UML Class Diagram** mapped directly from [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) and the backend service/controller operations.

> **Note:** Because the backend uses functional Express.js modules rather than ES6 `class` declarations, each class below represents a Prisma domain model (with its schema attributes) paired with the core operations implemented in its corresponding controller/service module.

---

## 1. Visual UML Class Diagram

```mermaid
classDiagram
    direction TB

    %% ========================
    %% Enumerations
    %% ========================
    class Role {
        <<enumeration>>
        STUDENT
        DOCTOR
        ADMIN
    }

    class CourseStatus {
        <<enumeration>>
        ACTIVE
        ARCHIVED
    }

    class EnrollmentStatus {
        <<enumeration>>
        ENROLLED
        DROPPED
        COMPLETED
        WAITLISTED
    }

    class QuizStatus {
        <<enumeration>>
        DRAFT
        PUBLISHED
        CLOSED
    }

    class QuestionType {
        <<enumeration>>
        MCQ_SINGLE
        MCQ_MULTI
        TRUE_FALSE
        SHORT_ANSWER
        NUMERICAL
        ESSAY
        MATCHING
        FILL_BLANK
    }

    class AttemptStatus {
        <<enumeration>>
        IN_PROGRESS
        SUBMITTED
        PENDING_GRADING
        GRADED
        EXPIRED
    }

    class GradingMethod {
        <<enumeration>>
        HIGHEST
        AVERAGE
        FIRST
        LAST
    }

    class ReviewVisibility {
        <<enumeration>>
        IMMEDIATE
        AFTER_SUBMIT
        AFTER_CLOSE
        MANUAL_RELEASE
        NEVER
    }

    class AuditAction {
        <<enumeration>>
        LOGIN
        LOGIN_FAILED
        USER_CREATED
        USER_DEACTIVATED
        COURSE_ARCHIVED
        ROLE_CHANGED
        GRADE_UPDATED
        GRADE_PUBLISHED
        GPA_POLICY_UPDATED
    }

    class RepeatPolicy {
        <<enumeration>>
        REPLACE_LATEST
        REPLACE_HIGHEST
        COUNT_BOTH
    }

    %% ========================
    %% Core Domain Classes
    %% ========================
    class User {
        +Int id
        +String fullName
        +String email
        +String passwordHash
        +Role role
        +Boolean isActive
        +String department
        +String studentNumber
        +String employeeNumber
        +String avatarUrl
        +DateTime createdAt
        +DateTime updatedAt
        +login(email, password) JWT
        +changePassword(oldPass, newPass) Boolean
        +updateAvatar(file) User
        +deactivate() User
    }

    class Semester {
        +Int id
        +String name
        +DateTime startDate
        +DateTime endDate
        +Boolean isActive
        +Boolean registrationOpen
        +DateTime createdAt
        +DateTime updatedAt
        +activate() Semester
    }

    class Room {
        +Int id
        +String name
        +String building
        +String type
        +Int capacity
        +DateTime createdAt
    }

    class Course {
        +Int id
        +String courseName
        +String courseCode
        +String description
        +Int capacity
        +Int creditHours
        +CourseStatus status
        +Int semesterId
        +Int doctorId
        +String sessionType
        +String sectionNumber
        +String daysOfWeek
        +Int sessionsPerWeek
        +String startTime
        +String endTime
        +String room
        +DateTime startDate
        +DateTime endDate
        +DateTime createdAt
        +DateTime updatedAt
        +assignDoctor(doctorId) Course
        +archive() Course
        +checkSectionConflicts() Boolean
    }

    class Enrollment {
        +Int id
        +Int studentId
        +Int courseId
        +EnrollmentStatus status
        +DateTime enrollmentDate
        +Float finalNumericalGrade
        +String finalLetterGrade
        +Float finalGradePoints
        +Boolean isGradePublished
        +DateTime gradePublishedAt
        +Int gradePublishedById
        +String gradeNotes
        +enroll() Enrollment
        +dropAndPromoteWaitlist() Enrollment
        +joinWaitlist() Enrollment
        +leaveWaitlist() void
        +publishFinalGrade(score) Enrollment
    }

    class GpaPolicy {
        +Int id
        +Json gradingScale
        +Json standingThresholds
        +Float minPassingGrade
        +RepeatPolicy repeatPolicy
        +Boolean includeFailedInGpa
        +Json includedStatuses
        +Int updatedById
        +DateTime updatedAt
        +calculateGpaSummary() GpaReport
        +recalculateAllGrades() Object
    }

    class CourseMaterial {
        +Int id
        +String title
        +String description
        +String fileName
        +String filePath
        +String fileType
        +Int fileSize
        +Int courseId
        +Int uploadedById
        +DateTime createdAt
        +DateTime updatedAt
        +upload(file) CourseMaterial
        +download() Stream
        +delete() void
    }

    class Announcement {
        +Int id
        +String title
        +String content
        +Int courseId
        +Int createdById
        +DateTime createdAt
        +DateTime updatedAt
        +publishAndNotify() Announcement
    }

    class Notification {
        +Int id
        +Int userId
        +String title
        +String message
        +String type
        +Int relatedEntityId
        +Boolean isRead
        +DateTime createdAt
        +markAsRead() Notification
        +markAllAsRead(userId) void
    }

    class AuditLog {
        +Int id
        +Int userId
        +AuditAction action
        +String entityType
        +Int entityId
        +Json details
        +String ipAddress
        +DateTime createdAt
        +logAuditEvent(data) AuditLog
        +queryLogs(filters) AuditLog[]
    }

    %% ========================
    %% Assignments Domain
    %% ========================
    class Assignment {
        +Int id
        +String title
        +String description
        +DateTime dueDate
        +Float maxScore
        +Int courseId
        +DateTime createdAt
        +DateTime updatedAt
        +create(data) Assignment
    }

    class Submission {
        +Int id
        +Int assignmentId
        +Int studentId
        +String textContent
        +String fileUrl
        +DateTime submittedAt
        +Float score
        +String feedback
        +submit(payload) Submission
        +grade(score, feedback) Submission
    }

    %% ========================
    %% Quiz & Question Bank Domain
    %% ========================
    class Quiz {
        +Int id
        +String title
        +String description
        +String instructions
        +Int durationMinutes
        +Float totalMarks
        +Float maxGrade
        +Float passingGrade
        +DateTime startDate
        +DateTime endDate
        +QuizStatus status
        +Int maxAttempts
        +Boolean shuffleQuestions
        +Boolean shuffleOptions
        +Boolean allowBackNavigation
        +Int questionsPerPage
        +GradingMethod gradingMethod
        +ReviewVisibility showScoreWhen
        +ReviewVisibility showCorrectAnswersWhen
        +ReviewVisibility showFeedbackWhen
        +Int courseId
        +Int createdById
        +DateTime createdAt
        +DateTime updatedAt
        +publish() Quiz
        +close() Quiz
        +exportReportCsv() String
    }

    class QuestionCategory {
        +Int id
        +String name
        +String description
        +Int courseId
        +Int parentId
        +Int createdById
        +DateTime createdAt
        +DateTime updatedAt
    }

    class Question {
        +Int id
        +Int courseId
        +Int categoryId
        +Int createdById
        +String title
        +String questionText
        +QuestionType questionType
        +Float defaultMarks
        +String attachmentUrl
        +String attachmentName
        +String generalFeedback
        +Json config
        +DateTime createdAt
        +DateTime updatedAt
        +validateConfig() Boolean
    }

    class QuestionOption {
        +Int id
        +Int questionId
        +String optionText
        +Boolean isCorrect
        +String matchText
        +Float fraction
        +String feedback
        +Int orderIndex
    }

    class QuizQuestion {
        +Int id
        +Int quizId
        +Int questionId
        +Int randomCategoryId
        +Boolean isRandom
        +Int randomCount
        +Float marks
        +Int orderIndex
    }

    class QuizAttempt {
        +Int id
        +Int quizId
        +Int studentId
        +Int attemptNumber
        +DateTime startedAt
        +DateTime expiresAt
        +DateTime submittedAt
        +Float score
        +Float maxScore
        +Float percentage
        +Int timeTakenSeconds
        +AttemptStatus status
        +Boolean isReleased
        +Boolean isPreview
        +Int currentQuestionIndex
        +autosaveAnswer(questionId, answer) StudentAnswer
        +submitAndGrade() QuizAttempt
        +regrade() QuizAttempt
    }

    class AttemptQuestion {
        +Int id
        +Int attemptId
        +Int questionId
        +Int orderIndex
        +Float marks
        +Json optionOrder
        +Boolean isFlagged
    }

    class StudentAnswer {
        +Int id
        +Int attemptId
        +Int questionId
        +Int selectedOptionId
        +String answerText
        +Json answerJson
        +Boolean isCorrect
        +Float awardedMarks
        +String graderFeedback
        +Int gradedById
        +DateTime gradedAt
        +DateTime updatedAt
        +gradeManually(marks, feedback) StudentAnswer
    }

    %% ========================
    %% Relationships
    %% ========================
    Semester "1" --> "0..*" Course : contains
    User "0..1" --> "0..*" Course : teaches
    User "1" --> "0..*" Enrollment : enrolls
    Course "1" --> "0..*" Enrollment : has
    Course "1" --> "0..*" CourseMaterial : stores
    User "1" --> "0..*" CourseMaterial : uploads
    Course "0..1" --> "0..*" Announcement : scopes
    User "1" --> "0..*" Announcement : posts
    User "1" --> "0..*" Notification : receives
    User "0..1" --> "0..*" AuditLog : triggers

    Course "1" --> "0..*" Assignment : defines
    Assignment "1" --> "0..*" Submission : receives
    User "1" --> "0..*" Submission : submits

    Course "1" --> "0..*" Quiz : includes
    User "1" --> "0..*" Quiz : creates
    Course "1" --> "0..*" QuestionCategory : organizes
    QuestionCategory "0..1" --> "0..*" QuestionCategory : parent
    Course "1" --> "0..*" Question : owns
    QuestionCategory "0..1" --> "0..*" Question : groups
    User "1" --> "0..*" Question : authors
    Question "1" --> "0..*" QuestionOption : offers

    Quiz "1" --> "0..*" QuizQuestion : configures
    Question "0..1" --> "0..*" QuizQuestion : referenced by
    QuestionCategory "0..1" --> "0..*" QuizQuestion : random pool

    Quiz "1" --> "0..*" QuizAttempt : has
    User "1" --> "0..*" QuizAttempt : takes
    QuizAttempt "1" --> "0..*" AttemptQuestion : snapshots
    Question "1" --> "0..*" AttemptQuestion : included in
    QuizAttempt "1" --> "0..*" StudentAnswer : records
    Question "1" --> "0..*" StudentAnswer : answered by
    QuestionOption "0..1" --> "0..*" StudentAnswer : selected in
    User "0..1" --> "0..*" StudentAnswer : grades
```

---

## 2. Enumerations Summary

| Enum | Values |
| :--- | :--- |
| `Role` | `STUDENT`, `DOCTOR`, `ADMIN` |
| `CourseStatus` | `ACTIVE`, `ARCHIVED` |
| `EnrollmentStatus` | `ENROLLED`, `DROPPED`, `COMPLETED`, `WAITLISTED` |
| `QuizStatus` | `DRAFT`, `PUBLISHED`, `CLOSED` |
| `QuestionType` | `MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, `SHORT_ANSWER`, `NUMERICAL`, `ESSAY`, `MATCHING`, `FILL_BLANK` |
| `AttemptStatus` | `IN_PROGRESS`, `SUBMITTED`, `PENDING_GRADING`, `GRADED`, `EXPIRED` |
| `GradingMethod` | `HIGHEST`, `AVERAGE`, `FIRST`, `LAST` |
| `ReviewVisibility` | `IMMEDIATE`, `AFTER_SUBMIT`, `AFTER_CLOSE`, `MANUAL_RELEASE`, `NEVER` |
| `AuditAction` | `LOGIN`, `LOGIN_FAILED`, `USER_CREATED`, `USER_DEACTIVATED`, `COURSE_ARCHIVED`, `ROLE_CHANGED`, `GRADE_UPDATED`, `GRADE_PUBLISHED`, `GPA_POLICY_UPDATED` |
| `RepeatPolicy` | `REPLACE_LATEST`, `REPLACE_HIGHEST`, `COUNT_BOTH` |

---

## 3. Domain Modules Mapping

| Domain | Prisma Models | Key Backend Files |
| :--- | :--- | :--- |
| **Auth & Security** | `User`, `AuditLog` | `auth.routes.js`, `auth.middleware.js`, `rateLimiter.js`, `auditLog.controller.js`, `auditLogService.js` |
| **Administration** | `User`, `Semester`, `Room`, `Course` | `user.controller.js`, `course.controller.js`, `course.service.js`, `admin.routes.js` |
| **Enrollment & Grades** | `Enrollment`, `Notification` | `enrollment.controller.js`, `enrollment.service.js` |
| **GPA & Gradebook** | `GpaPolicy`, `Enrollment`, `Course`, `Semester`, `AuditLog` | `gpa.controller.js`, `gpa.service.js`, `gpa.routes.js` |
| **Materials & Comms** | `CourseMaterial`, `Announcement`, `Notification` | `backend/server.js` |
| **Assignments** | `Assignment`, `Submission` | `assignment.controller.js`, `assignment.service.js` |
| **Quiz System** | `Quiz`, `QuestionCategory`, `Question`, `QuestionOption`, `QuizQuestion`, `QuizAttempt`, `AttemptQuestion`, `StudentAnswer` | `quiz.controller.js`, `quiz.service.js` |
