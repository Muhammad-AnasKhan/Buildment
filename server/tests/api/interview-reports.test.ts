import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createCourseFixture } from "../helpers/fixtures.js";
import { createSession } from "../../src/services/auth/session.js";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { saveAiCredential } from "../../src/services/ai/credentials.js";
import { closeAttempt, startAttempt } from "../../src/services/ai/interview/attempts.js";
import { processNextReport } from "../../src/services/ai/interview/reports.js";
import { interviewReport } from "../../src/shared/api/interview-report.js";

const api = request(createApp());
const key = "only-for-local-interview-report-tests";
const review = {
  summary: "You identified the trade-off.", strengths: ["Gave a practical example."],
  weaknesses: [{ point: "Missing evidence", fix: "Measure write latency." }],
  nextSteps: ["Run a benchmark."],
  answers: [{ answer: 1, topic: "database", accuracy: 90, reasoning: 70, application: 50,
    feedback: "Good trade-off.", improvement: "Show the impact." }],
};
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let id: string;
let path: string;
const provider = vi.fn(async (_url: string, _init: RequestInit) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(review) } }] }));
const auth = (req: request.Test) => req.auth(fx.learnerToken, { type: "bearer" });
const get = () => auth(api.get(path + "/report"));
const post = (action: string) => auth(api.post(path + "/" + action));

beforeEach(async () => {
  fx = await createCourseFixture();
  await seedInterviewTracks(prisma);
  vi.stubGlobal("fetch", provider);
  await saveAiCredential(fx.learner.id, { provider: "GEMINI", apiKey: key }, { purpose: "INTERVIEW" });
  const track = await prisma.interviewTrack.findUniqueOrThrow({ where: { slug: "backend" } });
  id = (await startAttempt(fx.learner.id, { trackId: track.id, requestId: randomUUID() })).id;
  path = "/api/v1/interviews/attempts/" + id;
  await prisma.aiInterviewSession.update({ where: { id }, data: { turnCount: 1, transcript: [
    { role: "interviewer", content: "What does an index cost?", at: "1" },
    { role: "candidate", content: "Additional writes.", at: "2" },
  ] } });
  provider.mockClear();
}, 20000);

afterEach(async () => {
  vi.unstubAllGlobals();
  await fx.cleanup();
});

it("queues once, claims once and reopens the same owner-only report", async () => {
  await post("submit").expect(200);
  await post("submit").expect(200);
  expect((await get()).body.data.status).toBe("PENDING");
  await api.get(path + "/report").expect(401);
  const other = (await createSession(fx.mentor.id)).sessionToken;
  await api.get(path + "/report").auth(other, { type: "bearer" }).expect(404);
  await api.post(path + "/report").auth(other, { type: "bearer" }).expect(404);
  await Promise.all([processNextReport(), processNextReport()]);
  expect(provider).toHaveBeenCalledOnce();
  const [url, init] = provider.mock.calls[0];
  expect(url).toContain("generativelanguage.googleapis.com");
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer " + key);
  const body = (await get().expect(200)).body.data;
  expect(interviewReport.parse(body)).toMatchObject({ status: "READY", report: {
    track: "Backend", overallScore: 76, coveredWeight: 20, scoringVersion: 1, rubricVersion: 1,
    answers: [{ score: 76, response: "Additional writes." }],
  } });
  expect(JSON.stringify(body)).not.toMatch(/runId|criteria|Guidance|only-for-local|weight"/);
  expect((await post("report").expect(200)).body.data).toEqual(body);
  await processNextReport();
  expect(provider).toHaveBeenCalledOnce();
});

it("uses the owner’s report and removes courses that leave the catalog", async () => {
  await prisma.course.update({ where: { id: fx.course.id }, data: { title: "000 " + fx.tag, tags: ["SQL"], visibility: "PUBLIC" } });
  provider.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: JSON.stringify({
    ...review, answers: [{ ...review.answers[0], accuracy: 5, reasoning: 5, application: 5 }],
  }) } }] }));
  await post("submit").expect(200);
  await processNextReport();
  const url = path + "/practice";
  const other = (await createSession(fx.mentor.id)).sessionToken;
  await api.get(url).auth(other, { type: "bearer" }).expect(404);
  const read = async () => (await auth(api.get(url)).expect(200)).body.data[0].courses;
  const match = expect.objectContaining({ slug: fx.course.slug, match: "sql" });
  expect(await read()).toContainEqual(match);
  await prisma.course.update({ where: { id: fx.course.id }, data: { status: "DRAFT" } });
  expect(await read()).not.toContainEqual(match);
});

it("keeps cancelled attempts in the owner’s history only", async () => {
  await post("cancel").expect(200);
  const url = "/api/v1/interviews/history";
  await auth(api.get(url + "?page=-1")).expect(400);
  const result = (await auth(api.get(url)).expect(200)).body.data;
  expect(result.items).toMatchObject([{ id, status: "Cancelled", score: null, report: null }]);
  const other = (await createSession(fx.mentor.id)).sessionToken;
  expect((await api.get(url).auth(other, { type: "bearer" }).expect(200)).body.data.items).toEqual([]);
});

