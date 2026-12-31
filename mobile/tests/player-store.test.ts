import { beforeEach, describe, expect, it, vi } from "vitest";
import { readListenState, type Track } from "../src/lib/listening";
import { createPlayerStore, listenKey, type Book, type SoundStatus } from "../src/lib/player-store";

const track = (chapter: string): Track => ({ chapter, title: `Title ${chapter}`, module: "One", minutes: 5, src: `https://audio.test/${chapter}.mp3` });
const book: Book = { course: "net", title: "Networking", tracks: [track("a"), track("b"), track("c")] };

function setup() {
  const box = new Map<string, string>();
  const storage = { get: vi.fn(async (key: string) => box.get(key) ?? null), set: vi.fn(async (key: string, value: string) => void box.set(key, value)) };
  let listener: (status: SoundStatus) => void = () => undefined;
  const sound = { load: vi.fn(), play: vi.fn(), pause: vi.fn(), seekTo: vi.fn(), setSpeed: vi.fn(), describe: vi.fn(), onStatus: (next: typeof listener) => void (listener = next) };
  let time = 1_000_000;
  const player = createPlayerStore({ sound, storage, now: () => time });
  const report = (status: Partial<SoundStatus>) => listener({ currentTime: 0, duration: 300, playing: true, isLoaded: true, isBuffering: false, didJustFinish: false, ...status });
  const place = (user = "u1") => readListenState(box.get(listenKey(user, "net")) ?? null);
  return { box, storage, sound, player, report, place, pass: (seconds: number) => (time += seconds * 1000) };
}
let s: ReturnType<typeof setup>;
beforeEach(() => void (s = setup()));

describe("remembering the place", () => {
  it("saves every few seconds while playing, not on every report", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.storage.set.mockClear();
    for (let second = 1; second <= 12; second++) {
      s.pass(1);
      s.report({ currentTime: second });
    }
    expect(s.storage.set.mock.calls.filter(([key]) => key === listenKey("u1", "net")).length).toBeLessThanOrEqual(3);
    expect(s.place()).toMatchObject({ chapter: "a", tracks: { a: { d: 300 } } });
    expect(s.place()!.tracks.a!.p).toBeGreaterThanOrEqual(5);
  });

  it("saves at once on pause, on a jump, and when the app leaves the screen", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 41 });
    s.player.toggle();
    expect(s.sound.pause).toHaveBeenCalled();
    expect(s.place()!.tracks.a!.p).toBe(41);
    s.player.seek(100);
    expect(s.place()!.tracks.a!.p).toBe(100);
    s.report({ currentTime: 104 });
    s.player.keepPlace();
    expect(s.place()!.tracks.a!.p).toBe(104);
  });

  it("goes back to the saved second before any sound plays", async () => {
    s.box.set(listenKey("u1", "net"), JSON.stringify({ chapter: "b", at: 1, tracks: { b: { p: 90, d: 300 } } }));
    await s.player.open("u1", book);
    expect(s.sound.load).toHaveBeenCalledWith("https://audio.test/b.mp3");
    expect(s.sound.play).not.toHaveBeenCalled();
    s.report({ currentTime: 0, isLoaded: false, playing: false });
    expect(s.sound.seekTo).not.toHaveBeenCalled();
    s.report({ currentTime: 0, playing: false });
    expect(s.sound.seekTo).toHaveBeenLastCalledWith(90);
    expect(s.sound.play).not.toHaveBeenCalled();
    s.report({ currentTime: 90, playing: false });
    expect(s.sound.play).toHaveBeenCalledTimes(1);
    expect(s.player.get()).toMatchObject({ index: 1, position: 90 });
  });

  // The player reports the old file for a moment after a new one is asked for.
  it("never saves the last chapter's time under the next chapter", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 200 });
    s.player.jump(1);
    s.pass(60);
    s.report({ currentTime: 201 });
    expect(s.place()!.tracks.b).toBeUndefined();
    s.report({ currentTime: 0 });
    s.pass(60);
    s.report({ currentTime: 6 });
    expect(s.place()).toMatchObject({ chapter: "b", tracks: { a: { p: 200 }, b: { p: 6 } } });
  });

  // A busy phone delivers what it had waiting all at once.
  it("does not believe the last chapter's reports however many arrive together", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 132, duration: 242 });
    s.player.jump(1);
    for (let i = 0; i < 30; i++) s.report({ currentTime: 132, duration: 242 });
    expect(s.player.get()).toMatchObject({ index: 1, position: 0, duration: 300 });
    s.player.toggle();
    expect(s.place()!.tracks.b).toBeUndefined();
  });

  it("plays anyway when the sound will not jump", async () => {
    s.box.set(listenKey("u1", "net"), JSON.stringify({ chapter: "b", at: 1, tracks: { b: { p: 90, d: 300 } } }));
    await s.player.open("u1", book);
    for (let i = 0; i < 12; i++, s.pass(0.5)) s.report({ currentTime: 0, playing: false });
    expect(s.sound.play).toHaveBeenCalledTimes(1);
  });

  it("keeps two learners on one phone apart", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 50 });
    s.player.close();
    await s.player.open("u2", book);
    expect(s.player.get()).toMatchObject({ index: 0, position: 0 });
    s.report({ currentTime: 0 });
    s.report({ currentTime: 9 });
    s.player.close();
    expect(s.place("u1")!.tracks.a!.p).toBe(50);
    expect(s.place("u2")!.tracks.a!.p).toBe(9);
  });
});

