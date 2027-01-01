import { expect, it, vi } from "vitest";
import { listCatalog } from "../../src/services/catalog/catalog.js";

vi.mock("../../src/db/prisma.js", () => ({
  prisma: {
    course: {
      findMany: async () => ["current", null].map((activeReleaseId, i) => ({
        id: String(i), activeReleaseId, familySlug: null, variantFamily: null,
        mentor: { name: "Instructor" }, _count: { modules: 1, chapters: 2 },
      })),
    },
    courseRelease: {
      findMany: async () => [{
        id: "current", createdAt: new Date("2025-06-20T10:00:00Z"),
        content: { variants: { default: [] } },
      }],
    },
  },
}));

it("shows the active content release date and leaves legacy course dates empty", async () => {
  const [current, legacy] = await listCatalog(undefined);
  expect(current.releasedAt).toBe("2025-06-20T10:00:00.000Z");
  expect(legacy.releasedAt).toBeNull();
  expect(legacy.chapterCount).toBe(2);
});
