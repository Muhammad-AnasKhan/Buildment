import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StartProgress, startPercent } from "@/components/shell-labs/start-progress";

describe("the bar under a lab's start stages", () => {
  it("starts each stage at the start of its part of the bar", () => {
    expect([0, 1, 2, 3].map((stage) => startPercent(stage, 0))).toEqual([0, 8, 45, 70]);
  });

  it("keeps moving inside a stage, slower and slower, and never reaches the next stage by itself", () => {
    const at = (seconds: number) => startPercent(1, seconds * 1000);
    expect(at(10)).toBeGreaterThan(at(1));
    expect(at(60)).toBeGreaterThan(at(30));
    expect(at(210) - at(180)).toBeGreaterThan(0.3); // a first start's image still moves the bar
    expect(at(210) - at(180)).toBeLessThan(at(30) - at(0));
    expect(startPercent(1, 60 * 60_000)).toBeLessThan(45);
    expect(startPercent(3, 60 * 60_000)).toBeLessThan(97);
  });

  it("never goes back", () => {
    expect(startPercent(0, 0, 52)).toBe(52); // a Restart shows a later stage first, then the early ones
    expect(startPercent(2, 0, 40)).toBe(45);
  });

  it("is a progress bar that says its value", () => {
    const html = renderToStaticMarkup(createElement(StartProgress, { stage: 2 }));
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="45"');
    expect(html).toContain("45%");
  });
});
