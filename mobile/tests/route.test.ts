import { describe, expect, it } from "vitest";
import type { SyllabusChapter, SyllabusModule } from "../src/lib/api-types";
import { findChapters, routeOf } from "../src/lib/route";

/** "d" done, "s" started, "t" to do, "l" locked. */
const STATUS = { d: "COMPLETED", s: "IN_PROGRESS", t: "NOT_STARTED", l: "NOT_STARTED" } as const;
const module = (id: string, marks: string): SyllabusModule => ({
  id,
  order: 0,
  title: `Module ${id}`,
  completedCount: [...marks].filter((mark) => mark === "d").length,
  chapters: [...marks].map((mark, index): SyllabusChapter => ({ id: `${id}${index}`, slug: `${id}${index}`, title: `Lesson ${id}${index}`, status: STATUS[mark as keyof typeof STATUS], locked: mark === "l" })),
});
/** One letter per wire between two stops: "=" live, "-" not yet. */
const wires = (modules: SyllabusModule[], here: string | null, open: string[]) =>
  routeOf(modules, here, ({ id }) => open.includes(id))
    .slice(0, -1)
    .map((stop) => (stop.below ? "=" : "-"))
    .join("");

describe("the course as a cable", () => {
  it("is live up to the stop the learner is on, and no further", () => {
    // station a, a0, a1, station b, b0, b1, b2
    expect(wires([module("a", "dd"), module("b", "dst")], "b1", ["a", "b"])).toBe("=====-");
  });

  it("breaks where a chapter was skipped", () => {
    expect(wires([module("a", "dtd")], null, ["a"])).toBe("=--");
  });

  it("runs through a folded module only once it is finished", () => {
    expect(wires([module("a", "dd"), module("b", "dt"), module("c", "dt")], "b1", [])).toBe("=-");
  });

  it("has no wire past its two ends", () => {
    const stops = routeOf([module("a", "dt")], "a1", () => true);
    expect(stops[0]!.above).toBeNull();
    expect(stops.at(-1)!.below).toBeNull();
  });

  it("marks each stop", () => {
    expect(routeOf([module("a", "dst"), module("b", "ll")], "a2", () => true).map((stop) => stop.state)).toEqual(["started", "done", "started", "here", "locked", "locked", "locked"]);
  });
});

describe("finding a chapter", () => {
  it("matches every word in the chapter's or its module's title", () => {
    const modules = [module("a", "dd"), module("b", "t")];
    expect(findChapters(modules, "LESSON b").map(({ chapter }) => chapter.slug)).toEqual(["b0"]);
    expect(findChapters(modules, "lesson")).toHaveLength(3);
    expect(findChapters(modules, "  ")).toEqual([]);
  });
});
