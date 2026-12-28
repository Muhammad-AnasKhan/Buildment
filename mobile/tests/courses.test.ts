import { splitTitle } from "../src/lib/courses";
import { describe, expect, it } from "vitest";
import type { DashboardCourse } from "../src/lib/api-types";
import { continueCourse, nextPlace, openCourses, stateLabel } from "../src/lib/courses";

const site = "https://www.edorax.com";
const course = (slug: string, state: DashboardCourse["state"], href = `/courses/${slug}/1-1`): DashboardCourse => ({
  id: slug, slug, title: slug, state, percentComplete: 0, chaptersCompleted: 2, chaptersTotal: 9, coverUrl: null, currentModule: null, targetChapter: null, href, actionLabel: "Continue",
});

describe("my courses", () => {
  it("leaves out a course that waits for payment", () => {
    const list = [course("unpaid", "PAYMENT_REQUIRED", "/courses/unpaid/checkout"), course("a", "IN_PROGRESS"), course("left", "DROPPED")];
    expect(openCourses(list).map((item) => item.slug)).toEqual(["a"]);
    expect(continueCourse(list)?.slug).toBe("a");
  });

  it("offers the course in progress before a new one, and nothing when all are finished", () => {
    expect(continueCourse([course("new", "NOT_STARTED"), course("mid", "NEEDS_REVISION")])?.slug).toBe("mid");
    expect(continueCourse([course("done", "COMPLETED"), course("new", "NOT_STARTED")])?.slug).toBe("new");
    expect(continueCourse([course("done", "COMPLETED")])).toBeNull();
  });

  it("opens the lesson the server picked, and moves on when the server does", () => {
    expect(nextPlace(course("a", "IN_PROGRESS", "/courses/a/1-1"), site)).toEqual({ kind: "lesson", course: "a", chapter: "1-1" });
    expect(nextPlace(course("a", "IN_PROGRESS", "/courses/a/1-2"), site)).toEqual({ kind: "lesson", course: "a", chapter: "1-2" });
  });

  it("falls back to the course page, never to checkout", () => {
    expect(nextPlace(course("a", "IN_PROGRESS", "/courses/a/checkout"), site)).toEqual({ kind: "course", course: "a" });
  });

  it("says how far along a course is", () => {
    expect(stateLabel(course("a", "IN_PROGRESS"))).toBe("2 of 9 chapters");
    expect(stateLabel(course("a", "COMPLETED"))).toBe("Finished");
    expect(stateLabel(course("a", "NOT_STARTED"))).toBe("9 chapters");
  });
});

it("tells a course's name from the words that explain it", () => {
  expect(splitTitle("Docker in Practice: Run It, Build It")).toEqual({ name: "Docker in Practice", rest: "Run It, Build It" });
  expect(splitTitle("Communication & Articulating Ideas")).toEqual({ name: "Communication & Articulating Ideas", rest: null });
});
