import { describe, expect, it } from "vitest";
import { AUDIOBOOK_SPEEDS, speedChoices } from "../../../src/lib/audiobooks";

describe("speedChoices", () => {
  it("offers the standard speeds when one of them is in use", () => {
    expect(speedChoices(1)).toEqual(AUDIOBOOK_SPEEDS);
    expect(speedChoices(1.5)).toEqual(AUDIOBOOK_SPEEDS);
  });

  it("adds a saved speed that is no longer offered, in order, so the control can show it", () => {
    expect(speedChoices(1.15)).toEqual([0.75, 1, 1.15, 1.25, 1.5, 1.75, 2]);
  });
});
