import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../../../../src/components/marketing/edorax/hero-floaters.module.css", import.meta.url), "utf8");

/** The first #rrggbb of a property in a rule. */
function colour(rule: string, property: string): string {
  const body = css.split(`${rule} {`)[1]?.split("}")[0] ?? "";
  return new RegExp(`(?:^|\\s)${property}:\\s*(#[0-9a-f]{6})`, "i").exec(body)?.[1] ?? "";
}

function light(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(text: string, ground: string): number {
  const [low, high] = [light(text), light(ground)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

it("keeps the small Need and Got words and numbers easy to read", () => {
  const ground = colour(".needGot", "background");
  expect(contrast(colour(".needGot small", "color"), ground)).toBeGreaterThanOrEqual(5);
  expect(contrast(colour(".needGot b", "color"), ground)).toBeGreaterThanOrEqual(5);
});
