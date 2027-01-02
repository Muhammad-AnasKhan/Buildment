import { describe, expect, it } from "vitest";
import {
  PictureWatcher,
  canProctor,
  formatAway,
  isBlockedShortcut,
  isDevtoolsKey,
  isVirtualCamera,
  panelDocked,
  randomDelay,
  startsScreenshot,
} from "@/lib/integrity/proctoring";
import { IntegrityQueue } from "@/lib/integrity/signals";

const frame = (value: (pixel: number) => number) => {
  const data = new Uint8ClampedArray(64 * 48 * 4);
  for (let i = 0; i < data.length; i += 4) data.fill(value(i / 4), i, i + 3);
  return data;
};
const room = (shift: number) => frame((pixel) => 60 + ((pixel + shift) % 64) * 2);
const key = (overrides: object) => ({ key: "", metaKey: false, shiftKey: false, ctrlKey: false, altKey: false, ...overrides });

function watch(frames: (index: number) => Uint8ClampedArray | null, ms: number, watcher = new PictureWatcher(0), from = 0) {
  let state = watcher.next(frames(0), from);
  for (let at = 250; at <= ms; at += 250) state = watcher.next(frames(at / 250), from + at);
  return state;
}

describe("PictureWatcher", () => {
  it("accepts a moving picture", () => {
    expect(watch((index) => room(index), 1_000)).toBe("ok");
  });

  it("calls a covered lens blank, and recovers when the cover opens", () => {
    const watcher = new PictureWatcher(0);
    expect(watch(() => frame(() => 3), 2_500, watcher)).toBe("blank");
    expect(watch((index) => room(index), 1_000, watcher, 3_000)).toBe("ok");
  });

  it("calls a picture that never changes frozen", () => {
    expect(watch(() => room(0), 5_000)).toBe("frozen");
  });

  it("calls a camera that sends nothing blank", () => {
    expect(watch(() => null, 4_000)).toBe("checking");
    expect(watch(() => null, 6_000)).toBe("blank");
  });
});

describe("keys", () => {
  it("knows how a system screenshot starts", () => {
    expect(startsScreenshot(key({ key: "Meta" }), false)).toBe(true);
    expect(startsScreenshot(key({ key: "Meta" }), true)).toBe(false);
    expect(startsScreenshot(key({ key: "Shift", metaKey: true }), true)).toBe(true);
    expect(startsScreenshot(key({ key: "Shift", shiftKey: true }), false)).toBe(false);
  });

  it("tells developer tools and blocked shortcuts from typing", () => {
    expect(isDevtoolsKey(key({ key: "F12" }))).toBe(true);
    expect(isDevtoolsKey(key({ key: "I", ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(isDevtoolsKey(key({ key: "i" }))).toBe(false);
    expect(isBlockedShortcut(key({ key: "f", ctrlKey: true }))).toBe(true);
    expect(isBlockedShortcut(key({ key: "f" }))).toBe(false);
  });
});

describe("the rest", () => {
  it("spots virtual cameras by name", () => {
    expect(isVirtualCamera("OBS Virtual Camera")).toBe(true);
    expect(isVirtualCamera("Integrated Webcam")).toBe(false);
  });

  it("sees a docked panel but not zoom", () => {
    expect(panelDocked({ innerWidth: 1200, innerHeight: 1080, outerWidth: 1920, outerHeight: 1080 })).toBe(true);
    expect(panelDocked({ innerWidth: 960, innerHeight: 540, outerWidth: 1920, outerHeight: 1080 })).toBe(false);
  });

  it("keeps picture times around the average", () => {
    expect(randomDelay(1000, () => 0)).toBe(500);
    expect(randomDelay(1000, () => 1)).toBe(1500);
  });

  it("writes time away in words", () => {
    expect(formatAway(400)).toBe("1 second");
    expect(formatAway(42_000)).toBe("42 seconds");
    expect(formatAway(125_000)).toBe("2 min 5 s");
  });

  it("needs both the camera and screen sharing", () => {
    const fn = () => undefined;
    expect(canProctor({ getUserMedia: fn, getDisplayMedia: fn })).toBe(true);
    expect(canProctor({ getUserMedia: fn })).toBe(false);
    expect(canProctor(undefined)).toBe(false);
  });

  it("counts only the leaves that are still waiting to be sent", () => {
    const queue = new IntegrityQueue("k", null);
    queue.add("a", "TAB_HIDDEN");
    queue.add("a", "COPY_BLOCKED");
    queue.add("b", "WINDOW_BLUR");
    expect(queue.pendingLeaves("a")).toBe(1);
    queue.ack([queue.nextBatch()!.events[0]!.id]);
    expect(queue.pendingLeaves("a")).toBe(0);
  });
});
