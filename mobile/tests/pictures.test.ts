import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { pictureFor, pixelsFor } from "../src/lib/pictures";

const SITE = "https://www.edorax.com";
const cover = "/api/v1/media/courses/c1/cover/a b.webp";

test("a small place gets a small copy from the website", () => {
  expect(pictureFor(cover, 266, SITE)).toBe(`${SITE}/_next/image?url=${encodeURIComponent(cover)}&w=384&q=75`);
  expect(pictureFor(cover, 384, SITE)).toContain("&w=384&");
  expect(pictureFor(cover, 1080, SITE)).toContain("&w=1200&");
});

test("a place wider than the largest copy gets the picture itself", () => {
  expect(pictureFor(cover, 1201, SITE)).toBe(`${SITE}${cover}`);
});

test("a picture from another site is left as it is", () => {
  expect(pictureFor("https://example.com/a.png", 200, SITE)).toBe("https://example.com/a.png");
  expect(pictureFor("//example.com/a.png", 200, SITE)).toBe("https://example.com/a.png");
});

test("a picture that is cut at the sides is asked for as wide as it will be drawn", () => {
  // A square 100 points wide shows the middle of a picture 178 points wide.
  expect(Math.round(pixelsFor(100, 1, 3))).toBe(533);
  expect(pixelsFor(360, 16 / 9, 3)).toBe(1080);
  expect(pixelsFor(100, 3, 1)).toBe(100);
});

test("the website still offers the usual sizes", () => {
  // It refuses any width that is not on its list. These two settings would change that list.
  expect(readFileSync(new URL("../../frontend/next.config.ts", import.meta.url), "utf8")).not.toMatch(/deviceSizes|imageSizes|unoptimized|qualities/);
});