it("limits track comparisons to the signed-in learner’s ready reports", async () => {
  const session = await prisma.aiInterviewSession.findUniqueOrThrow({ where: { id } });
  const url = "/api/v1/interviews/tracks/" + session.trackId + "/progress";
  await post("submit").expect(200);
  expect((await auth(api.get(url))).body.data.progress).toBeNull();
  await processNextReport();
  const result = (await auth(api.get(url)).expect(200)).body.data.progress;
  expect(result).toMatchObject({ comparison: "first", recent: [{ id, score: 76 }] });
  const other = (await createSession(fx.mentor.id)).sessionToken;
  expect((await api.get(url).auth(other, { type: "bearer" }).expect(200)).body.data.progress).toBeNull();
});

it("excludes active and abandoned attempts with saved answers", async () => {
  await get().expect(404);
  await post("report").expect(404);
  await post("cancel").expect(200);
  await get().expect(404);
  await post("report").expect(404);
  expect(await prisma.interviewReport.count({ where: { sessionId: id } })).toBe(0);
  expect(provider).not.toHaveBeenCalled();
});

it("keeps malformed provider output private and retries a failed report once", async () => {
  await post("submit").expect(200);
  provider.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "sensitive invalid output" } }] }));
  await processNextReport();
  expect((await get()).body.data).toEqual({ status: "FAILED", error: "EVALUATION" });
  await Promise.all([post("report").expect(202), post("report").expect(202)]);
  await processNextReport();
  expect((await get()).body.data.status).toBe("READY");
  expect(provider).toHaveBeenCalledTimes(2);
});

it("does not silently regrade an older attempt against a different rubric", async () => {
  await prisma.$executeRaw`UPDATE "AiInterviewSession" SET "rubricSnapshot" = NULL, "rubricVersion" = 999 WHERE id = ${id}`;
  await post("submit").expect(200);
  await processNextReport();
  expect((await get()).body.data).toEqual({ status: "FAILED", error: "RUBRIC" });
  expect(provider).not.toHaveBeenCalled();
});

it("marks stalled runs failed without another paid call", async () => {
  await post("submit").expect(200);
  await prisma.interviewReport.update({ where: { sessionId: id },
    data: { status: "EVALUATING", runId: randomUUID(), updatedAt: new Date(0) } });
  await processNextReport();
  expect((await get()).body.data.status).toBe("FAILED");
  expect(provider).not.toHaveBeenCalled();
});

it("uses the original rubric snapshot and does not re-read current weights", async () => {
  const row = await prisma.aiInterviewSession.findUniqueOrThrow({ where: { id } });
  expect(row.rubricSnapshot).toMatchObject({ rubricVersion: 1, name: "Backend" });
  const saved = JSON.parse(JSON.stringify(row.rubricSnapshot));
  saved.name = "Original track name";
  await prisma.aiInterviewSession.update({ where: { id }, data: { rubricSnapshot: saved } });
  await post("submit").expect(200);
  await processNextReport();
  expect((await get()).body.data.report.track).toBe("Original track name");
});

it("does not use an application credential after the learner removes their key", async () => {
  await post("submit").expect(200);
  await prisma.aiCredential.deleteMany({ where: { userId: fx.learner.id, purpose: "INTERVIEW" } });
  await processNextReport();
  expect((await get()).body.data).toEqual({ status: "FAILED", error: "KEY" });
  expect(provider).not.toHaveBeenCalled();
});

it("does not queue a report when an attempt closes with zero answers", async () => {
  const empty = await prisma.aiInterviewSession.update({
    where: { id }, data: { turnCount: 0, transcript: [] },
  });
  await post("submit").expect(409);
  // Exercise the transaction guard independently of the HTTP submit check.
  expect((await closeAttempt(empty, "Submitted", false)).count).toBe(1);
  expect((await auth(api.get("/api/v1/interviews/attempts/active")).expect(200)).body.data.latestReportId).toBeNull();
  expect(await prisma.interviewReport.count({ where: { sessionId: id } })).toBe(0);
  await get().expect(404);
  await post("report").expect(404);
  expect(provider).not.toHaveBeenCalled();
});

it("does not accept a greeting as the only submitted answer", async () => {
  await prisma.aiInterviewSession.update({ where: { id }, data: {
    turnCount: 1, transcript: [{ role: "candidate", content: "Hello?", at: "1" }],
  } });
  await post("submit").expect(409);
  expect(await prisma.interviewReport.count({ where: { sessionId: id } })).toBe(0);
});

it("only links to the signed-in learner's submitted interview", async () => {
  const active = "/api/v1/interviews/attempts/active";
  expect((await auth(api.get(active)).expect(200)).body.data.latestReportId).toBeNull();
  await post("submit").expect(200);
  expect((await auth(api.get(active)).expect(200)).body.data.latestReportId).toBe(id);
  const other = (await createSession(fx.mentor.id)).sessionToken;
  expect((await api.get(active).auth(other, { type: "bearer" }).expect(200)).body.data.latestReportId).toBeNull();
});
