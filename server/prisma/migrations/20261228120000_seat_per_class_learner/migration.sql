-- A class seat assignment used to open the course for everyone in the class, even people who joined after the
-- seats ran out. Access now needs a seat row of your own. Learners who were already in the class when it was
-- assigned were counted against the pool but never got a row, so give them one. Later joiners either have a
-- row already or were refused a seat.
INSERT INTO "OrganizationSeatAssignment" ("id", "organizationId", "courseId", "userId", "assignedById", "createdAt")
SELECT gen_random_uuid()::text, a."organizationId", a."courseId", m."userId", a."assignedById", a."createdAt"
FROM "OrganizationSeatAssignment" a
JOIN "TeachingClassMember" m ON m."classId" = a."classId" AND m."joinedAt" <= a."createdAt"
WHERE a."classId" IS NOT NULL
ON CONFLICT DO NOTHING;
