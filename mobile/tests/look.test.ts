import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { color } from "../src/components/theme";
import { largestScale, widestWord } from "../src/lib/large-text";

/** WCAG contrast between two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe("fields", () => {
  it("have an edge that is easy to see inside and outside the field", () => {
    expect(contrast(color.field, color.card)).toBeGreaterThanOrEqual(3);
    expect(contrast(color.field, color.paper)).toBeGreaterThanOrEqual(3);
  });
});

describe("headings at a large text size", () => {
  const phone = 360 - 40;

  it("stop growing when the longest word fills the line", () => {
    const scale = largestScale("Communication at work", 27, phone) ?? 0;
    expect(scale).toBeGreaterThan(1);
    // 10.11 em is the measured width of "Communication" in the heading font.
    expect(10.11 * 27 * scale).toBeLessThanOrEqual(phone);
  });

  it("let short words grow as large as the phone asks", () => {
    expect(largestScale("Ranks", 27, phone)).toBeGreaterThan(2);
  });

  it("never make text smaller than its normal size", () => {
    expect(largestScale("Internationalization", 27, 200)).toBe(1);
  });

  it("count the parts of a word that may wrap at a hyphen on their own", () => {
    expect(largestScale("Event-driven", 27, phone)).toBe(largestScale("Event-", 27, phone));
  });

  it("leave room for the widest letters, in both fonts", () => {
    // Measured in the fonts themselves, the body font at its boldest.
    const measured = { mammoth: [6.62, 5.07], Management: [8.56, 6.47], commitments: [8.97, 6.93], Recommendations: [11.98, 9.26], Communication: [10.11, 7.86] };
    for (const [word, [heading, body]] of Object.entries(measured) as [string, [number, number]][]) {
      expect(widestWord(word)).toBeGreaterThanOrEqual(heading);
      expect(widestWord(word, "body")).toBeGreaterThanOrEqual(body);
    }
  });

  it("have no limit without words", () => {
    expect(largestScale("", 27, phone)).toBeUndefined();
  });
});

it("gives every screen a title, so a file name never shows as one", () => {
  const app = new URL("../src/app/", import.meta.url);
  const layout = readFileSync(new URL("_layout.tsx", app), "utf8");
  const screens = readdirSync(app).filter((name) => name.endsWith(".tsx") && name !== "_layout.tsx").map((name) => name.replace(".tsx", ""));
  expect(screens).toContain("+not-found");
  for (const name of screens) expect(layout).toMatch(new RegExp(`<Stack\\.Screen name="${name.replace("+", "\\+")}" options=\\{\\{[^\\n]*title: `));
});
