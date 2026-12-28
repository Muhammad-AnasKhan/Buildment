import { expect, it } from "vitest";
import { place, studied, tierName, weekday } from "../src/lib/progress";

it("writes places, tiers, days and study time the way people say them", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 112].map(place)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "112th"]);
  expect(tierName("SILVER")).toBe("Silver");
  expect(weekday("2026-12-28")).toEqual({ letter: "M", name: "Monday" });
  expect([0, 1500, 3600, 5400].map(studied)).toEqual(["0 min", "25 min", "1 h", "1 h 30 min"]);
});
