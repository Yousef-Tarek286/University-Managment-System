-- Add new AuditAction enum values for GPA & Gradebook auditing
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'GRADE_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'GRADE_PUBLISHED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'GPA_POLICY_UPDATED';

-- Create RepeatPolicy enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RepeatPolicy') THEN
    CREATE TYPE "RepeatPolicy" AS ENUM ('REPLACE_LATEST', 'REPLACE_HIGHEST', 'COUNT_BOTH');
  END IF;
END $$;

-- Add creditHours to Course
ALTER TABLE "Course"
  ADD COLUMN IF NOT EXISTS "creditHours" INTEGER NOT NULL DEFAULT 3;

-- Add final course grade fields to Enrollment
ALTER TABLE "Enrollment"
  ADD COLUMN IF NOT EXISTS "finalNumericalGrade" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "finalLetterGrade" TEXT,
  ADD COLUMN IF NOT EXISTS "finalGradePoints" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "isGradePublished" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "gradePublishedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "gradePublishedById" INTEGER,
  ADD COLUMN IF NOT EXISTS "gradeNotes" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Enrollment_gradePublishedById_fkey'
  ) THEN
    ALTER TABLE "Enrollment"
      ADD CONSTRAINT "Enrollment_gradePublishedById_fkey"
      FOREIGN KEY ("gradePublishedById") REFERENCES "User"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Create singleton GpaPolicy table
CREATE TABLE IF NOT EXISTS "GpaPolicy" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "gradingScale" JSONB NOT NULL,
  "standingThresholds" JSONB NOT NULL,
  "minPassingGrade" DOUBLE PRECISION NOT NULL DEFAULT 60,
  "repeatPolicy" "RepeatPolicy" NOT NULL DEFAULT 'REPLACE_LATEST',
  "includeFailedInGpa" BOOLEAN NOT NULL DEFAULT true,
  "includedStatuses" JSONB NOT NULL,
  "updatedById" INTEGER,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GpaPolicy_pkey" PRIMARY KEY ("id")
);
