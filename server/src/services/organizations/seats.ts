import type { SessionUser } from "../../types/auth.js";
import { prisma } from "../../db/prisma.js";
import { ConflictError, NotFoundError, UnprocessableError } from "../../utils/errors.js";
import { requireOrganizationAdmin } from "./members.js";
import { recordOrganizationEvent } from "./audit.js";
import { lockOrganizationMemberships } from "./membership-state.js";
import type { Prisma } from "../../generated/prisma/index.js";

type SeatDb = Pick<Prisma.TransactionClient, "organizationSeatAssignment">;

/**
 * One row with a userId is one seat in use. A row with a classId holds no seat itself: it marks a class whose
 * learners take a seat each when they join (or when the class is assigned), so a class can never use more
 * seats than the pool has.
 */
function occupiedSeats(organizationId: string, courseId: string, db: SeatDb = prisma): Promise<number> {
  return db.organizationSeatAssignment.count({ where: { organizationId, courseId, userId: { not: null } } });
}

/**
 * Locks the seat pool row until the transaction ends and returns the seat count read under that lock.
 * Reading the count before the transaction and writing it back would overwrite a seat purchase that
 * landed in between, so the count must come from this read. Returns null when no pool exists.
 */
async function lockSeatPool(tx: Prisma.TransactionClient, organizationId: string, courseId: string): Promise<number | null> {
  const rows = await tx.$queryRaw<{ seats: number }[]>`SELECT "seats" FROM "OrganizationSeatPool" WHERE "organizationId" = ${organizationId} AND "courseId" = ${courseId} FOR UPDATE`;
  return rows[0]?.seats ?? null;
}

async function requireAssignable(courseId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { organizationId: true, orgAssignable: true } });
  if (course && !course.organizationId && !course.orgAssignable) throw new UnprocessableError("The platform has turned off seat assignment for this course.", "COURSE_NOT_ASSIGNABLE");
}

export async function assignMemberSeat(user: SessionUser, organizationId: string, courseId: string, userId: string) {
  await requireOrganizationAdmin(user, organizationId);
  await requireAssignable(courseId);
  const member = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId, userId } }, select: { userId: true } });
  if (!member) throw new NotFoundError("That person is not in this organization.");
  const assignment = await prisma.$transaction(async (tx) => {
    // The locked read stops concurrent assignments from both taking the same last seat.
    const seats = await lockSeatPool(tx, organizationId, courseId);
    if (seats === null) throw new NotFoundError("No seats have been purchased for this course.");
    const exists = await tx.organizationSeatAssignment.findFirst({ where: { organizationId, courseId, userId } });
    if (exists) return exists;
    if (await occupiedSeats(organizationId, courseId, tx) >= seats) throw new ConflictError("No seats remain for this course.", "ORGANIZATION_SEATS_EXHAUSTED");
    return tx.organizationSeatAssignment.create({ data: { organizationId, courseId, userId, assignedById: user.id } });
  });
  await recordOrganizationEvent({ organizationId, actorId: user.id, action: "seat.assigned", summary: `Assigned a course seat to member ${userId}.`, metadata: { courseId, userId } });
  return assignment;
}

export async function assignClassSeat(user: SessionUser, organizationId: string, courseId: string, classId: string) {
  await requireOrganizationAdmin(user, organizationId);
  await requireAssignable(courseId);
  const classroom = await prisma.teachingClass.findFirst({ where: { id: classId, organizationId }, select: { id: true, courses: { where: { courseId }, select: { courseId: true } } } });
  if (!classroom) throw new NotFoundError("Class not found in this organization.");
  if (!classroom.courses.length) throw new UnprocessableError("Add this course to the class before assigning seats.");
  const assignment = await prisma.$transaction(async (tx) => {
    // Joining a class takes this lock first too, so nobody can join between reading the roster and seating it.
    await lockOrganizationMemberships(tx, organizationId);
    const seats = await lockSeatPool(tx, organizationId, courseId);
    if (seats === null) throw new NotFoundError("No seats have been purchased for this course.");
    const exists = await tx.organizationSeatAssignment.findFirst({ where: { organizationId, courseId, classId } });
    if (exists) return exists;
    const [roster, seated] = await Promise.all([
      tx.teachingClassMember.findMany({ where: { classId }, select: { userId: true } }),
      tx.organizationSeatAssignment.findMany({ where: { organizationId, courseId, userId: { not: null } }, select: { userId: true } }),
    ]);
    const hasSeat = new Set(seated.map((row) => row.userId));
    const unseated = roster.filter((row) => !hasSeat.has(row.userId));
    if (seated.length + unseated.length > seats) throw new ConflictError("There are not enough remaining seats for this class roster.", "ORGANIZATION_SEATS_EXHAUSTED");
    await tx.organizationSeatAssignment.createMany({ data: unseated.map(({ userId }) => ({ organizationId, courseId, userId, assignedById: user.id })) });
    return tx.organizationSeatAssignment.create({ data: { organizationId, courseId, classId, assignedById: user.id } });
  });
  await recordOrganizationEvent({ organizationId, actorId: user.id, action: "seat.assigned", summary: `Assigned course seats to class ${classId}.`, metadata: { courseId, classId } });
  return assignment;
}

