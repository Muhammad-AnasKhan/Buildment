import { expect, it } from "vitest";
import { attemptStatusBadge, deltaTone, scoreTone } from "@/app/(learn)/(main)/interviews/score-tone";

it("maps interview scores to Edorax semantic bands", () => {
  expect(scoreTone(86)).toMatchObject({ label: "Strong", fill: "bg-ok" });
  expect(scoreTone(74)).toMatchObject({ label: "On track", fill: "bg-primary" });
  expect(scoreTone(55)).toMatchObject({ label: "Needs practice", fill: "bg-destructive" });
  expect(scoreTone(70, true)).toMatchObject({ label: "Needs practice", fill: "bg-destructive" });
});

it("maps attempt statuses and score deltas cleanly", () => {
  expect(attemptStatusBadge("Submitted")).toContain("text-ok");
  expect(attemptStatusBadge("In progress")).toContain("text-primary");
  expect(attemptStatusBadge("Abandoned")).toContain("text-destructive");
  expect(deltaTone(12)).toBe("text-ok");
  expect(deltaTone(-5)).toBe("text-destructive");
  expect(deltaTone(0)).toBe("text-muted-foreground");
});
