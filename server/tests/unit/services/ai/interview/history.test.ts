import { expect, it, vi } from "vitest";
import { historyPage } from "../../../../../src/services/ai/interview/history.js";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("../../../../../src/db/prisma.js", () => ({ prisma: { aiInterviewSession: { findMany } } }));
const row = {
  id: "a", track: { id: "t", name: "Backend" }, createdAt: new Date(), finishedAt: new Date(),
  status: "FINISHED", turnCount: 1, endReason: "Submitted", report: { status: "READY", overallScore: 0 },
};
it("limits the query to the owner and standalone attempts and keeps real zeroes", async () => {
  findMany.mockResolvedValueOnce(Array(11).fill(row));
  const result = await historyPage("owner", 2);
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { userId: "owner", trackId: { not: null }, blockId: null }, skip: 10, take: 11,
  }));
  expect(result.more).toBe(true);
  expect(result.items).toHaveLength(10);
  expect(result.items[0].score).toBe(0);
});
it("keeps reasons without exposing scores for unsubmitted attempts", async () => {
  findMany.mockResolvedValueOnce(["Cancelled by learner", "Inactivity"].map(endReason => ({ ...row, status: "ABANDONED", endReason })));
  const { items } = await historyPage("owner", 1);
  expect(items[0]).toMatchObject({ status: "Cancelled", report: null, score: null });
  expect(items[1]).toMatchObject({ status: "Abandoned", reason: "Inactivity", score: null });
});
