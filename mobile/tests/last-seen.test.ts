import { beforeEach, describe, expect, it } from "vitest";
import { createLastSeen } from "../src/lib/last-seen";

let box: Map<string, string>;
let learner: string | null;
const make = () =>
  createLastSeen({
    who: () => learner,
    storage: {
      get: async (key) => box.get(key) ?? null,
      set: async (key, value) => void box.set(key, value),
      keys: async () => [...box.keys()],
      remove: async (keys) => keys.forEach((key) => box.delete(key)),
    },
  });
beforeEach(() => {
  box = new Map([["edorax.reminder", "kept"]]);
  learner = "u1";
});

describe("opening a screen with what the phone last saw", () => {
  it("answers at once in the same session, and after a restart from the phone", async () => {
    const seen = make();
    seen.keep("u1", "today", { courses: [1] });
    expect(seen.peek("today")).toEqual({ courses: [1] });
    const later = make();
    expect(later.peek("today")).toBeNull();
    expect(await later.read("today")).toEqual({ courses: [1] });
  });

  it("never shows one learner's data to another", async () => {
    const seen = make();
    seen.keep("u1", "today", "mine");
    learner = "u2";
    expect(seen.peek("today")).toBeNull();
    expect(await seen.read("today")).toBeNull();
  });

  it("drops an answer that arrives after its learner signed out", () => {
    const seen = make();
    learner = null;
    seen.keep("u1", "today", "late");
    learner = "u2";
    seen.keep("u1", "today", "later");
    expect([...box.keys()]).toEqual(["edorax.reminder"]);
  });

  it("forgets everything on sign-out, and only its own things", async () => {
    const seen = make();
    seen.keep("u1", "today", "mine");
    await seen.clear();
    expect(seen.peek("today")).toBeNull();
    expect([...box.keys()]).toEqual(["edorax.reminder"]);
  });

  it("treats anything unreadable as nothing", async () => {
    make().keep("u1", "today", "x");
    box.set([...box.keys()].find((key) => key.includes("today"))!, "{broken");
    expect(await make().read("today")).toBeNull();
  });
});
