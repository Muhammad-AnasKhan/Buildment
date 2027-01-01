BEGIN;

ALTER TABLE "AiInterviewSession"
    ADD COLUMN "assignedInterviewId" TEXT REFERENCES "AssignedMockInterview" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD COLUMN "customTopic" VARCHAR(160);

ALTER TABLE "AiInterviewSession" DROP CONSTRAINT "interview_source";
ALTER TABLE "AiInterviewSession"
    ADD CONSTRAINT "interview_source" CHECK (
        ("blockId" IS NOT NULL AND "trackId" IS NULL AND "assignedInterviewId" IS NULL AND "customTopic" IS NULL AND
         "configuredDurationSeconds" IS NULL AND "configuredInactivitySeconds" IS NULL)
        OR
        ("blockId" IS NULL AND "trackId" IS NOT NULL AND "assignedInterviewId" IS NULL AND "customTopic" IS NULL AND
         "configuredDurationSeconds" IS NOT NULL AND "configuredInactivitySeconds" IS NOT NULL)
        OR
        ("blockId" IS NULL AND "trackId" IS NULL AND "assignedInterviewId" IS NOT NULL AND "customTopic" IS NULL AND
         "configuredDurationSeconds" IS NOT NULL AND "configuredInactivitySeconds" IS NOT NULL)
        OR
        ("blockId" IS NULL AND "trackId" IS NULL AND "assignedInterviewId" IS NULL AND "customTopic" IS NOT NULL AND
         "configuredDurationSeconds" IS NOT NULL AND "configuredInactivitySeconds" IS NOT NULL)
    );

DROP INDEX "one_active_track_per_learner";
CREATE UNIQUE INDEX "one_active_track_per_learner" ON "AiInterviewSession" ("userId")
    WHERE "requestId" IS NOT NULL
      AND ("trackId" IS NOT NULL OR "assignedInterviewId" IS NOT NULL OR "customTopic" IS NOT NULL)
      AND status = 'ACTIVE';

CREATE INDEX "AiInterviewSession_userId_assignedInterviewId_status_createdAt_idx"
    ON "AiInterviewSession" ("userId", "assignedInterviewId", "status", "createdAt");
CREATE INDEX "AiInterviewSession_assignedInterviewId_idx"
    ON "AiInterviewSession" ("assignedInterviewId");

CREATE OR REPLACE FUNCTION snapshot_interview_timing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW."trackId" IS NOT NULL THEN
            SELECT * INTO STRICT NEW."configuredDurationSeconds", NEW."configuredInactivitySeconds"
            FROM interview_timing(NEW."trackId");
        ELSIF NEW."assignedInterviewId" IS NOT NULL THEN
            SELECT GREATEST(120, a."maxMinutes" * 60), s."inactivityTimeoutSeconds"
            INTO STRICT NEW."configuredDurationSeconds", NEW."configuredInactivitySeconds"
            FROM "AssignedMockInterview" a CROSS JOIN "InterviewSettings" s
            WHERE a.id = NEW."assignedInterviewId" AND s.id = 'default';
        ELSIF NEW."customTopic" IS NOT NULL THEN
            SELECT s."defaultDurationSeconds", s."inactivityTimeoutSeconds"
            INTO STRICT NEW."configuredDurationSeconds", NEW."configuredInactivitySeconds"
            FROM "InterviewSettings" s
            WHERE s.id = 'default';
        END IF;
    ELSIF NEW."trackId" IS DISTINCT FROM OLD."trackId"
       OR NEW."assignedInterviewId" IS DISTINCT FROM OLD."assignedInterviewId"
       OR NEW."customTopic" IS DISTINCT FROM OLD."customTopic"
       OR NEW."configuredDurationSeconds" IS DISTINCT FROM OLD."configuredDurationSeconds"
       OR NEW."configuredInactivitySeconds" IS DISTINCT FROM OLD."configuredInactivitySeconds" THEN
        RAISE EXCEPTION 'Interview track and timing are immutable';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER "snapshot_interview_timing" ON "AiInterviewSession";
CREATE TRIGGER "snapshot_interview_timing"
BEFORE INSERT OR UPDATE OF "trackId", "assignedInterviewId", "customTopic", "configuredDurationSeconds", "configuredInactivitySeconds"
ON "AiInterviewSession" FOR EACH ROW EXECUTE FUNCTION snapshot_interview_timing();

COMMIT;