/** Takes a seat back so someone else can use it, and ends the access it paid for. */
export async function releaseMemberSeat(user: SessionUser, organizationId: string, courseId: string, userId: string): Promise<void> {
  await requireOrganizationAdmin(user, organizationId);
  await prisma.$transaction(async (tx) => {
    await lockSeatPool(tx, organizationId, courseId);
    const released = await tx.organizationSeatAssignment.deleteMany({ where: { organizationId, courseId, userId } });
    if (!released.count) throw new NotFoundError("That person has no seat for this course.");
    // Progress is kept on the row. A course the person paid for themselves has no organizationId and stays theirs.
    await tx.enrollment.updateMany({
      where: { organizationId, courseId, userId, lifecycle: { in: ["ACTIVE", "COMPLETED"] } },
      data: { lifecycle: "CANCELLED", status: "DROPPED" },
    });
  });
  await recordOrganizationEvent({ organizationId, actorId: user.id, action: "seat.released", summary: `Took back a course seat from member ${userId}.`, metadata: { courseId, userId } });
}

/** Materialize an individual seat for a learner joining a class with a seat template. */
export async function reserveClassMemberSeats(userId: string, classId: string, transaction?: Prisma.TransactionClient) {
  const reserve = async (tx: Prisma.TransactionClient) => {
    const templates = (await tx.organizationSeatAssignment.findMany({ where: { classId }, select: { organizationId: true, courseId: true, assignedById: true } }))
      .sort((a, b) => a.organizationId.localeCompare(b.organizationId) || a.courseId.localeCompare(b.courseId));
    const pending: typeof templates = [];
    for (const template of templates) {
      // Same lock as the manual assignment, so two joins cannot take the last seat together.
      const seats = await lockSeatPool(tx, template.organizationId, template.courseId);
      if (seats === null) return false;
      const already = await tx.organizationSeatAssignment.findFirst({ where: { organizationId: template.organizationId, courseId: template.courseId, userId }, select: { id: true } });
      if (already) continue;
      if (await occupiedSeats(template.organizationId, template.courseId, tx) >= seats) return false;
      pending.push(template);
    }
    for (const template of pending) await tx.organizationSeatAssignment.create({ data: { ...template, userId } });
    return true;
  };
  return transaction ? reserve(transaction) : prisma.$transaction(reserve);
}

export async function organizationSeatInventory(user: SessionUser, organizationId: string) {
  await requireOrganizationAdmin(user, organizationId);
  const pools = await prisma.organizationSeatPool.findMany({ where: { organizationId }, include: { course: { select: { id: true, title: true, orgAssignable: true, pricingType: true, priceCents: true, currency: true } } }, orderBy: { course: { title: "asc" } } });
  const courseIds = pools.map((pool) => pool.courseId);
  const [freeRows, seated] = await Promise.all([
    prisma.courseOrganizationAccess.findMany({ where: { organizationId, courseId: { in: courseIds } }, select: { courseId: true } }),
    prisma.organizationSeatAssignment.findMany({
      where: { organizationId, courseId: { in: courseIds }, userId: { not: null } },
      orderBy: { createdAt: "asc" },
      select: { courseId: true, userId: true, user: { select: { name: true, email: true } } },
    }),
  ]);
  const freeAccess = new Set(freeRows.map((row) => row.courseId));
  return pools.map((pool) => {
    const holders = seated.filter((row) => row.courseId === pool.courseId).map((row) => ({ userId: row.userId!, name: row.user?.name ?? row.user?.email ?? "Unnamed" }));
    return {
      course: { id: pool.course.id, title: pool.course.title, assignable: pool.course.orgAssignable, freeForOrganization: freeAccess.has(pool.courseId), pricingType: pool.course.pricingType, priceCents: pool.course.priceCents, currency: pool.course.currency },
      purchased: pool.seats,
      assigned: holders.length,
      remaining: Math.max(0, pool.seats - holders.length),
      holders,
    };
  });
}
