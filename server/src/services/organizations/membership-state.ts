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
 * and free or unpaid enrollments in its private courses (joining a team records those as the learner's own).
 * A course the person paid for themselves stays theirs.
 */
export async function endOrganizationAccess(tx: Prisma.TransactionClient, organizationId: string, userId: string): Promise<void> {
  await tx.teachingClassMember.deleteMany({ where: { userId, class: { organizationId } } });
  await tx.organizationSeatAssignment.deleteMany({ where: { organizationId, userId, classId: null } });
  await tx.enrollment.updateMany({
    where: {
      userId,
      lifecycle: { in: ["ACTIVE", "COMPLETED", "PAYMENT_REQUIRED"] },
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

/**
 * Revokes open email invites and rejects pending join requests for a removed member so stale
 * requests cannot bring them back after an organization admin or platform admin removes them.
 */
export async function clearPendingMembershipRequests(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  actorId: string,
): Promise<void> {
  const removedUser = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (removedUser?.email) {
    await tx.organizationInvite.updateMany({
      where: { organizationId, email: removedUser.email.toLowerCase(), acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  await tx.organizationJoinRequest.updateMany({
    where: { organizationId, userId, status: "PENDING" },
    data: { status: "REJECTED", resolvedAt: new Date(), resolvedById: actorId },
  });
}
