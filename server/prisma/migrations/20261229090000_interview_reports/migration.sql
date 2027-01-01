BEGIN;
ALTER TABLE "AiInterviewSession" ADD COLUMN "rubricSnapshot" JSONB;
CREATE TYPE "InterviewReportStatus" AS ENUM ('PENDING', 'EVALUATING', 'READY', 'FAILED');
CREATE TABLE "InterviewReport" (
  "sessionId" TEXT PRIMARY KEY REFERENCES "AiInterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "status" "InterviewReportStatus" NOT NULL DEFAULT 'PENDING',
  "runId" TEXT,
  "errorCode" TEXT,
  "overallScore" INTEGER CHECK ("overallScore" BETWEEN 0 AND 100),
  "scoringVersion" INTEGER,
  "rubricVersion" INTEGER,
  "model" TEXT,
  "result" JSONB,
  "evaluatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "report_ready_fields" CHECK (status <> 'READY' OR (
    "result" IS NOT NULL AND "overallScore" IS NOT NULL AND "evaluatedAt" IS NOT NULL
    AND "scoringVersion" IS NOT NULL AND "rubricVersion" IS NOT NULL AND model IS NOT NULL
  ))
);
CREATE INDEX "InterviewReport_status_updatedAt_idx" ON "InterviewReport" ("status", "updatedAt");
COMMIT;
