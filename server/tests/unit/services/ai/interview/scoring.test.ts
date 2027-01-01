import { expect, it } from "vitest";
import { scoreInterview } from "../../../../../src/services/ai/interview/scoring.js";

const rubric = {
  name: "Test", evaluationGuidance: "Explain choices", rubricVersion: 3, weakBelow: 60,
  topics: [
    { slug: "a", name: "A", weight: 60, criteria: ["A"] },
    { slug: "b", name: "B", weight: 30, criteria: ["B"] },
    { slug: "c", name: "C", weight: 10, criteria: ["C"] },
  ],
};
const answer = (n: number, topic: string, mark: number) => ({
  answer: n, topic, accuracy: mark, reasoning: mark, application: mark,
  question: "Why?", response: "Because", feedback: "Explain", improvement: "Add detail",
});
function calculate(...answers: ReturnType<typeof answer>[]) {
  return scoreInterview({ answers, model: "test", nextSteps: [], weaknesses: [], strengths: [], summary: "" }, rubric);
}

it("weights topics once, regardless of answer count, and excludes unassessed topics", () => {
  const result = calculate(answer(1, "a", 100), answer(2, "a", 60), answer(3, "b", 20));
  expect(result.topics.map((t) => t.score)).toEqual([80, 20, null]);
  expect(result.topics.map((t) => t.weak)).toEqual([false, true, false]);
  expect(result).toMatchObject({ overallScore: 60, coveredWeight: 90, rubricVersion: 3, scoringVersion: 1 });
});

it("derives marks from evidence, using the unrounded values for topic means", () => {
  const result = calculate({ ...answer(1, "a", 0), accuracy: 1 }, answer(2, "a", 0));
  expect(result.answers.map((a) => a.score)).toEqual([1, 0]);
  expect(result.overallScore).toBe(0);
  expect(calculate({ ...answer(1, "a", 100), application: 0, reasoning: 50 }).overallScore).toBe(65);
});

it.each([0, 59, 60, 100])("handles the score boundary %i", (mark) => {
  const result = calculate(answer(1, "c", mark));
  expect(result.overallScore).toBe(mark);
  expect(result.topics[2].weak).toBe(mark < 60);
  expect(result).toEqual(calculate(answer(1, "c", mark)));
});

it.each([-1, 101, 5.1, NaN, Infinity])("rejects invalid marks %s", (mark) => {
  expect(() => calculate(answer(1, "a", mark))).toThrow();
});

it("rejects missing evidence, duplicate numbers and unknown topics", () => {
  expect(() => calculate()).toThrow();
  expect(() => calculate(answer(1, "a", 50), answer(1, "a", 50))).toThrow();
  expect(() => calculate(answer(1, "unknown", 10))).toThrow();
});
