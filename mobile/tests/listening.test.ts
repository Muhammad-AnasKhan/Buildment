import { describe, expect, it } from "vitest";
import type { SyllabusModule } from "../src/lib/api-types";
import { clock, listenLength, nextSpeed, readListenState, resumeAt, resumeTarget, savePosition, tracksFor, type Track } from "../src/lib/listening";

const chapter = (slug: string, locked = false) => ({ id: slug, slug, title: `Title ${slug}`, status: "NOT_STARTED" as const, locked });
const modules: SyllabusModule[] = [
  { id: "m1", order: 1, title: "One", completedCount: 0, chapters: [chapter("a"), chapter("b"), chapter("quiz")] },
  { id: "m2", order: 2, title: "Two", completedCount: 0, chapters: [chapter("c", true), chapter("constructor")] },
];
const manifest = {
  version: 1,
  chapters: { a: { file: "a.111.mp3", minutes: 4, bytes: 9 }, b: { file: "b.222.mp3", minutes: 5, bytes: 9 }, c: { file: "c.mp3", minutes: 5, bytes: 9 } },
  variants: { books: { b: { file: "books-b.mp3", minutes: 6, bytes: 9 } } },
};
const list = (variant?: string) => tracksFor({ manifest, baseUrl: "https://audio.test", course: "net", modules, variant });
const tracks: Track[] = ["a", "b", "c"].map((slug) => ({ chapter: slug, title: slug, module: "One", minutes: 5, src: slug }));

describe("a course's recordings", () => {
  it("lists them in reading order without locked or unrecorded chapters", () => {
    expect(list().map((track) => track.src)).toEqual(["https://audio.test/net/a.111.mp3", "https://audio.test/net/b.222.mp3"]);
  });

  it("prefers the learner's version of a chapter", () => {
    expect(list("books").map((track) => track.src)).toEqual(["https://audio.test/net/a.111.mp3", "https://audio.test/net/books-b.mp3"]);
    expect(list("unknown")).toHaveLength(2);
  });

  it("ignores a broken list or a file name that is not a plain mp3", () => {
    const from = (value: unknown) => tracksFor({ manifest: value, baseUrl: "x", course: "net", modules });
    for (const value of [null, "x", [], {}, { chapters: null }, { chapters: { a: { file: "../../x.mp3", minutes: 1 } } }, { chapters: { a: { file: "a.mp3", minutes: 0 } } }]) expect(from(value)).toEqual([]);
  });
});

describe("picking up where you stopped", () => {
  it("resumes in the middle, and starts again from the very start or end", () => {
    expect(resumeAt({ p: 61, d: 300 })).toBe(61);
    expect(resumeAt({ p: 2, d: 300 })).toBe(0);
    expect(resumeAt({ p: 298, d: 300 })).toBe(0);
    expect(resumeAt({ p: 61, d: 300, done: true })).toBe(0);
    expect(resumeAt(undefined)).toBe(0);
  });

  it("goes back to the chapter heard last", () => {
    expect(resumeTarget(tracks, null)).toEqual({ index: 0, at: 0 });
    expect(resumeTarget(tracks, savePosition(null, "b", 90.7, 300, 1))).toEqual({ index: 1, at: 90 });
  });

  it("moves to the next unheard chapter after a finished one, and wraps round", () => {
    const heardB = savePosition(null, "b", 300, 300, 1);
    expect(resumeTarget(tracks, heardB)).toEqual({ index: 2, at: 0 });
    expect(resumeTarget(tracks, savePosition(heardB, "c", 299, 300, 2))).toEqual({ index: 0, at: 0 });
  });

  it("copes with a chapter that has left the course", () => {
    expect(resumeTarget(tracks, savePosition(null, "gone", 50, 300, 1))).toEqual({ index: 0, at: 0 });
  });

  it("keeps other chapters, keeps the known length, and keeps a heard chapter heard", () => {
    let state = savePosition(null, "a", 40, 300, 1);
    state = savePosition(state, "b", 300, 300, 2);
    state = savePosition(state, "b", 10, 0, 3);
    expect(state).toEqual({ chapter: "b", at: 3, tracks: { a: { p: 40, d: 300 }, b: { p: 10, d: 300, done: true } } });
  });

  it("survives being saved to the phone, and ignores damaged data", () => {
    const state = savePosition(null, "a", 40, 300, 1);
    expect(readListenState(JSON.stringify(state))).toEqual(state);
    for (const raw of [null, "", "{", "[]", "null", '{"chapter":"a","at":1}']) expect(readListenState(raw)).toBeNull();
    expect(readListenState('{"chapter":"a","at":1,"tracks":{"a":{"p":"x","d":1},"b":{"p":5,"d":9}}}')?.tracks).toEqual({ b: { p: 5, d: 9 } });
  });
});

describe("player labels", () => {
  it("shows time, length and speed", () => {
    expect([clock(65), clock(3729), clock(NaN)]).toEqual(["1:05", "1:02:09", "0:00"]);
    expect([listenLength(0.2), listenLength(60), listenLength(200)]).toEqual(["1 min", "1 h", "3 h 20 min"]);
    expect([nextSpeed(1), nextSpeed(2)]).toEqual([1.25, 0.75]);
  });
});
