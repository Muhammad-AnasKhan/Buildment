import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fromReader, pageScript, readReaderMessage } from "../src/lib/reader-script";

it("is valid JavaScript", () => {
  for (const frame of ["lesson", "activity"] as const) expect(() => new Function(pageScript(frame))).not.toThrow();
});

// The app hides the website's own menus by these names. If one of them changes, the menu comes back inside the app.
it("hides menus the website still has", () => {
  const site = (path: string) => readFileSync(new URL(`../../frontend/src/components/${path}`, import.meta.url), "utf8");
  const shell = site("learn/mentee-workspace-shell.tsx");
  expect(shell).toContain('<header className="sticky top-0');
  expect(shell).toContain('aria-label="Learner workspace"');
  expect(shell).toContain('<div className="sticky top-16');
  expect(site("site/site-header.tsx")).toContain("data-site-header");
  expect(site("site/site-footer.tsx")).toContain("<footer");
  expect(site("learn/learn-tabs.tsx")).toContain('<nav aria-label="Learn"');
  expect(site("games/game-room.tsx")).toContain('<Link href="/puzzles"');
  expect(site("areas/area-page.tsx")).toContain('<header className="flex flex-col-reverse');
  expect(site("learn/chapter-reader-shell.tsx")).toContain('<header className="shrink-0');
  expect(site("user-menu-dropdown.tsx")).toContain('aria-label="Open account menu"');
  expect(site("help/report-issue-dialog.tsx")).toContain('aria-label="Report an issue with this lesson"');
  expect(site("learn/course-rating-link.tsx")).toMatch(/`Your rating: .*"Rate this course"/);
});

it("reads only its own messages from the lesson page", () => {
  expect(readReaderMessage('{"type":"link","href":"/x"}')).toEqual({ type: "link", href: "/x" });
  expect(readReaderMessage('{"type":"sound","extra":1}')).toEqual({ type: "sound" });
  expect(readReaderMessage('{"type":"account","id":null}')).toEqual({ type: "account", id: null });
  expect(readReaderMessage('{"type":"account","id":"u1"}')).toEqual({ type: "account", id: "u1" });
  for (const raw of ['{"type":"account"}', "", "null", "1", '{"type":"link"}', '{"type":"other","href":"/x"}']) expect(readReaderMessage(raw)).toBeNull();
});

it("knows its own page by the site alone, which is all Android tells", () => {
  const site = "https://www.edorax.com";
  for (const from of [site, `${site}/`, `${site}/courses/a/b?c=1`]) expect(fromReader(from, site)).toBe(true);
  for (const from of ["", "null", "about:blank", "http://www.edorax.com", `${site}.evil.com`, `${site}:444/`, "https://evil.com/https://www.edorax.com/"]) expect(fromReader(from, site)).toBe(false);
});
