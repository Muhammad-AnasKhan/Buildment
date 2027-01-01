import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("../../../src/db/prisma.js", () => ({ prisma: { chapter: { findMany } } }));

import { readReleaseContent, releaseModulesWithBlocks, type ReleaseChapter, type ReleaseModule } from "../../../src/services/courses/releases.js";

const chapter = (id: string, slug: string): ReleaseChapter => ({
  id, key: null, slug, title: id, order: 1, estimatedMinutes: null, readerMode: "DEFAULT", isMilestone: false, quizPassingScore: 70,
});
const module = (id: string, order: number, chapters: ReleaseChapter[]): ReleaseModule => ({ id, key: null, title: id, order, chapters });

// A learner who finished a course stays on the release they finished. An older release can hold a
// module whose lessons all moved to another module, and it showed as an empty heading, 0/0.
describe("the modules a learner sees", () => {
  beforeEach(() => findMany.mockResolvedValue([]));

  it("leaves out a module whose lessons were all replaced in another module", async () => {
    const content = readReleaseContent({ variants: { default: [
      module("old capstone", 7, [chapter("old", "8-1-capstone")]),
      module("new capstone", 8, [chapter("new", "8-1-capstone")]),
    ] } });
    const shown = await releaseModulesWithBlocks(content.variants.default!);
    expect(shown.map(item => item.title)).toEqual(["new capstone"]);
  });

  it("keeps every module that has a lesson, in order", async () => {
    const shown = await releaseModulesWithBlocks([module("one", 1, [chapter("a", "1-1-a")]), module("two", 2, [chapter("b", "2-1-b")])]);
    expect(shown.map(item => item.title)).toEqual(["one", "two"]);
  });
});
