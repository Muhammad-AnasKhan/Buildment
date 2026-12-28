// Edorax links as places in the app, and the rule for what the lesson page may open.
// App stores do not allow a learning app to lead people to a checkout, so the rule is a list of what is
// allowed. A page added to the website later stays out until someone adds it here.

export type Place = { kind: "lesson"; course: string; chapter: string } | { kind: "course"; course: string } | { kind: "home" };

const SLUG = /^[a-z0-9][a-z0-9-]*$/i;
/** Pages that sit where a chapter would: /courses/<course>/<page>. */
const NOT_CHAPTERS = new Set(["checkout", "variant"]);
const HOME = new Set(["/", "/dashboard", "/my-courses", "/learn"]);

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

/** What happens when the lesson page wants to open `href`. */
export function decideLink(href: string, origin: string): LinkDecision {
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
  return place.kind === "lesson" ? { action: "stay" } : { action: "go", place };
}

export const lessonPath = (course: string, chapter: string) => `/courses/${encodeURIComponent(course)}/${encodeURIComponent(chapter)}`;

/** The address that signs the lesson page in and then opens the lesson. */
export function handoffUrl(origin: string, code: string, course: string, chapter: string): string {
  return `${origin}${HANDOFF_PATH}?code=${encodeURIComponent(code)}&redirectTo=${encodeURIComponent(lessonPath(course, chapter))}`;
}
