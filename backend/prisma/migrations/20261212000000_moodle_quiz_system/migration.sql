-- CreateEnum
CREATE TYPE "GradingMethod" AS ENUM ('HIGHEST', 'AVERAGE', 'FIRST', 'LAST');

-- CreateEnum
CREATE TYPE "ReviewVisibility" AS ENUM ('IMMEDIATE', 'AFTER_SUBMIT', 'AFTER_CLOSE', 'MANUAL_RELEASE', 'NEVER');

-- AlterEnum
ALTER TYPE "AttemptStatus" ADD VALUE IF NOT EXISTS 'PENDING_GRADING';
ALTER TYPE "AttemptStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- AlterEnum: QuestionType (map legacy MCQ -> MCQ_SINGLE safely)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'QuestionType' AND e.enumlabel = 'MCQ_SINGLE') THEN
        CREATE TYPE "QuestionType_new" AS ENUM (
            'MCQ_SINGLE',
            'MCQ_MULTI',
            'TRUE_FALSE',
            'SHORT_ANSWER',
            'NUMERICAL',
            'ESSAY',
            'MATCHING',
            'FILL_BLANK'
        );
        ALTER TABLE "public"."Question" ALTER COLUMN "questionType" DROP DEFAULT;
        ALTER TABLE "Question" ALTER COLUMN "questionType" TYPE "QuestionType_new"
            USING (
                CASE
                    WHEN "questionType"::text = 'MCQ' THEN 'MCQ_SINGLE'
                    ELSE "questionType"::text
                END::"QuestionType_new"
            );
        ALTER TYPE "QuestionType" RENAME TO "QuestionType_old";
        ALTER TYPE "QuestionType_new" RENAME TO "QuestionType";
        DROP TYPE "public"."QuestionType_old";
        ALTER TABLE "Question" ALTER COLUMN "questionType" SET DEFAULT 'MCQ_SINGLE';
    END IF;
END $$;

-- CreateTable QuestionCategory
CREATE TABLE IF NOT EXISTS "QuestionCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "courseId" INTEGER NOT NULL,
    "parentId" INTEGER,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable QuizQuestion
