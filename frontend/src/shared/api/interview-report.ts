// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import { z } from "zod";

const score = z.int().min(0).max(100);
const text = z.string().min(1);
export const reportContent = z.strictObject({
  track: text,
  elapsedSeconds: z.int().nonnegative(),
  durationSeconds: z.int().positive(),
  coveredWeight: z.int().positive().max(100),
  summary: text,
  strengths: z.array(text),
  weaknesses: z.array(z.strictObject({ point: text, fix: text })),
  nextSteps: z.array(text),
  topics: z.array(z.strictObject({
    slug: text, name: text, score: score.nullable(), count: z.int().nonnegative(),
    weak: z.boolean(),
  })).min(1),
  answers: z.array(z.strictObject({
    answer: z.int().positive(), topic: text, question: z.string(), response: text,
    score, feedback: text, improvement: text,
  })).min(1),
});

const ready = reportContent.extend({
  overallScore: score, scoringVersion: z.int().positive(), rubricVersion: z.int().positive(),
  evaluatedAt: z.iso.datetime(),
});
export const interviewReport = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("NOT_REQUESTED") }),
  z.strictObject({ status: z.literal("PENDING") }),
  z.strictObject({ status: z.literal("EVALUATING") }),
  z.strictObject({ status: z.literal("FAILED"), error: z.enum(["KEY", "QUOTA", "RUBRIC", "EVALUATION"]) }),
  z.strictObject({ status: z.literal("READY"), report: ready }),
]);
export type InterviewReportView = z.infer<typeof interviewReport>;
export type ReadyReport = z.infer<typeof ready>;
