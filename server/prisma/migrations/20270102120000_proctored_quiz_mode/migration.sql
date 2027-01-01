-- Proctored quizzes: a browser mode that needs a live camera and the whole screen shared.

-- AlterEnum
ALTER TYPE "IntegrityMode" ADD VALUE IF NOT EXISTS 'PROCTORED';

-- AlterEnum
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'PROCTORING_STARTED';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'SCREEN_SHARE_STOPPED';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'SCREEN_WRONG_SURFACE';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'CAMERA_BLANK';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'CAMERA_FROZEN';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'VIRTUAL_CAMERA';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'DEVTOOLS';
ALTER TYPE "IntegrityEventType" ADD VALUE IF NOT EXISTS 'SHORTCUT_BLOCKED';

-- CreateEnum
CREATE TYPE "IntegritySnapshotKind" AS ENUM ('CAMERA', 'SCREEN');

-- AlterTable
ALTER TABLE "IntegritySnapshot" ADD COLUMN "kind" "IntegritySnapshotKind" NOT NULL DEFAULT 'CAMERA';

-- AlterTable
ALTER TABLE "IntegrityAttempt" ADD COLUMN "proctoredAt" TIMESTAMP(3);