CREATE TABLE IF NOT EXISTS "QuizQuestion" (
    "id" SERIAL NOT NULL,
    "quizId" INTEGER NOT NULL,
    "questionId" INTEGER,
    "randomCategoryId" INTEGER,
    "isRandom" BOOLEAN NOT NULL DEFAULT false,
    "randomCount" INTEGER NOT NULL DEFAULT 1,
    "marks" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable AttemptQuestion
CREATE TABLE IF NOT EXISTS "AttemptQuestion" (
    "id" SERIAL NOT NULL,
    "attemptId" INTEGER NOT NULL,
    "questionId" INTEGER NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "marks" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "optionOrder" JSONB,
    "isFlagged" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AttemptQuestion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AttemptQuestion_attemptId_questionId_key" ON "AttemptQuestion"("attemptId", "questionId");

-- AlterTable Quiz
ALTER TABLE "Quiz"
    ADD COLUMN IF NOT EXISTS "allowBackNavigation" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "gradingMethod" "GradingMethod" NOT NULL DEFAULT 'HIGHEST',
    ADD COLUMN IF NOT EXISTS "instructions" TEXT,
    ADD COLUMN IF NOT EXISTS "maxAttempts" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "maxGrade" DOUBLE PRECISION NOT NULL DEFAULT 100,
    ADD COLUMN IF NOT EXISTS "passingGrade" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "questionsPerPage" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "showCorrectAnswersWhen" "ReviewVisibility" NOT NULL DEFAULT 'AFTER_CLOSE',
    ADD COLUMN IF NOT EXISTS "showFeedbackWhen" "ReviewVisibility" NOT NULL DEFAULT 'AFTER_SUBMIT',
    ADD COLUMN IF NOT EXISTS "showScoreWhen" "ReviewVisibility" NOT NULL DEFAULT 'IMMEDIATE',
    ADD COLUMN IF NOT EXISTS "shuffleOptions" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "shuffleQuestions" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable Question (safe backfill before dropping legacy quizId/marks/orderIndex)
ALTER TABLE "Question"
    ADD COLUMN IF NOT EXISTS "attachmentName" TEXT,
    ADD COLUMN IF NOT EXISTS "attachmentUrl" TEXT,
    ADD COLUMN IF NOT EXISTS "categoryId" INTEGER,
    ADD COLUMN IF NOT EXISTS "config" JSONB,
    ADD COLUMN IF NOT EXISTS "courseId" INTEGER,
    ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS "createdById" INTEGER,
    ADD COLUMN IF NOT EXISTS "defaultMarks" DOUBLE PRECISION NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "generalFeedback" TEXT,
    ADD COLUMN IF NOT EXISTS "title" TEXT,
    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'Question' AND column_name = 'quizId'
    ) THEN
        UPDATE "Question" qst
        SET
            "courseId" = q."courseId",
            "createdById" = q."createdById",
            "defaultMarks" = COALESCE(qst."marks", 1),
            "updatedAt" = CURRENT_TIMESTAMP
        FROM "Quiz" q
        WHERE qst."quizId" = q."id";

        INSERT INTO "QuizQuestion" ("quizId", "questionId", "isRandom", "randomCount", "marks", "orderIndex")
        SELECT qst."quizId", qst."id", false, 1, COALESCE(qst."marks", 1), COALESCE(qst."orderIndex", 0)
        FROM "Question" qst
        WHERE qst."quizId" IS NOT NULL;

        ALTER TABLE "Question" DROP CONSTRAINT IF EXISTS "Question_quizId_fkey";
        ALTER TABLE "Question"
            DROP COLUMN "marks",
            DROP COLUMN "orderIndex",
            DROP COLUMN "quizId";
    END IF;
END $$;

ALTER TABLE "Question"
    ALTER COLUMN "courseId" SET NOT NULL,
    ALTER COLUMN "createdById" SET NOT NULL,
    ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable QuestionOption
ALTER TABLE "QuestionOption"
    ADD COLUMN IF NOT EXISTS "feedback" TEXT,
    ADD COLUMN IF NOT EXISTS "fraction" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "matchText" TEXT,
    ADD COLUMN IF NOT EXISTS "orderIndex" INTEGER NOT NULL DEFAULT 0;

-- AlterTable QuizAttempt
ALTER TABLE "QuizAttempt"
    ADD COLUMN IF NOT EXISTS "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "currentQuestionIndex" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "isPreview" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "maxScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "percentage" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "timeTakenSeconds" INTEGER;

UPDATE "QuizAttempt" qa
SET
    "expiresAt" = COALESCE(qa."submittedAt", qa."startedAt" + (q."durationMinutes" * INTERVAL '1 minute')),
    "maxScore" = COALESCE(NULLIF(qa."maxScore", 0), q."totalMarks", 0),
    "percentage" = CASE
        WHEN qa."score" IS NOT NULL AND COALESCE(q."totalMarks", 0) > 0
        THEN ROUND(((qa."score" / q."totalMarks") * 100)::numeric, 1)::double precision
        ELSE qa."percentage"
    END,
    "timeTakenSeconds" = CASE
        WHEN qa."submittedAt" IS NOT NULL AND qa."timeTakenSeconds" IS NULL
        THEN GREATEST(0, EXTRACT(EPOCH FROM (qa."submittedAt" - qa."startedAt"))::int)
        ELSE qa."timeTakenSeconds"
    END
FROM "Quiz" q
WHERE qa."quizId" = q."id" AND qa."expiresAt" IS NULL;

INSERT INTO "AttemptQuestion" ("attemptId", "questionId", "orderIndex", "marks", "isFlagged")
SELECT qa."id", qq."questionId", qq."orderIndex", qq."marks", false
FROM "QuizAttempt" qa
JOIN "QuizQuestion" qq ON qq."quizId" = qa."quizId" AND qq."questionId" IS NOT NULL
ON CONFLICT ("attemptId", "questionId") DO NOTHING;

ALTER TABLE "QuizAttempt" ALTER COLUMN "expiresAt" SET NOT NULL;

-- AlterTable StudentAnswer
ALTER TABLE "StudentAnswer"
    ADD COLUMN IF NOT EXISTS "answerJson" JSONB,
    ADD COLUMN IF NOT EXISTS "gradedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "gradedById" INTEGER,
    ADD COLUMN IF NOT EXISTS "graderFeedback" TEXT,
    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN "isCorrect" DROP NOT NULL,
    ALTER COLUMN "isCorrect" DROP DEFAULT;

ALTER TABLE "StudentAnswer" ALTER COLUMN "updatedAt" DROP DEFAULT;
ALTER TABLE "QuestionCategory" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "QuestionCategory_courseId_idx" ON "QuestionCategory"("courseId");
CREATE UNIQUE INDEX IF NOT EXISTS "QuestionCategory_courseId_name_key" ON "QuestionCategory"("courseId", "name");
CREATE INDEX IF NOT EXISTS "QuizQuestion_quizId_orderIndex_idx" ON "QuizQuestion"("quizId", "orderIndex");
CREATE INDEX IF NOT EXISTS "QuizQuestion_questionId_idx" ON "QuizQuestion"("questionId");
CREATE INDEX IF NOT EXISTS "AttemptQuestion_attemptId_orderIndex_idx" ON "AttemptQuestion"("attemptId", "orderIndex");
CREATE UNIQUE INDEX IF NOT EXISTS "AttemptQuestion_attemptId_questionId_key" ON "AttemptQuestion"("attemptId", "questionId");
CREATE INDEX IF NOT EXISTS "Question_courseId_categoryId_idx" ON "Question"("courseId", "categoryId");
CREATE INDEX IF NOT EXISTS "Question_questionType_idx" ON "Question"("questionType");
CREATE INDEX IF NOT EXISTS "QuestionOption_questionId_orderIndex_idx" ON "QuestionOption"("questionId", "orderIndex");
CREATE INDEX IF NOT EXISTS "Quiz_courseId_status_idx" ON "Quiz"("courseId", "status");
CREATE INDEX IF NOT EXISTS "QuizAttempt_quizId_studentId_idx" ON "QuizAttempt"("quizId", "studentId");
CREATE INDEX IF NOT EXISTS "QuizAttempt_status_idx" ON "QuizAttempt"("status");
CREATE UNIQUE INDEX IF NOT EXISTS "QuizAttempt_quizId_studentId_attemptNumber_key" ON "QuizAttempt"("quizId", "studentId", "attemptNumber");
CREATE INDEX IF NOT EXISTS "StudentAnswer_attemptId_idx" ON "StudentAnswer"("attemptId");

-- AddForeignKey
ALTER TABLE "QuestionCategory" ADD CONSTRAINT "QuestionCategory_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionCategory" ADD CONSTRAINT "QuestionCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "QuestionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "QuestionCategory" ADD CONSTRAINT "QuestionCategory_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "QuestionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_randomCategoryId_fkey" FOREIGN KEY ("randomCategoryId") REFERENCES "QuestionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AttemptQuestion" ADD CONSTRAINT "AttemptQuestion_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "QuizAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttemptQuestion" ADD CONSTRAINT "AttemptQuestion_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentAnswer" ADD CONSTRAINT "StudentAnswer_gradedById_fkey" FOREIGN KEY ("gradedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
