import "dotenv/config";
import { seedInterviewTracks } from "./interview-tracks.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { SEED_COURSE, SEED_USERS } from "../src/shared/lib/seed-data.js";
import { SEED_DEV_PASSWORD } from "../src/shared/lib/seed-test-users.js";
import { hashPassword } from "../src/services/auth/password.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  await seedInterviewTracks(prisma);
  const mentorSeed = SEED_USERS.find((u) => u.role === "MENTOR");
  const menteeSeeds = SEED_USERS.filter((u) => u.role === "MENTEE");
  if (!mentorSeed) throw new Error("SEED_USERS must include exactly one MENTOR");

  const passwordHash = hashPassword(SEED_DEV_PASSWORD);
  await Promise.all(
    SEED_USERS.map((seed) => {
      const data = {
        emailVerified: new Date(),
        passwordHash,
        role: seed.role,
      };
      return prisma.user.upsert({
        where: { email: seed.email },
        update: data,
        create: { email: seed.email, name: seed.name, ...data },
      });
    })
  );

  const mentor = await prisma.user.findUniqueOrThrow({ where: { email: mentorSeed.email } });
  const mentees = await Promise.all(
    menteeSeeds.map((seed) => prisma.user.findUniqueOrThrow({ where: { email: seed.email } }))
  );

  const course = await prisma.course.upsert({
    where: { slug: SEED_COURSE.slug },
    update: { sequential: true, status: "PUBLISHED", publishedAt: new Date(), familySlug: SEED_COURSE.family,
      availableVariantSlugs: SEED_COURSE.availableVariantSlugs },
    create: {
      slug: SEED_COURSE.slug,
      title: SEED_COURSE.title,
      description: SEED_COURSE.description,
      projectGoal: SEED_COURSE.projectGoal,
      difficulty: SEED_COURSE.difficulty,
      estimatedHours: SEED_COURSE.estimatedHours,
      familySlug: SEED_COURSE.family,
      availableVariantSlugs: SEED_COURSE.availableVariantSlugs,
      status: "PUBLISHED",
      sequential: true,
      mentorId: mentor.id,
      publishedAt: new Date(),
    },
  });

  const enrollments = [mentor, ...mentees];
  await Promise.all(
    enrollments.map((user) =>
      prisma.enrollment.upsert({
        where: { courseId_userId: { courseId: course.id, userId: user.id } },
        update: {},
        create: { courseId: course.id, userId: user.id, status: "ASSIGNED" },
      })
    )
  );

  const admin = await prisma.user.findUnique({ where: { email: "admin@buildment.dev" } });
  const firstMentee = mentees[0];

  if (firstMentee) {
    await prisma.assignedMockInterview.upsert({
      where: { token: "demo-eng-manager-interview" },
      update: {
        createdById: mentor.id,
        learnerId: firstMentee.id,
        learnerEmail: firstMentee.email,
        courseId: course.id,
        isActive: true,
      },
      create: {
        token: "demo-eng-manager-interview",
        createdById: mentor.id,
        learnerId: firstMentee.id,
        learnerEmail: firstMentee.email,
        courseId: course.id,
        title: "Production Incident & Ownership Review",
        interviewerRole: "Engineering Manager",
        interviewerName: "Morgan",
        learnerBrief:
          "Walk through a production bug or scaling bottleneck you handled. Expect follow-up questions on ownership, trade-offs, and how you communicated with the team.",
        mentorInstructions:
          "Act as a calm, practical Engineering Manager hiring for a mid-level backend engineer. Probe specifically on what the candidate personally decided versus what their team did, how they verified the fix in production, and what trade-offs they weighed under deadline pressure.",
        privateRubric:
          "Strong candidates give a concrete incident with metrics, explain root cause clearly, own mistakes without blaming others, and name one follow-up safeguard they added.",
        opening:
          "Hi, I am Morgan, the Engineering Manager for the platform team. Thanks for joining. Walk me through a tricky production issue or system trade-off you personally owned recently.",
        mode: "INTERVIEW",
        maxTurns: 10,
        maxMinutes: 20,
      },
    });
  }

  console.log("Seeded:");
  if (admin) console.log(`  admin:   ${admin.email}`);
  console.log(`  mentor:  ${mentor.email}`);
  mentees.forEach((m) => console.log(`  mentee:  ${m.email}`));
  console.log(`  course:  ${course.slug} (${enrollments.length} enrollments, mentor included for dev preview)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
