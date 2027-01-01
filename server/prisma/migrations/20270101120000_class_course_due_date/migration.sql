-- One deadline for a whole course in a class. Module due dates stay separate.
ALTER TABLE "TeachingClassCourse" ADD COLUMN "dueAt" TIMESTAMP(3);
