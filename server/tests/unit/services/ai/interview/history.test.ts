import { expect, it, vi } from "vitest";
import { historyPage } from "../../../../../src/services/ai/interview/history.js";

const findMany = vi.hoisted(() => vi.fn());
const findLegacy = vi.hoisted(() => vi.fn());
vi.mock("../../../../../src/db/prisma.js", () => ({
  prisma: {
    aiInterviewSession: { findMany },
    voiceSession: { findMany: findLegacy },
  },
}));

const row = {
  id: "a",
  track: { id: "t", name: "Backend" },
  assignedInterview: null,
  customTopic: null,
  createdAt: new Date("2026-12-30T10:00:00Z"),
  finishedAt: new Date("2026-12-30T10:20:00Z"),
  cancelledAt: null,
  configuredDurationSeconds: 1500,
  status: "FINISHED",
  turnCount: 1,
  endReason: "Submitted",
  report: { status: "READY", overallScore: 0 },
};

it("limits the query to the owner and standalone attempts and keeps real zeroes", async () => {
  findMany.mockResolvedValueOnce(
    Array.from({ length: 21 }, (_, idx) => ({
      ...row,
      id: `a-${String(idx).padStart(2, "0")}`,
      createdAt: new Date(Date.UTC(2026, 11, 30, 10, 21 - idx)),
    }))
  );
  findLegacy.mockResolvedValueOnce([]);
  const result = await historyPage("owner", 2);
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: {
      userId: "owner",
      blockId: null,
      OR: [
        { trackId: { not: null } },
        { assignedInterviewId: { not: null } },
        { customTopic: { not: null } },
      ],
    },
    skip: 0,
    take: 21,
  }));
  expect(result.more).toBe(true);
  expect(result.items).toHaveLength(10);
  expect(result.items[0].score).toBe(0);
});

it("keeps reasons without exposing scores for unsubmitted attempts", async () => {
  findMany.mockResolvedValueOnce(
    ["Cancelled by learner", "Inactivity"].map((endReason, i) => ({
      ...row,
      id: `u-${i}`,
      createdAt: new Date(Date.UTC(2026, 11, 30, 10, 10 - i)),
      status: "ABANDONED",
      endReason,
    }))
  );
  findLegacy.mockResolvedValueOnce([]);
  const { items } = await historyPage("owner", 1);
  expect(items[0]).toMatchObject({ status: "Cancelled", report: null, score: null });
  expect(items[1]).toMatchObject({ status: "Abandoned", reason: "Inactivity", score: null });
});

it("merges legacy mock interview voice sessions in chronological order", async () => {
  findMany.mockResolvedValueOnce([
    { ...row, id: "new-1", createdAt: new Date("2026-12-30T12:00:00Z") },
  ]);
  findLegacy.mockResolvedValueOnce([
    {
      id: "legacy-1",
      title: "Backend system design",
      status: "FINISHED",
      summary: { headline: "Good depth." },
      createdAt: new Date("2026-12-30T13:00:00Z"),
    },
    {
      id: "legacy-2",
      title: "Frontend React",
      status: "ACTIVE",
      summary: null,
      createdAt: new Date("2026-12-30T11:00:00Z"),
    },
  ]);
  const { items, more } = await historyPage("owner", 1);
  expect(more).toBe(false);
  expect(items.map((i) => i.id)).toEqual(["legacy-1", "new-1", "legacy-2"]);
  expect(items[0]).toMatchObject({ kind: "legacy", track: "Backend system design", trackId: null, report: "READY", score: null });
  expect(items[2]).toMatchObject({ kind: "legacy", track: "Frontend React", status: "Left early", report: "NOT_REQUESTED" });
});
