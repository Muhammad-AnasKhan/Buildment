import { expect, it } from "vitest";
import { practiceAreas } from "../../../../../src/services/ai/interview/practice.js";

const topic = { name: "Database design", slug: "database", score: 0, count: 1, weak: true };
const course = { slug: "sql-course", title: "Intro", tags: ["SQL"], subcategory: null };
it("matches catalog tags for a zero score without leaking course metadata", () => {
  const [area] = practiceAreas({ topics: [topic], answers: [] }, [course]);
  expect(area.courses).toEqual([{ slug: course.slug, title: course.title, match: "sql" }]);
});
it("skips unassessed and strong topics", () => {
  expect(practiceAreas({ topics: [{ ...topic, score: null }, { ...topic, weak: false }], answers: [] }, [course])).toEqual([]);
});
it("does not invent matches or use substring collisions", () => {
  expect(practiceAreas({ topics: [topic], answers: [] }, [{ ...course, tags: ["nosql"] }])[0].courses).toEqual([]);
});
