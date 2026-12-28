import type { Prisma } from "../../generated/prisma/index.js";
import { prisma } from "../../db/prisma.js";

type MembershipDb = Pick<Prisma.TransactionClient, "organizationMemberRemoval">;

export async function lockOrganizationMemberships(tx: Prisma.TransactionClient, organizationId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id" = ${organizationId} FOR UPDATE`;
}

export async function hasOrganizationRemoval(
  organizationId: string,
  userId: string,
  db: MembershipDb = prisma,
): Promise<boolean> {
  return Boolean(await db.organizationMemberRemoval.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { id: true },
  }));
}

/**
 * Ends the course access that came with a membership: classes, seats, enrollments the organization funded,
 * and free enrollments in its private courses (joining a team records those as the learner's own).
 * A course the person paid for themselves stays theirs.
 */
export async function endOrganizationAccess(tx: Prisma.TransactionClient, organizationId: string, userId: string): Promise<void> {
  await tx.teachingClassMember.deleteMany({ where: { userId, class: { organizationId } } });
  await tx.organizationSeatAssignment.deleteMany({ where: { organizationId, userId, classId: null } });
  await tx.enrollment.updateMany({
    where: {
      userId,
      lifecycle: { in: ["ACTIVE", "COMPLETED"] },
      OR: [
        { organizationId },
        {
          course: { organizationId, visibility: "ORGANIZATION" },
          NOT: { payment: { is: { status: "SUCCEEDED", amountCents: { gt: 0 } } } },
        },
      ],
    },
    data: { lifecycle: "CANCELLED", status: "DROPPED" },
  });
}
