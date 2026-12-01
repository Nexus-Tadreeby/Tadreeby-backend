-- AlterTable
ALTER TABLE "TaskSubmission" ADD COLUMN     "files" JSONB,
ADD COLUMN     "liveUrl" TEXT,
ADD COLUMN     "repoUrl" TEXT;
