// Pure pieces of proctored mode, kept free of React so they can be unit tested. The thresholds are
// the ones Pathment uses for its proctored assessments.

export type FrameStats = {
  /** Average brightness, 0 to 255. */
  mean: number;
  /** How much the brightness varies across the frame (standard deviation). */
  spread: number;
};

/** Brightness of an RGBA frame. */
export function frameStats(data: ArrayLike<number>): FrameStats {
  let count = 0;
  let sum = 0;
  let squares = 0;
  for (let i = 0; i + 2 < data.length; i += 4) {
    const light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += light;
    squares += light * light;
    count += 1;
  }
  if (!count) return { mean: 0, spread: 0 };
  const mean = sum / count;
  return { mean, spread: Math.sqrt(Math.max(0, squares / count - mean * mean)) };
}

/** Almost black, or one flat colour: a closed shutter, a covered lens, a placeholder. */
export const isBlankFrame = (stats: FrameStats) => stats.mean < 18 || stats.spread < 4;

/** Average change per colour value between two frames of the same size, 0 to 255. */
export function frameDifference(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const length = Math.min(a.length, b.length);
  let count = 0;
  let sum = 0;
  for (let i = 0; i + 2 < length; i += 4) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    count += 3;
  }
  return count ? sum / count : 0;
}

export type PictureState = "checking" | "ok" | "blank" | "frozen";

const NO_FRAME_MS = 5_000;
const BLANK_MS = 2_000;
const FROZEN_MS = 4_000;

/** Turns a run of camera frames into one answer: is this a real, moving picture? */
export class PictureWatcher {
  private state: PictureState = "checking";
  private previous: ArrayLike<number> | null = null;
  private blankSince: number | null = null;
  private stillSince: number | null = null;
  private good = 0;

  constructor(private readonly startedAt: number) {}

  /** `frame` is null while the camera has not delivered anything yet. */
  next(frame: ArrayLike<number> | null, now: number): PictureState {
    if (!frame) {
      if (this.previous === null && now - this.startedAt > NO_FRAME_MS) this.state = "blank";
      return this.state;
    }
    const blank = isBlankFrame(frameStats(frame));
    // A live sensor always has a little noise, so a still picture is not a live one.
    const moved = this.previous ? frameDifference(this.previous, frame) > 0.15 : true;
    this.previous = frame;
    this.blankSince = blank ? (this.blankSince ?? now) : null;
    this.stillSince = moved ? null : (this.stillSince ?? now);
    if (this.blankSince !== null && now - this.blankSince >= BLANK_MS) {
      this.good = 0;
      this.state = "blank";
    } else if (this.stillSince !== null && now - this.stillSince >= FROZEN_MS) {
      this.good = 0;
      this.state = "frozen";
    } else if (!blank && moved) {
      this.good += 1;
      if (this.good >= 3) this.state = "ok";
    }
    return this.state;
  }
}

export const isVirtualCamera = (label: string) =>
  /\b(obs|virtual|manycam|snap camera|xsplit|camtwist|splitcam|youcam|e2esoft|vcam|mmhmm)\b/i.test(label);

type KeyLike = { key: string; metaKey: boolean; shiftKey: boolean; ctrlKey: boolean; altKey: boolean };

/**
 * Holding these is how a system screenshot starts (the Windows key, or Cmd+Shift on a Mac). The
 * picture freezes before the page hears the last key, so the page goes blank on the first ones.
 */
export function startsScreenshot(event: Pick<KeyLike, "key" | "metaKey" | "shiftKey">, mac: boolean): boolean {
  const meta = event.metaKey || event.key === "Meta";
  return mac ? meta && (event.shiftKey || event.key === "Shift") : meta;
}

export function isDevtoolsKey(event: KeyLike): boolean {
  const key = event.key.toLowerCase();
  if (key === "f12") return true;
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && ["i", "j", "c", "k"].includes(key)) return true;
  if (event.metaKey && event.altKey && ["i", "j", "c", "u"].includes(key)) return true;
  return (event.ctrlKey || event.metaKey) && key === "u";
}

/** Find, reload, print, save and open: refused and noted. Copy and paste have their own notes. */
export function isBlockedShortcut(event: KeyLike): boolean {
  const key = event.key.toLowerCase();
  if (key === "f5") return true;
  return (event.ctrlKey || event.metaKey) && !event.altKey && ["f", "g", "r", "p", "s", "o"].includes(key);
}

/**
 * Developer tools or a side panel docked beside a full-screen page take width or height, not both.
 * Zoom changes both alike, so it never looks the same.
 */
export function panelDocked(size: { innerWidth: number; innerHeight: number; outerWidth: number; outerHeight: number }): boolean {
  if (!size.innerWidth || !size.innerHeight || !size.outerWidth || !size.outerHeight) return false;
  const across = size.innerWidth / size.outerWidth;
  const down = size.innerHeight / size.outerHeight;
  return Math.min(across, down) / Math.max(across, down) < 0.85;
}

/** A moment around `averageMs`, so the next picture cannot be predicted. */
export const randomDelay = (averageMs: number, random: () => number = Math.random) =>
  averageMs * (0.5 + random());

export function formatAway(ms: number): string {
  const total = Math.max(1, Math.round(ms / 1000));
  if (total < 60) return `${total} ${total === 1 ? "second" : "seconds"}`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes} min${rest ? ` ${rest} s` : ""}`;
}

/** Phones and some browsers cannot share a screen at all, so a proctored quiz cannot start there. */
export function canProctor(media: { getUserMedia?: unknown; getDisplayMedia?: unknown } | undefined): boolean {
  return typeof media?.getUserMedia === "function" && typeof media?.getDisplayMedia === "function";
}
