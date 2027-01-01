import { expect, it, vi } from "vitest";
import { readInterviewSettings, updateInterviewTiming } from "../../../../../src/services/ai/interview/timing.js";

const db = vi.hoisted(() => ({
  interviewSettings: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
  interviewTrack: { findMany: vi.fn(), updateMany: vi.fn() },
}));
vi.mock("../../../../../src/db/prisma.js", () => ({ prisma: db }));
it("requires a platform role to read and write settings", async () => {
  await expect(readInterviewSettings(undefined)).rejects.toMatchObject({ statusCode: 401 });
  const learner = { role: "MENTEE" } as const;
  await expect(readInterviewSettings(learner)).rejects.toMatchObject({ statusCode: 403 });
  await expect(updateInterviewTiming(learner, { scope: "global", defaultDurationSeconds: 5 })).rejects.toMatchObject({ statusCode: 403 });
  expect(db.interviewSettings.update).not.toHaveBeenCalled();
});
it.each(["MENTOR", "ADMIN"] as const)("allows %s to read and clear overrides", async role => {
  db.interviewSettings.findUniqueOrThrow.mockResolvedValue({ defaultDurationSeconds: 1500, inactivityTimeoutSeconds: 60 });
  db.interviewTrack.findMany.mockResolvedValue([]);
  expect(await readInterviewSettings({ role })).toEqual({ defaultDurationSeconds: 1500, inactivityTimeoutSeconds: 60, tracks: [] });
  db.interviewTrack.updateMany.mockResolvedValue({ count: 1 });
  await updateInterviewTiming({ role }, { scope: "track", trackId: "a", durationSeconds: null });
  expect(db.interviewTrack.updateMany).toHaveBeenCalledWith({ where: { id: "a" }, data: { durationSeconds: null } });
});
it("rejects invalid settings before writing", async () => {
  await expect(updateInterviewTiming({ role: "ADMIN" }, { scope: "global", inactivityTimeoutSeconds: 0 }))
    .rejects.toMatchObject({ statusCode: 400 });
});
