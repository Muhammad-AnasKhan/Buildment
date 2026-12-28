// Runs inside the lesson page. It hides what the app already does itself, and hands every link that is
// not a lesson to the app, which decides with `decideLink`. A link to the catalog, which sells courses, stays
// as plain words so its sentence still reads.

export type ReaderMessage = { type: "link"; href: string } | { type: "page"; href: string } | { type: "sound" };

export const READER_SCRIPT = `(function () {
  if (window.__edoraxApp || !window.ReactNativeWebView) return;
  window.__edoraxApp = true;
  var post = function (message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };

  var style = document.createElement("style");
  style.textContent = 'section[aria-label="Listen to this chapter"], a[href*="/checkout"], a[href^="/signup"] { display: none !important; } a[href^="/catalog"] { pointer-events: none; color: inherit !important; text-decoration: none !important; }';
  var addStyle = function () { (document.head || document.documentElement).appendChild(style); };
  if (document.documentElement) addStyle(); else document.addEventListener("readystatechange", addStyle, { once: true });

  var lesson = /^\\/courses\\/[^\\/]+\\/(?!checkout$|variant$)[^\\/]+$/i;
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link || link.hasAttribute("download")) return;
    if (link.origin === location.origin && lesson.test(link.pathname) && link.target !== "_blank") return;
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
})(); true;`;

export function readReaderMessage(raw: string): ReaderMessage | null {
  try {
    const value = JSON.parse(raw) as { type?: unknown; href?: unknown } | null;
    if (value?.type === "sound") return { type: "sound" };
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
