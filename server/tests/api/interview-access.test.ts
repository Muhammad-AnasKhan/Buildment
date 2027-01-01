import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { env } from "../../src/config/env.js";
import { prisma } from "../../src/db/prisma.js";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { saveAiCredential } from "../../src/services/ai/credentials.js";
import { processNextReport } from "../../src/services/ai/interview/reports.js";
import { createCourseFixture, createOrganizationFixture } from "../helpers/fixtures.js";

function mockEvaluation(topicSlug: string) {
  return JSON.stringify({
    summary: "Solid answers with clear reasoning.",
    strengths: ["Explained failure modes clearly."],
    weaknesses: [{ point: "Add more concrete numbers.", fix: "Share latency metrics before and after." }],
    nextSteps: ["Practice sizing database connection pools."],
    answers: [
      {
        answer: 1,
        topic: topicSlug,
        accuracy: 85,
        reasoning: 80,
        application: 80,
        feedback: "Clear explanation of the problem.",
        improvement: "Add numbers to support the trade-off.",
      },
    ],
  });
}

it("enforces paid/BYOK/Pathment access rules, runs paid and Pathment attempts on Edorax's platform key with daily caps", async () => {
  const fx = await createCourseFixture();
  const org = await createOrganizationFixture(fx.course.id);
  const app = createApp();
  const prevGeminiKey = env.GEMINI_API_KEY;
  const prevDailyLimit = env.VOICE_LIVE_DAILY_LIMIT;

  try {
    await seedInterviewTracks(prisma);
    const track = await prisma.interviewTrack.findUniqueOrThrow({ where: { slug: "backend" } });
    env.GEMINI_API_KEY = "test-platform-gemini-key";
    env.VOICE_LIVE_DAILY_LIMIT = 2;

    vi.stubGlobal("fetch", async (input: string | URL | { url: string }) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("chat/completions")) {
        return Response.json({ choices: [{ message: { content: mockEvaluation("role-execution") } }] });
      }
      return new Response("{}", { status: 200 });
    });

    // 1. Free learner without own key cannot start a track interview, and GET /access explains why.
    const freeAccess = await request(app)
      .get("/api/v1/interviews/access")
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
    expect(freeAccess.body.data).toMatchObject({
      canStartTracks: false,
      keySource: "none",
      hasOwnKey: false,
      isPaidLearner: false,
    });

    await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ trackId: track.id, requestId: randomUUID() })
      .expect(403);

    // 2. Pathment assigns an interview to this free learner (no key, no paid course).
    const assignedRes = await request(app)
      .post("/integrations/v1/interviews")
      .set(org.headers)
      .send({
        student_email: fx.learner.email,
        title: "Pathment Screening Round",
        interviewer_role: "Engineering Manager",
        interviewer_name: "Sara",
        instructions: "Act as Sara, an Engineering Manager running a short technical screening.",
        external_assignment_id: `pathment-platform-${fx.tag}`,
        max_minutes: 15,
      })
      .expect(201);
    const assignedId = assignedRes.body.interview_id as string;

    // Learner starts Pathment-assigned interview on Edorax's platform key (1st of 2 daily slots).
    const startedAssigned = await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ assignedInterviewId: assignedId, requestId: randomUUID() })
      .expect(200);
    const assignedAttemptId = startedAssigned.body.data.id as string;

    // Simulate candidate answer, submit, and score report on Edorax's platform key (no user key!).
    await prisma.aiInterviewSession.update({
      where: { id: assignedAttemptId },
      data: {
        turnCount: 1,
        transcript: [
          { role: "interviewer", content: "Describe a production outage you handled.", at: new Date().toISOString() },
          { role: "candidate", content: "I isolated a slow migration lock and rolled back safely.", at: new Date().toISOString() },
        ],
      },
    });
    await request(app)
      .post(`/api/v1/interviews/attempts/${assignedAttemptId}/submit`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
    await processNextReport();

    const reportRes = await request(app)
      .get(`/api/v1/interviews/attempts/${assignedAttemptId}/report`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
    expect(reportRes.body.data.status).toBe("READY");
    expect(reportRes.body.data.report.overallScore).toBeGreaterThan(0);

    // 3. Learner pays for a course -> can now start practice tracks on Edorax's platform key.
    await prisma.payment.create({
      data: {
        enrollmentId: fx.enrollment.id,
        amountCents: 4900,
        learnerAmountCents: 4900,
        originalAmountCents: 4900,
        status: "SUCCEEDED",
        paidAt: new Date(),
      },
    });

    const paidAccess = await request(app)
      .get("/api/v1/interviews/access")
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
    expect(paidAccess.body.data).toMatchObject({
      canStartTracks: true,
      keySource: "platform",
      isPaidLearner: true,
      dailyLimit: 2,
      remainingToday: 1,
    });

    // Starts 2nd platform interview today (uses final slot).
    const paidAttempt = await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ trackId: track.id, requestId: randomUUID() })
      .expect(200);
    await request(app)
      .post(`/api/v1/interviews/attempts/${paidAttempt.body.data.id}/cancel`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);

    // 3rd platform interview today hits the daily cap (429).
    await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ trackId: track.id, requestId: randomUUID() })
      .expect(429);

    // 4. Adding own Gemini key bypasses Edorax's daily platform cap.
    await saveAiCredential(
      fx.learner.id,
      { provider: "GEMINI", apiKey: "test-user-own-gemini-key" },
      { purpose: "INTERVIEW" },
    );
    const byokAccess = await request(app)
      .get("/api/v1/interviews/access")
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
    expect(byokAccess.body.data).toMatchObject({
      canStartTracks: true,
      keySource: "byok",
      hasOwnKey: true,
      dailyLimit: null,
      remainingToday: null,
    });

    const byokAttempt = await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ trackId: track.id, requestId: randomUUID() })
      .expect(200);
    await request(app)
      .post(`/api/v1/interviews/attempts/${byokAttempt.body.data.id}/cancel`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
  } finally {
    env.GEMINI_API_KEY = prevGeminiKey;
    env.VOICE_LIVE_DAILY_LIMIT = prevDailyLimit;
    vi.unstubAllGlobals();
    await prisma.platformAiCall.deleteMany({ where: { userId: fx.learner.id } }).catch(() => {});
    await org.cleanup();
    await fx.cleanup();
  }
}, 25000);
