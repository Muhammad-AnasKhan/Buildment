import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "../../src/db/prisma.js";
import { getInterviewTiming, updateInterviewTiming } from "../../src/services/ai/interview/timing.js";

const mentor = { role: "MENTOR" } as const;
const admin = { role: "ADMIN" } as const;

it("checks platform permissions before parsing the update", async () => {
  await expect(updateInterviewTiming(undefined, {})).rejects.toMatchObject({ statusCode: 401 });
  await expect(updateInterviewTiming({ role: "MENTEE" }, {})).rejects.toMatchObject({ statusCode: 403 });
});

it.each([
  { scope: "global" },
  { scope: "global", defaultDurationSeconds: 0 },
  { scope: "global", inactivityTimeoutSeconds: -1 },
  { scope: "global", defaultDurationSeconds: 2147483648 },
  { scope: "track", trackId: "a", durationSeconds: 1.5 },
  { scope: "track", trackId: "", durationSeconds: null },
  { scope: "track", trackId: "a", durationSeconds: 300, role: "ADMIN" },
])("rejects invalid timing %#", async (input) => {
  await expect(updateInterviewTiming(admin, input)).rejects.toMatchObject({ code: "INVALID_INTERVIEW_TIMING" });
});

it("uses the current defaults or override only at insertion and protects saved snapshots", async () => {
  const rollback = new Error("roll back timing fixtures");
  await expect(prisma.$transaction(async (tx) => {
    await tx.$executeRaw`UPDATE "InterviewSettings" SET "defaultDurationSeconds" = DEFAULT,
      "inactivityTimeoutSeconds" = DEFAULT WHERE id = 'default'`;
    const { id: userId } = await tx.user.create({ data: { email: `${randomUUID()}@example.test` } });
    const { id: trackId } = await tx.interviewTrack.create({
      data: { slug: randomUUID(), name: "Test", description: "Test", sortOrder: 0,
        questionGuidance: "Test", evaluationGuidance: "Test" },
    });
    const read = () => getInterviewTiming(trackId, tx);
    const attempt = () => tx.aiInterviewSession.create({
      data: { userId, trackId, configuredDurationSeconds: 9999, configuredInactivitySeconds: 9999 },
    });
    expect(await read()).toEqual({ durationSeconds: 1500, inactivityTimeoutSeconds: 60 });
    const first = await attempt();
    const override = (durationSeconds: number | null) =>
      updateInterviewTiming(mentor, { scope: "track", trackId, durationSeconds }, tx);
    await override(900);
    await updateInterviewTiming(admin, { scope: "global", defaultDurationSeconds: 1200, inactivityTimeoutSeconds: 45 }, tx);
    expect(await read()).toEqual({ durationSeconds: 900, inactivityTimeoutSeconds: 45 });
    const second = await attempt();
    await override(null);
    expect(await read()).toEqual({ durationSeconds: 1200, inactivityTimeoutSeconds: 45 });
    const byId = (id: string) => tx.aiInterviewSession.findUniqueOrThrow({ where: { id } });
    expect(await byId(first.id)).toMatchObject({ configuredDurationSeconds: 1500, configuredInactivitySeconds: 60 });
    expect(await byId(second.id)).toMatchObject({ configuredDurationSeconds: 900, configuredInactivitySeconds: 45 });
    await tx.interviewTrack.update({ where: { id: trackId }, data: { isActive: false } });
    await expect(read()).rejects.toMatchObject({ code: "INTERVIEW_TIMING_UNAVAILABLE" });
    await expect(tx.aiInterviewSession.update({
      where: { id: first.id }, data: { configuredDurationSeconds: 10 },
    })).rejects.toThrow(/immutable/);
    throw rollback;
  }, { timeout: 15000 })).rejects.toBe(rollback);
}, 20000);

it("rejects a session with no source, or with both a block and a track", async () => {
  const rollback = new Error("roll back source fixtures");
  const attempt = (source: "none" | "both") => prisma.$transaction(async (tx) => {
    const { id: userId } = await tx.user.create({ data: { email: `${randomUUID()}@example.test` } });
    if (source === "none") {
      await tx.aiInterviewSession.create({ data: { userId } });
    } else {
      const { id: trackId } = await tx.interviewTrack.create({
        data: { slug: randomUUID(), name: "Test", description: "Test", sortOrder: 0,
          questionGuidance: "Test", evaluationGuidance: "Test" },
      });
      // The CHECK runs before the foreign key, so the block does not need to exist.
      await tx.aiInterviewSession.create({ data: { userId, trackId, blockId: "missing-block" } });
    }
    throw rollback;
  });
  await expect(attempt("none")).rejects.toThrow(/interview_source/);
  await expect(attempt("both")).rejects.toThrow(/interview_source/);
});
