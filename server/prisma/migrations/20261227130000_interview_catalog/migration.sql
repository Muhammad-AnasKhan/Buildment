BEGIN;

CREATE TABLE "InterviewTrack" (
    "id" TEXT PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "questionGuidance" TEXT NOT NULL,
    "evaluationGuidance" TEXT NOT NULL,
    "rubricVersion" INTEGER NOT NULL DEFAULT 1 CHECK ("rubricVersion" > 0),
    "weakBelow" INTEGER NOT NULL DEFAULT 60 CHECK ("weakBelow" BETWEEN 0 AND 100),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "InterviewTrack_slug_key" ON "InterviewTrack" ("slug");
CREATE INDEX "InterviewTrack_isActive_sortOrder_idx" ON "InterviewTrack" ("isActive", "sortOrder");

CREATE TABLE "InterviewTopic" (
    "id" TEXT PRIMARY KEY,
    "trackId" TEXT NOT NULL REFERENCES "InterviewTrack" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "criteria" TEXT[] NOT NULL CHECK (cardinality("criteria") > 0),
    "weight" INTEGER NOT NULL CHECK ("weight" BETWEEN 1 AND 100),
    "sortOrder" INTEGER NOT NULL
);
CREATE UNIQUE INDEX "InterviewTopic_trackId_slug_key" ON "InterviewTopic" ("trackId", "slug");
CREATE INDEX "InterviewTopic_trackId_sortOrder_idx" ON "InterviewTopic" ("trackId", "sortOrder");

COMMIT;