describe("moving through a course", () => {
  it("marks a chapter heard at its end and starts the next from the top", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 300, playing: false, didJustFinish: true });
    expect(s.place()!.tracks.a).toMatchObject({ done: true });
    expect(s.sound.load).toHaveBeenLastCalledWith("https://audio.test/b.mp3");
    expect(s.sound.play).toHaveBeenCalledTimes(2);
  });

  it("stops after the last chapter, and play starts it again", async () => {
    await s.player.open("u1", book, "c");
    s.report({ currentTime: 0 });
    s.report({ currentTime: 300, playing: false, didJustFinish: true });
    expect(s.sound.load).toHaveBeenCalledTimes(1);
    expect(s.player.get()).toMatchObject({ playing: false, waiting: false });
    s.player.toggle();
    expect(s.sound.load).toHaveBeenCalledTimes(2);
    expect(s.player.get().position).toBe(0);
  });

  it("does not restart the chapter that is already playing", async () => {
    await s.player.open("u1", book, "a");
    s.report({ currentTime: 0 });
    s.report({ currentTime: 30 });
    await s.player.open("u1", book, "a");
    expect(s.sound.load).toHaveBeenCalledTimes(1);
    expect(s.sound.pause).not.toHaveBeenCalled();
  });

  it("plays the last course asked for when two are tapped quickly", async () => {
    const other: Book = { course: "sql", title: "SQL", tracks: [track("z")] };
    await Promise.all([s.player.open("u1", book), s.player.open("u1", other)]);
    expect(s.sound.load.mock.calls).toEqual([["https://audio.test/z.mp3"]]);
  });
});

describe("controls", () => {
  it("skips within the chapter only", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 10 });
    s.player.back();
    expect(s.sound.seekTo).toHaveBeenLastCalledWith(0);
    s.report({ currentTime: 290 });
    s.player.forward();
    expect(s.sound.seekTo).toHaveBeenLastCalledWith(299);
  });

  it("can be paused while it is still loading", async () => {
    s.box.set(listenKey("u1", "net"), JSON.stringify({ chapter: "b", at: 1, tracks: { b: { p: 90, d: 300 } } }));
    await s.player.open("u1", book);
    s.player.toggle();
    s.report({ currentTime: 90, playing: false });
    expect(s.sound.play).not.toHaveBeenCalled();
    expect(s.player.get()).toMatchObject({ playing: false, waiting: false });
  });

  it("keeps the place after a failed download and tries again from there", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 120 });
    s.report({ currentTime: 0, playing: false, error: "network" });
    expect(s.player.get()).toMatchObject({ error: true, position: 120 });
    s.player.toggle();
    s.report({ currentTime: 0, playing: false });
    expect(s.sound.seekTo).toHaveBeenLastCalledWith(120);
  });

  it("remembers the speed for next time", async () => {
    s.player.setSpeed(1.25);
    const again = createPlayerStore({ sound: s.sound, storage: s.storage });
    await again.restoreSpeed();
    expect(again.get().speed).toBe(1.25);
  });
});

describe("the way back", () => {
  it("goes to the start of a chapter that is well under way, and to the chapter before from its first seconds", async () => {
    await s.player.open("u1", book, "b");
    s.report({ currentTime: 0 });
    s.report({ currentTime: 80 });
    s.player.previous();
    expect(s.sound.seekTo).toHaveBeenLastCalledWith(0);
    expect(s.player.get()).toMatchObject({ index: 1, position: 0 });
    s.report({ currentTime: 2 });
    s.player.previous();
    expect(s.player.get().index).toBe(0);
  });

  it("starts the first chapter again, which has none before it", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 3 });
    s.player.previous();
    expect(s.player.get()).toMatchObject({ index: 0, position: 0 });
  });
});

