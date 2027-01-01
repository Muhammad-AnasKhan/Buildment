// Drives an Android phone or emulator through adb: what is on screen, taps, typing and pictures.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const ADB = process.env.ANDROID_HOME ? `${process.env.ANDROID_HOME}/platform-tools/adb` : "adb";
export const APP = "com.edorax.app";

export function adb(...args) {
  try {
    return execFileSync(ADB, args, { encoding: "utf8", timeout: 40_000, maxBuffer: 64_000_000, stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    return `${error.stdout ?? ""}`;
  }
}
export const shell = (command) => adb("shell", command);
export const key = (code) => shell(`input keyevent ${code}`);

const plain = (text) => text.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#10;/g, " ").replace(/&amp;/g, "&");
/** Everything on screen that has words: `{ words, text, x, y, top, bottom, left, right, on, enabled }`. Null while the screen keeps moving. */
export function look() {
  shell("rm -f /sdcard/ui.xml");
  shell("uiautomator dump /sdcard/ui.xml");
  const xml = shell("cat /sdcard/ui.xml");
  if (!xml.includes("<hierarchy")) return null;
  const found = [];
  for (const [node] of xml.matchAll(/<node [^>]*>/g)) {
    const value = (name) => plain(new RegExp(` ${name}="([^"]*)"`).exec(node)?.[1] ?? "");
    const [left, top, right, bottom] = (value("bounds").match(/-?\d+/g) ?? []).map(Number);
    if (!(right > left && bottom > top)) continue;
    const words = [value("text"), value("content-desc"), value("hint")].filter(Boolean).join(" | ");
    const field = value("class").endsWith("EditText");
    if (words || field) found.push({ words, text: value("text"), left, top, right, bottom, x: Math.round((left + right) / 2), y: Math.round((top + bottom) / 2), on: value("checked") === "true" || value("selected") === "true", enabled: value("enabled") !== "false", focused: value("focused") === "true", field });
  }
  return found;
}

export const size = () => {
  const [width, height] = (/(\d+)x(\d+)/.exec(shell("wm size").split("\n").filter(Boolean).at(-1)) ?? [0, 1080, 2400]).slice(1).map(Number);
  return { width, height };
};

const has = (nodes, words) => nodes?.filter((node) => node.words.toLowerCase().includes(words.toLowerCase())) ?? [];

/** Waits for words to show, and gives the smallest piece of the screen that holds them. A web page does not name its fields: "" finds any. */
export async function find(words, { seconds = 20, scroll = false, field = false } = {}) {
  const until = Date.now() + seconds * 1000;
  let last = null;
  do {
    last = look() ?? last;
    const here = has(last, words).filter((node) => !field || (node.field && (words === "" || node.words.split(" | ").includes(words)))).sort((a, b) => (a.right - a.left) * (a.bottom - a.top) - (b.right - b.left) * (b.bottom - b.top))[0];
    if (here) return here;
    if (scroll && last) swipe(0.45);
    await sleep(700);
  } while (Date.now() < until);
  throw new Error(`"${words}" is not on screen. There is: ${last ? last.map((node) => node.words).join(" / ").slice(0, 500) : "a screen that keeps moving"}`);
}

export async function tap(words, options) {
  const node = await find(words, options);
  shell(`input tap ${node.x} ${node.y}`);
  await sleep(900);
  return node;
}
export const tapAt = async (node) => (shell(`input tap ${node.x} ${node.y}`), await sleep(900));

export function swipe(part) {
  const { width, height } = size();
  const from = Math.round(height * (part > 0 ? 0.72 : 0.3));
  shell(`input swipe ${width / 2} ${from} ${width / 2} ${Math.round(from - height * part)} 350`);
}
export const type = (text) => shell(`input text '${text.replace(/ /g, "%s")}'`);
export const keyboardUp = () => /mInputShown=true/.test(shell("dumpsys input_method | grep mInputShown"));

/** Where the keyboard begins, from the top of the screen. The phone still lists what is behind it. */
export function keyboardTop() {
  const frame = /type=ime\b[^\n]*?frame=\[\d+,(\d+)\]\[\d+,\d+\][^\n]*?visible=true/.exec(shell("dumpsys window"));
  return frame && Number(frame[1]) > 0 ? Number(frame[1]) : null;
}

/** What the phone's own media controls know: this is also what the lock screen shows. */
export function media() {
  const all = shell("dumpsys media_session");
  const mine = all.slice(all.indexOf(`package=${APP}`));
  if (!all.includes(`package=${APP}`)) return null;
  const state = /state=(?:PlaybackState \{state=)?(?:([A-Z]+)\()?(\d+)?/.exec(mine);
  const position = /position=(\d+)/.exec(mine);
  return { playing: state?.[1] === "PLAYING" || state?.[2] === "3", position: Number(position?.[1] ?? 0) / 1000, words: /description=([^\n]*)/.exec(mine)?.[1] ?? "", raw: mine.slice(0, 900) };
}

let folder = ".";
export const pictures = (path) => mkdirSync((folder = path), { recursive: true });
let number = 0;
export function picture(name) {
  const png = execFileSync(ADB, ["exec-out", "screencap", "-p"], { timeout: 30_000, maxBuffer: 64_000_000 });
  writeFileSync(`${folder}/${String(++number).padStart(2, "0")}-${name}.png`, png);
}
export { sleep };
