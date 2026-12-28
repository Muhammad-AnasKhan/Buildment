import { describe, expect, it } from "vitest";
import { decideLink, handoffUrl, lessonPath, placeFor } from "../src/lib/links";

const site = "https://www.edorax.com";

describe("Edorax links as app screens", () => {
  it("finds the lesson, course and home screens", () => {
    expect(placeFor("/courses/networking/1-1-start", site)).toEqual({ kind: "lesson", course: "networking", chapter: "1-1-start" });
    expect(placeFor("/courses/networking/1-1-start?x=1#part", site)).toEqual({ kind: "lesson", course: "networking", chapter: "1-1-start" });
    expect(placeFor("/courses/networking/", site)).toEqual({ kind: "course", course: "networking" });
    expect(placeFor("/dashboard", site)).toEqual({ kind: "home" });
  });

  it("has no screen for checkout, other sites or deeper pages", () => {
    for (const href of ["/courses/networking/checkout", "/courses/networking/variant", "/catalog", "https://evil.test/courses/a/b", "//evil.test/courses/a/b", "/courses/a/b/c", "/courses/%2e%2e/b"]) {
      expect(placeFor(href, site), href).toBeNull();
    }
  });
});

describe("puzzles, interviews and tutors", () => {
  it("finds the screen for each", () => {
    expect(placeFor("/puzzles", site)).toEqual({ kind: "practice" });
    expect(placeFor("/leaderboard", site)).toEqual({ kind: "ranks" });
    expect(placeFor("/highlights", site)).toEqual({ kind: "highlights" });
    expect(placeFor("/voice?mode=recall&topic=css-layout", site)).toEqual({ kind: "activity", path: "/voice?mode=recall&topic=css-layout" });
    expect(placeFor("/puzzles/two-dozen/extra", site)).toBeNull();
  });

  it("keeps each page to its own kind", () => {
    expect(decideLink("/puzzles/cable-run", site, "activity")).toEqual({ action: "stay" });
    expect(decideLink("/mock-interviews?report=abc", site, "activity")).toEqual({ action: "stay" });
    expect(decideLink("/courses/a/1-1-b", site, "activity")).toEqual({ action: "go", place: { kind: "lesson", course: "a", chapter: "1-1-b" } });
    expect(decideLink("/puzzles/cable-run", site)).toEqual({ action: "go", place: { kind: "activity", path: "/puzzles/cable-run" } });
    for (const href of ["/catalog", "/signup", "/settings/profile", "/rewards", "/courses/a/checkout"]) expect(decideLink(href, site, "activity"), href).toEqual({ action: "refuse" });
  });
});

describe("what the lesson page may open", () => {
  it("stays for lessons and for the sign-in step before one", () => {
    expect(decideLink(`${site}/courses/networking/1-2-next`, site)).toEqual({ action: "stay" });
    expect(decideLink("https://edorax.com/courses/networking/1-2-next", site)).toEqual({ action: "stay" });
    expect(decideLink(handoffUrl(site, "code", lessonPath("networking", "1-1-start")), site)).toEqual({ action: "stay" });
  });

  it("keeps a page's own question mark when it signs the page in", () => {
    const url = new URL(handoffUrl(site, "code", "/mock-interviews?topic=sql-data"));
    expect([...url.searchParams]).toEqual([["code", "code"], ["redirectTo", "/mock-interviews?topic=sql-data"]]);
  });

  it("hands course and home links to the app's own screens", () => {
    expect(decideLink("/courses/networking", site)).toEqual({ action: "go", place: { kind: "course", course: "networking" } });
    expect(decideLink("/dashboard", site)).toEqual({ action: "go", place: { kind: "home" } });
  });

  // An app store rejects an app that leads to a purchase, so these matter most.
  it.each(["/courses/networking/checkout", "/courses/networking/CHECKOUT", "/catalog", "/catalog/networking", "/signup", "/enroll/networking", "/pricing", "/a-page-made-later", "https://pay.edorax.com/x", "http://www.edorax.com/courses/a/b"])(
    "refuses %s",
    (href) => expect(decideLink(href, site)).toEqual({ action: "refuse" }),
  );

  it("opens other websites in the phone's browser, and nothing stranger", () => {
    expect(decideLink("https://developer.mozilla.org/en-US/", site)).toEqual({ action: "browser", url: "https://developer.mozilla.org/en-US/" });
    expect(decideLink("https://edorax.com.evil.test/", site)).toMatchObject({ action: "browser" });
    for (const href of ["javascript:alert(1)", "file:///etc/hosts", "intent://x#Intent;end", "data:text/html,x"]) expect(decideLink(href, site), href).toEqual({ action: "refuse" });
  });

  it("asks for a new sign-in when the website shows its login page", () => {
    expect(decideLink("/login?error=handoff-invalid", site)).toEqual({ action: "sign-in" });
  });
});

it("lets a lesson fill its own frames, and nobody else's", () => {
  expect(decideLink("blob:https://www.edorax.com/1b2c", "https://www.edorax.com")).toEqual({ action: "stay" });
  expect(decideLink("blob:https://other.example/1b2c", "https://www.edorax.com")).toEqual({ action: "refuse" });
});
