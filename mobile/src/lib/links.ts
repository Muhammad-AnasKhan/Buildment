// Edorax links as places in the app, and the rule for what the lesson page may open.
// App stores do not allow a learning app to lead people to a checkout, so the rule is a list of what is
// allowed. A page added to the website later stays out until someone adds it here.

export type Place = { kind: "lesson"; course: string; chapter: string } | { kind: "course"; course: string } | { kind: "home" } | { kind: "practice" } | { kind: "ranks" } | { kind: "highlights" } | { kind: "activity"; path: string };

const SLUG = /^[a-z0-9][a-z0-9-]*$/i;
/** Pages that sit where a chapter would: /courses/<course>/<page>. */
const NOT_CHAPTERS = new Set(["checkout", "variant"]);
const HOME = new Set(["/", "/dashboard", "/my-courses", "/learn"]);
/** Puzzles, interviews and tutors run on the website's own pages, shown inside the app. */
const PUZZLE = /^\/puzzles\/[a-z0-9][a-z0-9-]*$/;
const CALLS = new Set(["/mock-interviews", "/voice"]);

function parse(href: string, origin: string): URL | null {
  try {
    return new URL(href, origin);
  } catch {
    return null;
  }
}

/** Where an Edorax link leads inside the app, or null when the app has no screen for it. */
export function placeFor(href: string, origin: string): Place | null {
  const url = parse(href, origin);
  if (!url || url.origin !== new URL(origin).origin) return null;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (HOME.has(path)) return { kind: "home" };
  if (path === "/puzzles" || path === "/practice") return { kind: "practice" };
  if (path === "/leaderboard") return { kind: "ranks" };
  if (path === "/highlights") return { kind: "highlights" };
  if (PUZZLE.test(path) || CALLS.has(path)) return { kind: "activity", path: `${path}${url.search}` };
  const [, root, course, chapter, ...rest] = path.split("/");
  if (root !== "courses" || !course || !SLUG.test(course) || rest.length > 0) return null;
  if (chapter === undefined) return { kind: "course", course };
  if (NOT_CHAPTERS.has(chapter.toLowerCase()) || !SLUG.test(chapter)) return null;
  return { kind: "lesson", course, chapter };
}

export type LinkDecision =
  | { action: "stay" }
  | { action: "go"; place: Place }
  | { action: "browser"; url: string }
  | { action: "sign-in" }
  | { action: "refuse" };

export const HANDOFF_PATH = "/api/v1/auth/web-handoff";

/** Which of the website's pages is on screen. It may move to others of its own kind only. */
export type Frame = "lesson" | "activity";

/** What happens when a website page inside the app wants to open `href`. */
export function decideLink(href: string, origin: string, frame: Frame = "lesson"): LinkDecision {
  // Frames a lesson fills by itself. Android does not say that a request comes from a frame.
  if (href === "about:blank" || href === "about:srcdoc" || href.startsWith(`blob:${origin}/`)) return { action: "stay" };
  const url = parse(href, origin);
  if (!url) return { action: "refuse" };

  const site = new URL(origin);
  const bare = (host: string) => host.replace(/^www\./, "");
  if (bare(url.host) !== bare(site.host)) {
    if (url.hostname === "edorax.com" || url.hostname.endsWith(".edorax.com")) return { action: "refuse" };
    return url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:"
      ? { action: "browser", url: url.href }
      : { action: "refuse" };
  }
  if (url.protocol !== site.protocol) return { action: "refuse" };
  if (url.pathname === HANDOFF_PATH) return { action: "stay" };
  if (url.pathname === "/login") return { action: "sign-in" };

  const place = placeFor(`${url.pathname}${url.search}${url.hash}`, origin);
  if (!place) return { action: "refuse" };
  return place.kind === frame ? { action: "stay" } : { action: "go", place };
}

export const lessonPath = (course: string, chapter: string) => `/courses/${encodeURIComponent(course)}/${encodeURIComponent(chapter)}`;

/** The address that signs a page in and then opens it. */
export function handoffUrl(origin: string, code: string, path: string): string {
  return `${origin}${HANDOFF_PATH}?code=${encodeURIComponent(code)}&redirectTo=${encodeURIComponent(path)}`;
}
