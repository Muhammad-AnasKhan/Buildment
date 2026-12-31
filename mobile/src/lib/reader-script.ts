import type { Frame } from "./links";

// Runs inside the website's pages the app shows. It hides what the app already does itself, and hands every link to
// another kind of page to the app, which decides with `decideLink`. A link to the catalog, which sells courses, stays
// as plain words so its sentence still reads.

export type ReaderMessage = { type: "link"; href: string } | { type: "page"; href: string } | { type: "sound" } | { type: "account"; id: string | null };

/** The website's own menus, which the app replaces. tests/reader-script.test.ts checks that the website still has them. */
const HIDDEN: Record<Frame, string> = {
  lesson:
    'section[aria-label="Listen to this chapter"], header.shrink-0 [aria-label="Open account menu"], header.shrink-0 [aria-label="Report an issue with this lesson"], header.shrink-0 [aria-label="Rate this course"], header.shrink-0 [aria-label^="Your rating:"]',
  activity: 'header.sticky, [data-site-header], main ~ footer, nav[aria-label="Learner workspace"], nav[aria-label="Learn"], main > div.sticky.top-16, main > div > header:first-child, a[href="/puzzles"]',
};
/** Pages of the same kind, which the page may open by itself. */
const SAME: Record<Frame, string> = {
  lesson: "/^\\/courses\\/[^\\/]+\\/(?!checkout$|variant$)[^\\/]+$/i",
  activity: "/^\\/(puzzles\\/[a-z0-9-]+|mock-interviews|voice)$/",
};

export const pageScript = (frame: Frame) => `(function () {
  if (window.__edoraxApp || !window.ReactNativeWebView) return;
  window.__edoraxApp = true;
  var post = function (message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };

  var style = document.createElement("style");
  style.textContent = '${HIDDEN[frame]}, a[href*="/checkout"], a[href^="/signup"] { display: none !important; } a[href^="/catalog"] { pointer-events: none; color: inherit !important; text-decoration: none !important; }';
  var addStyle = function () { (document.head || document.documentElement).appendChild(style); };
  if (document.documentElement) addStyle(); else document.addEventListener("readystatechange", addStyle, { once: true });

  var same = ${SAME[frame]};
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link || link.hasAttribute("download")) return;
    if (link.origin === location.origin && same.test(link.pathname) && link.target !== "_blank") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    post({ type: "link", href: link.href });
  }, true);

  // A lesson video, or the page reading aloud, pauses the app's own audio. Short sounds such as the
  // celebration jingle do not.
  document.addEventListener("play", function () { post({ type: "sound" }); }, true);
  var play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    // Read aloud plays a recording that is not part of the page, so the listener above misses it.
    if (!this.isConnected && this.src.indexOf("blob:") === 0) post({ type: "sound" });
    return play.apply(this, arguments);
  };
  if (window.speechSynthesis) {
    var speak = window.speechSynthesis.speak;
    window.speechSynthesis.speak = function () { post({ type: "sound" }); return speak.apply(window.speechSynthesis, arguments); };
  }

  // The page gets shorter when the keyboard opens. Android does not always bring the field back into view by itself.
  window.addEventListener("resize", function () {
    var field = document.activeElement;
    if (!field || !field.matches("input, textarea, [contenteditable]")) return;
    // With some room: right at the edge, the keyboard still covers the last few pixels.
    field.style.scrollMargin = "24px";
    field.scrollIntoView({ block: "nearest" });
  });

  // The website changes pages without loading them, which the phone does not report by itself.
  var last = "";
  var tell = function () {
    if (location.href === last) return;
    last = location.href;
    post({ type: "page", href: last });
  };
  ["pushState", "replaceState"].forEach(function (name) {
    var original = history[name];
    history[name] = function () { var result = original.apply(this, arguments); tell(); return result; };
  });
  window.addEventListener("popstate", tell);
  tell();
${
  frame === "activity"
    ? `
  // Puzzles and calls also open for visitors, so a page that is not signed in looks fine but saves nothing.
  if (location.pathname.indexOf("/api/") !== 0) fetch("/api/v1/auth/me", { credentials: "include" })
    .then(function (response) { return response.status === 401 ? { data: null } : response.ok ? response.json() : null; })
    .then(function (answer) { if (answer) post({ type: "account", id: answer.data && answer.data.user ? answer.data.user.id : null }); })
    .catch(function () {});`
    : ""
}
})(); true;`;

export function readReaderMessage(raw: string): ReaderMessage | null {
  try {
    const value = JSON.parse(raw) as { type?: unknown; href?: unknown; id?: unknown } | null;
    if (value?.type === "sound") return { type: "sound" };
    if (value?.type === "account" && (value.id === null || typeof value.id === "string")) return { type: "account", id: value.id };
    if ((value?.type === "link" || value?.type === "page") && typeof value.href === "string") return { type: value.type, href: value.href };
  } catch {
    // Not one of ours.
  }
  return null;
}

/** Whether a message came from the website itself. iPhones give the full address of the page, Android only the site. */
export function fromReader(from: string, site: string): boolean {
  try {
    return new URL(from).origin === new URL(site).origin;
  } catch {
    return false;
  }
}
