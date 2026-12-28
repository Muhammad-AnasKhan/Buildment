BEGIN;

CREATE TABLE "InterviewSettings" (
    "id" TEXT PRIMARY KEY DEFAULT 'default' CHECK ("id" = 'default'),
    "defaultDurationSeconds" INTEGER NOT NULL DEFAULT 1500 CHECK ("defaultDurationSeconds" > 0),
    "inactivityTimeoutSeconds" INTEGER NOT NULL DEFAULT 60 CHECK ("inactivityTimeoutSeconds" > 0),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "InterviewSettings" DEFAULT VALUES;

ALTER TABLE "InterviewTrack" ADD COLUMN "durationSeconds" INTEGER CHECK ("durationSeconds" > 0);

ALTER TABLE "AiInterviewSession"
    ALTER COLUMN "blockId" DROP NOT NULL,
    ADD COLUMN "trackId" TEXT REFERENCES "InterviewTrack" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD COLUMN "configuredDurationSeconds" INTEGER,
    ADD COLUMN "configuredInactivitySeconds" INTEGER,
    ADD CONSTRAINT "interview_source" CHECK (
        ("blockId" IS NOT NULL AND "trackId" IS NULL AND
         "configuredDurationSeconds" IS NULL AND "configuredInactivitySeconds" IS NULL)
        OR
        ("blockId" IS NULL AND "trackId" IS NOT NULL AND
         "configuredDurationSeconds" IS NOT NULL AND "configuredInactivitySeconds" IS NOT NULL)
    );

CREATE INDEX "AiInterviewSession_userId_trackId_status_createdAt_idx"
    ON "AiInterviewSession" ("userId", "trackId", "status", "createdAt");
CREATE INDEX "AiInterviewSession_trackId_idx" ON "AiInterviewSession" ("trackId");

-- Use one read for both the preview and insertion, even if settings change between them.
CREATE FUNCTION interview_timing(track_id TEXT)
RETURNS TABLE ("durationSeconds" INTEGER, "inactivityTimeoutSeconds" INTEGER)
LANGUAGE SQL STABLE AS $$
    SELECT COALESCE(t."durationSeconds", s."defaultDurationSeconds"), s."inactivityTimeoutSeconds"
    FROM "InterviewTrack" t CROSS JOIN "InterviewSettings" s
    WHERE t.id = track_id AND t."isActive" AND s.id = 'default'
$$;

CREATE FUNCTION snapshot_interview_timing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW."trackId" IS NOT NULL THEN
            SELECT * INTO STRICT NEW."configuredDurationSeconds", NEW."configuredInactivitySeconds"
            FROM interview_timing(NEW."trackId");
        END IF;
    ELSIF NEW."trackId" IS DISTINCT FROM OLD."trackId"
       OR NEW."configuredDurationSeconds" IS DISTINCT FROM OLD."configuredDurationSeconds"
       OR NEW."configuredInactivitySeconds" IS DISTINCT FROM OLD."configuredInactivitySeconds" THEN
        RAISE EXCEPTION 'Interview track and timing are immutable';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER "snapshot_interview_timing"
BEFORE INSERT OR UPDATE OF "trackId", "configuredDurationSeconds", "configuredInactivitySeconds"
ON "AiInterviewSession" FOR EACH ROW EXECUTE FUNCTION snapshot_interview_timing();

COMMIT;
