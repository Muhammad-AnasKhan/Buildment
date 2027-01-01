import { describe, expect, it } from "vitest";
import { catalogCategoryAddress, categoryPreview } from "@/lib/catalog-filters";
import { LAB_KINDS, labKindFromParam } from "@/lib/learn-areas";

describe("lab tabs", () => {
  it("opens the tab in the address, and the terminal labs for anything else", () => {
    expect(labKindFromParam("visual")).toBe("visual");
    expect(labKindFromParam("guided")).toBe("guided");
    expect(labKindFromParam(undefined)).toBe("shell");
    expect(labKindFromParam("video")).toBe("shell");
  });

  it("links the visual labs to their own tab", () => {
    expect(LAB_KINDS.find((kind) => kind.id === "visual")?.href).toBe("/labs?kind=visual");
  });

  it("uses a name a beginner knows", () => {
    expect(JSON.stringify(LAB_KINDS.map((kind) => [kind.name, kind.summary]))).not.toMatch(/shell/i);
  });
});

describe("course tabs", () => {
  it("keeps the search and filters when the category changes", () => {
    expect(catalogCategoryAddress("tech", { q: "ai", price: undefined })).toBe("/catalog?category=tech&q=ai");
    expect(catalogCategoryAddress(undefined, {})).toBe("/catalog");
  });

  it("shows a few courses per category on All, and every course in a category or a search", () => {
    const courses = [1, 2, 3, 4, 5];
    expect(categoryPreview(courses, { category: false, filtering: false })).toEqual([1, 2, 3]);
    expect(categoryPreview(courses, { category: true, filtering: false })).toEqual(courses);
    expect(categoryPreview(courses, { category: false, filtering: true })).toEqual(courses);
  });
});
