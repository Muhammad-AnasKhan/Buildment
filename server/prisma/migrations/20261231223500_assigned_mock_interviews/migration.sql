-- CreateTable
CREATE TABLE "AssignedMockInterview" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdById" TEXT,
    "organizationId" TEXT,
    "classId" TEXT,
    "courseId" TEXT,
    "chapterId" TEXT,
    "blockId" TEXT,
    "externalAssignmentId" VARCHAR(160),
    "externalMentorId" VARCHAR(160),
    "learnerId" TEXT,
    "learnerEmail" VARCHAR(320),
    "title" VARCHAR(160) NOT NULL,
    "interviewerRole" VARCHAR(120) NOT NULL,
    "interviewerName" VARCHAR(120),
    "learnerBrief" TEXT,
    "mentorInstructions" TEXT NOT NULL,
    "privateRubric" TEXT,
    "opening" VARCHAR(600),
    "mode" "VoiceSessionMode" NOT NULL DEFAULT 'INTERVIEW',
    "maxTurns" INTEGER NOT NULL DEFAULT 12,
    "maxMinutes" INTEGER NOT NULL DEFAULT 20,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssignedMockInterview_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "VoiceSession" ADD COLUMN "assignedInterviewId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "AssignedMockInterview_token_key" ON "AssignedMockInterview"("token");

-- CreateIndex
CREATE UNIQUE INDEX "AssignedMockInterview_organizationId_externalAssignmentId_key" ON "AssignedMockInterview"("organizationId", "externalAssignmentId");

-- CreateIndex
CREATE INDEX "AssignedMockInterview_createdById_createdAt_idx" ON "AssignedMockInterview"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "AssignedMockInterview_organizationId_learnerEmail_idx" ON "AssignedMockInterview"("organizationId", "learnerEmail");

-- CreateIndex
CREATE INDEX "AssignedMockInterview_learnerId_isActive_createdAt_idx" ON "AssignedMockInterview"("learnerId", "isActive", "createdAt");

-- CreateIndex
CREATE INDEX "AssignedMockInterview_learnerEmail_isActive_createdAt_idx" ON "AssignedMockInterview"("learnerEmail", "isActive", "createdAt");

-- CreateIndex
CREATE INDEX "AssignedMockInterview_classId_isActive_idx" ON "AssignedMockInterview"("classId", "isActive");

-- CreateIndex
CREATE INDEX "AssignedMockInterview_courseId_chapterId_blockId_idx" ON "AssignedMockInterview"("courseId", "chapterId", "blockId");

-- CreateIndex
CREATE INDEX "VoiceSession_assignedInterviewId_userId_idx" ON "VoiceSession"("assignedInterviewId", "userId");

-- AddForeignKey
ALTER TABLE "VoiceSession" ADD CONSTRAINT "VoiceSession_assignedInterviewId_fkey" FOREIGN KEY ("assignedInterviewId") REFERENCES "AssignedMockInterview"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedMockInterview" ADD CONSTRAINT "AssignedMockInterview_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedMockInterview" ADD CONSTRAINT "AssignedMockInterview_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedMockInterview" ADD CONSTRAINT "AssignedMockInterview_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
