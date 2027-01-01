import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ReportView } from "@/app/(learn)/(main)/interviews/[id]/report/report-view";
import { interviewReport, type ReadyReport } from "@/shared/api/interview-report";

const report: ReadyReport = {
  track: "Backend", overallScore: 0, coveredWeight: 50, elapsedSeconds: 70, durationSeconds: 1500,
  rubricVersion: 2, scoringVersion: 1, evaluatedAt: "2026-12-29T14:00:00.000Z",
  summary: "Use a concrete example.", strengths: ["Explained the goal."],
  weaknesses: [{ point: "No data", fix: "Include a baseline." }], nextSteps: ["Benchmark response time."],
  topics: [
    { name: "API", slug: "api", score: 0, weak: true, count: 1 },
    { name: "Storage", slug: "storage", score: null, weak: false, count: 0 },
  ],
  answers: [{ answer: 1, question: "What was slow?", response: "<script>unsafe</script>",
    score: 0, topic: "api", feedback: "Be specific", improvement: "Add numbers" }],
};

it("distinguishes a real zero from missing evidence and escapes candidate text", () => {
  const html = renderToStaticMarkup(createElement(ReportView, { report }));
  for (const label of ["Backend", "1m 10s of 25m 0s", "Needs practice", "Not assessed", "0 / 100",
    "Be specific", "Add numbers", "Include a baseline.", "Benchmark response time.", "&lt;script&gt;"]) {
    expect(html).toContain(label);
  }
  expect(html).not.toContain("<script>");
});

it("rejects invalid scores and private fields in the browser contract", () => {
  const ready = { status: "READY", report };
  expect(interviewReport.safeParse(ready).success).toBe(true);
  expect(interviewReport.safeParse({ ...ready, report: { ...report, overallScore: 120 } }).success).toBe(false);
  expect(interviewReport.safeParse({ ...ready, report: { ...report, rubricSnapshot: {} } }).success).toBe(false);
});

it.each(["EVALUATING", "PENDING", "NOT_REQUESTED"])("accepts the %s state without fabricated results", (status) => {
  expect(interviewReport.parse({ status })).toEqual({ status });
});
