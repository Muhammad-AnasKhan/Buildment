import { describe, expect, it } from "vitest";
import { planUrlStep } from "@/lib/url-step";

const at = "https://www.edorax.com/voice";

describe("planUrlStep", () => {
  it("opens a step as a browser step of its own, so Back returns to the page", () => {
    expect(planUrlStep(at, "mode", "recall", false)).toEqual({ kind: "push", url: "/voice?mode=recall" });
  });

  it("goes back in the browser when the page itself opened the step", () => {
    expect(planUrlStep(`${at}?mode=recall`, "mode", null, true)).toEqual({ kind: "back" });
  });

  it("stays on the page when the step was opened by a link", () => {
    expect(planUrlStep(`${at}?mode=recall&topic=git-basics`, "mode", null, false, ["topic"])).toEqual({ kind: "replace", url: "/voice" });
  });

  it("moves between steps without adding one for each", () => {
    expect(planUrlStep("https://www.edorax.com/my-questions?course=docker&question=a#top", "question", "b", true)).toEqual({
      kind: "replace",
      url: "/my-questions?course=docker&question=b#top",
    });
  });

  it("does nothing when the step is already there", () => {
    expect(planUrlStep(at, "mode", null, false)).toEqual({ kind: "none" });
    expect(planUrlStep(`${at}?mode=recall`, "mode", "recall", true)).toEqual({ kind: "none" });
  });

  it("drops what belonged to the last step when a new one opens", () => {
    expect(planUrlStep(`${at}?topic=git-basics`, "mode", "recall", false, ["topic"])).toEqual({ kind: "push", url: "/voice?mode=recall" });
  });
});
