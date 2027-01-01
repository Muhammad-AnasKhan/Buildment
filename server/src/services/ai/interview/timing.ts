import { prisma, type Prisma } from "../../../db/prisma.js";
import type { SessionUser } from "../../../types/auth.js";
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from "../../../utils/errors.js";
import { interviewTiming, interviewTimingUpdate } from "../../../validations/interview-timing.js";
import { canAccessTeachSurface } from "../../auth/access-rules.js";

type Database = Prisma.TransactionClient;

export async function getInterviewTiming(trackId: string, db: Database = prisma) {
  const [row] = await db.$queryRaw<unknown[]>`SELECT * FROM interview_timing(${trackId}::text)`;
  if (!row) throw new NotFoundError("Interview timing is unavailable.", "INTERVIEW_TIMING_UNAVAILABLE");
  return interviewTiming.parse(row);
}

export async function readInterviewSettings(actor: Pick<SessionUser, "role"> | undefined, db: Database = prisma) {
  if (!actor) throw new UnauthorizedError();
  if (!canAccessTeachSurface(actor)) throw new ForbiddenError();
  const defaults = await db.interviewSettings.findUniqueOrThrow({
    where: { id: "default" },
    select: { defaultDurationSeconds: true, inactivityTimeoutSeconds: true },
  });
  const tracks = await db.interviewTrack.findMany({
    where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    select: { id: true, name: true, durationSeconds: true },
  });
  return { ...defaults, tracks };
}

export async function updateInterviewTiming(
  actor: Pick<SessionUser, "role"> | undefined,
  input: unknown,
  db: Database = prisma,
) {
  if (!actor) throw new UnauthorizedError();
  if (!canAccessTeachSurface(actor)) throw new ForbiddenError();
  const result = interviewTimingUpdate.safeParse(input);
  if (!result.success) throw new BadRequestError("Invalid interview timing.", "INVALID_INTERVIEW_TIMING");

  const change = result.data;
  if (change.scope === "global") {
    const { defaultDurationSeconds, inactivityTimeoutSeconds } = change;
    await db.interviewSettings.update({
      where: { id: "default" },
      data: { defaultDurationSeconds, inactivityTimeoutSeconds },
    });
    return;
  }

  const { count } = await db.interviewTrack.updateMany({
    where: { id: change.trackId },
    data: { durationSeconds: change.durationSeconds },
  });
  if (!count) throw new NotFoundError("Interview track not found.", "INTERVIEW_TRACK_NOT_FOUND");
}
