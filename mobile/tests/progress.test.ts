import { describe, expect, it } from "vitest";
import { chase, dayOf, place, studied, tierName, weekday } from "../src/lib/progress";

it("writes places, tiers, days and study time the way people say them", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 112].map(place)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "112th"]);
  expect(tierName("SILVER")).toBe("Silver");
  expect(weekday("2026-12-28")).toEqual({ letter: "M", name: "Monday" });
  expect([0, 1500, 3600, 5400].map(studied)).toEqual(["0 min", "25 min", "1 h", "1 h 30 min"]);
});

it("writes the phone's own day, not the day in London", () => {
  expect(dayOf(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  expect(dayOf(new Date(2026, 11, 28, 23, 59))).toBe("2026-12-28");
});

describe("the next person up", () => {
  const entry = (rank: number, name: string, score: number, isYou = false) => ({ rank, name, score, isYou });
  it("says what it takes to pass them", () => {
    expect(chase([entry(1, "Noor A.", 900), entry(2, "Sam K.", 640), entry(3, "You", 571, true)], "XP")).toBe("70 XP more and you pass Sam K.");
  });
  it("takes one more point to pass someone level with you", () => {
    expect(chase([entry(1, "Noor A.", 500), entry(1, "You", 500, true)], "XP")).toBe("1 XP more and you pass Noor A.");
  });
  it("says how far ahead you are at the top, and nothing without you or anyone near", () => {
    expect(chase([entry(1, "You", 500, true), entry(2, "Noor A.", 420)], "XP")).toBe("You lead by 80 XP");
    expect(chase([entry(1, "You", 500, true)], "XP")).toBeNull();
    expect(chase([entry(1, "Noor A.", 500)], "XP")).toBeNull();
  });
});