describe("the moment between pressing play and the first sound", () => {
  it("shows waiting, not paused, on a slow connection", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0, playing: true });
    s.report({ currentTime: 0, playing: false });
    expect(s.player.get()).toMatchObject({ playing: false, waiting: true });
    s.report({ currentTime: 0.6, playing: true });
    expect(s.player.get()).toMatchObject({ playing: true, waiting: false });
    // Once it has moved, "not playing" is real, for example a phone call.
    s.report({ currentTime: 0.9, playing: false });
    expect(s.player.get()).toMatchObject({ playing: false, waiting: false });
  });

  it("stops waiting when no sound comes", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0, playing: false });
    s.pass(11);
    s.report({ currentTime: 0, playing: false });
    expect(s.player.get()).toMatchObject({ playing: false, waiting: false });
  });

  it("stays paused when the learner pauses before the sound starts", async () => {
    await s.player.open("u1", book);
    s.player.toggle();
    s.report({ currentTime: 0, playing: false });
    expect(s.player.get()).toMatchObject({ playing: false, waiting: false });
  });
});

describe("the sleep timer", () => {
  it("pauses when the time is up and keeps the place", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.player.setSleep(15);
    s.pass(14 * 60);
    s.report({ currentTime: 100 });
    expect(s.sound.pause).not.toHaveBeenCalled();
    s.pass(61);
    s.report({ currentTime: 161 });
    expect(s.sound.pause).toHaveBeenCalledTimes(1);
    expect(s.player.get()).toMatchObject({ playing: false, sleep: null });
    expect(s.place()!.tracks.a!.p).toBe(161);
  });

  it("can stop at the end of the chapter instead of starting the next", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.player.setSleep("chapter");
    expect(s.player.get().sleep).toEqual({ choice: "chapter", until: null });
    s.report({ currentTime: 300, playing: false, didJustFinish: true });
    expect(s.sound.load).toHaveBeenCalledTimes(1);
    expect(s.player.get()).toMatchObject({ index: 0, sleep: null });
  });

  // The lock screen's play button goes past the app: only the report tells of it.
  it.each(["the play button", "another chapter", "the lock screen"])("does not stop sound started again after the time ran out, from %s", async (from) => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.player.setSleep(15);
    s.player.toggle();
    s.report({ currentTime: 0, playing: false });
    s.pass(20 * 60);
    s.sound.pause.mockClear();
    if (from === "the play button") s.player.toggle();
    if (from === "another chapter") s.player.jump(1);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 1 });
    expect(s.sound.pause).not.toHaveBeenCalled();
    expect(s.player.get()).toMatchObject({ playing: true, sleep: null });
  });

  it("still stops when the time runs out while the sound is loading", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.player.setSleep(15);
    s.pass(5);
    s.report({ currentTime: 5 });
    s.report({ currentTime: 5, playing: false, isBuffering: true });
    s.pass(16 * 60);
    s.report({ currentTime: 5, playing: false, isBuffering: true });
    s.report({ currentTime: 6 });
    expect(s.sound.pause).toHaveBeenCalledTimes(1);
    expect(s.player.get()).toMatchObject({ playing: false, sleep: null });
  });

  it("starts counting again when another time is chosen, and turns off when asked or when the player closes", async () => {
    await s.player.open("u1", book);
    s.player.setSleep(15);
    s.pass(10 * 60);
    s.player.setSleep(30);
    expect(s.player.get().sleep).toEqual({ choice: 30, until: 1_000_000 + 40 * 60_000 });
    s.player.setSleep(null);
    expect(s.player.get().sleep).toBeNull();
    s.player.setSleep(15);
    s.player.close();
    expect(s.player.get().sleep).toBeNull();
  });
});

describe("what was heard last", () => {
  const last = () => JSON.parse(s.box.get("edorax.heard.u1") ?? "null");

  it("is kept with the place, for a card that offers to carry on", async () => {
    await s.player.open("u1", book);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 41 });
    s.player.toggle();
    expect(last()).toEqual({ course: "net", courseTitle: "Networking", coverUrl: null, title: "Title a", position: 41, duration: 300 });
  });

  it("is the next chapter once one ends, and nothing after the last", async () => {
    await s.player.open("u1", book, "b");
    s.report({ currentTime: 0 });
    s.player.setSleep("chapter");
    s.report({ currentTime: 300, playing: false, didJustFinish: true });
    expect(last()).toMatchObject({ title: "Title c", position: 0 });
    s.player.jump(2);
    s.report({ currentTime: 0 });
    s.report({ currentTime: 300, playing: false, didJustFinish: true });
    expect(last()).toBeNull();
  });
});
