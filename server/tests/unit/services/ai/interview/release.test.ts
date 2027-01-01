import { expect, it, vi } from "vitest";
import type { PrismaClient } from "../../../../../src/generated/prisma/index.js";
import { seedInterviewTracks } from "../../../../../prisma/interview-tracks.js";
import { readRubric, evaluateInterview } from "../../../../../src/services/ai/interview/evaluation.js";
import { scoreInterview } from "../../../../../src/services/ai/interview/scoring.js";
import { practiceAreas } from "../../../../../src/services/ai/interview/practice.js";
import { compareAttempts } from "../../../../../src/services/ai/interview/progress.js";

const chat = vi.hoisted(() => vi.fn());
vi.mock("../../../../../src/services/ai/credentials.js", () => ({ loadInterviewKey: async () => "unit-test-only" }));
vi.mock("../../../../../src/services/ai/openrouter.js", async original => ({
  ...await original<object>(), createChatCompletion: chat,
}));

it("takes every seeded track through evaluation, scoring, practice and comparison", async () => {
  const upsert = vi.fn();
  const db = { $transaction: (run: (tx: unknown) => Promise<void>) => run({ interviewTrack: { upsert } }) };
  await seedInterviewTracks(db as unknown as PrismaClient);
  expect(upsert.mock.calls.map(([item]) => item.create.slug)).toEqual([
    "full-stack", "ai-engineering", "founder", "frontend", "backend",
  ]);

  for (const [{ create }] of upsert.mock.calls) {
    const rubric = readRubric({ ...create, topics: create.topics.create, rubricVersion: 1, weakBelow: 60 });
    const topic = rubric.topics[0];
    const turns = [
      { role: "interviewer", content: "Give an example", at: "1" },
      { role: "candidate", content: "I measured the outcome", at: "2" },
    ];
    chat.mockResolvedValueOnce(JSON.stringify({
      summary: "Add evidence", strengths: ["Specific"], weaknesses: [{ point: "No metric", fix: "Add one" }],
      nextSteps: ["Benchmark"], answers: [{ answer: 1, topic: topic.slug, accuracy: 60, reasoning: 40,
        application: 20, feedback: "Good start", improvement: "Include a baseline" }],
    }));
    const review = await evaluateInterview("learner", turns, rubric);
    const result = scoreInterview(review, rubric);
    expect(result.overallScore).toBe(46);
    expect(result.coveredWeight).toBe(topic.weight);
    expect(result.answers[0].response).toBe(turns[1].content);
    expect(practiceAreas(result, [])).toEqual([{ topic: topic.name, score: 46, suggestion: "Include a baseline", courses: [] }]);
    const topics = result.topics.map(({ slug, name, score, weak, count }) => ({ slug, name, score, weak, count }));
    const first = { ...result, topics, id: "1", track: rubric.name, date: new Date(), score: result.overallScore };
    expect(compareAttempts([{ ...first, id: "2" }, first])).toMatchObject({ change: 0, comparison: "comparable" });
  }
  expect(chat).toHaveBeenCalledTimes(5);
});
