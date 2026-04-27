-- Add a normalized deadline field while keeping the original AI/user dueDate text.
ALTER TABLE "ActionItem" ADD COLUMN "dueDateNormalized" TEXT NOT NULL DEFAULT '';
