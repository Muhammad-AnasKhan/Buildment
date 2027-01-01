import { expect, it, vi } from "vitest";
import { compareAttempts, trackProgress } from "../../../../../src/services/ai/interview/progress.js";
const query = vi.hoisted(() => vi.fn());
vi.mock("../../../../../src/db/prisma.js", () => ({ prisma: { $queryRaw: query } }));
const topic = { name: "Data", slug: "data", score: 0, weak: true, count: 1 };
const row = { id: "a", track: "Backend", score: 0, date: new Date(), rubricVersion: 1, scoringVersion: 1, topics: [topic] };
it("handles empty history and first scores", () => {
  expect(compareAttempts([])).toBeNull();
  expect(compareAttempts([row])).toMatchObject({ comparison: "first", change: null });
});
it.each(["scoringVersion", "rubricVersion"])("blocks different %s values", key => {
  expect(compareAttempts([row, { ...row, [key]: 2 }])).toMatchObject({ comparison: "version", topics: [], change: null });
});
it("preserves zeroes and signed changes", () => {
  const improved = { ...row, score: 80, topics: [{ ...topic, score: 80 }] };
  expect(compareAttempts([improved, row])?.topics[0].change).toBe(80);
  expect(compareAttempts([row, improved])?.change).toBe(-80);
  expect(compareAttempts([row, row])?.change).toBe(0);
});
it("compares only overlapping evidence when coverage changes", () => {
  const other = { ...topic, slug: "api", score: 50 };
  expect(compareAttempts([{ ...row, topics: [other, topic] }, row])).toMatchObject({
    comparison: "coverage", change: null, topics: [{ name: "Data", change: 0 }],
  });
});
it("binds the authenticated learner and selected track", async () => {
  query.mockResolvedValueOnce([]);
  await trackProgress("owner", "track");
  expect(query).toHaveBeenCalledWith(expect.anything(), "owner", "track");
});
