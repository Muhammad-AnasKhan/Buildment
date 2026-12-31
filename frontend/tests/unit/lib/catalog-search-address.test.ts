import { describe, expect, it } from "vitest";
import { catalogSearchAddress } from "@/lib/catalog-filters";

describe("catalogSearchAddress", () => {
  it("keeps the typed words and leaves out filters nobody set", () => {
    expect(catalogSearchAddress([["q", "crack"], ["price", ""], ["level", ""], ["topic", ""], ["sort", "recommended"]])).toBe("/catalog?q=crack");
  });

  it("keeps the category and the filters in use", () => {
    expect(catalogSearchAddress([["category", "tech"], ["q", "docker"], ["price", "free"], ["sort", "title"]])).toBe("/catalog?category=tech&q=docker&price=free&sort=title");
  });

  it("goes back to the plain catalog when the box is emptied", () => {
    expect(catalogSearchAddress([["q", "   "], ["sort", "recommended"]])).toBe("/catalog");
  });

  it("trims spaces and escapes signs that mean something in an address", () => {
    expect(catalogSearchAddress([["q", "  c++ & ai "]])).toBe("/catalog?q=c%2B%2B+%26+ai");
  });
});
