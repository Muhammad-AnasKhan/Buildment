import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { saveAiCredential } from "../../src/services/ai/credentials.js";
import { processNextReport } from "../../src/services/ai/interview/reports.js";
import { createSession } from "../../src/services/auth/session.js";
import { createCourseFixture } from "../helpers/fixtures.js";

function mockGeminiEvaluation(topicSlug: string) {
  return JSON.stringify({
    summary: "Clear and grounded reasoning with concrete examples.",
    strengths: ["Explained failure modes with real production metrics."],
    weaknesses: [{ point: "Could go deeper on rollback testing.", fix: "Describe how you verify the rollback path in staging." }],
    nextSteps: ["Practice explaining one trade-off per architectural layer."],
    answers: [
      {
        answer: 1,
        topic: topicSlug,
        accuracy: 85,
        reasoning: 80,
        application: 85,
        feedback: "You gave a clear step-by-step explanation of the incident.",
        improvement: "Quantify the latency impact before and after the fix.",
      },
    ],
  });
}

it("runs mentor-assigned and custom-topic interviews through unified attempts, reports, and history", async () => {
  const fx = await createCourseFixture();
  const otherLearner = await prisma.user.create({
    data: {
      email: `other-unified-${fx.tag}@test.local`,
      name: "Other Learner",
      emailVerified: new Date(),
    },
  });
  const mentorSession = await createSession(fx.mentor.id);
  const otherSession = await createSession(otherLearner.id);
  const app = createApp();

  try {
    vi.stubGlobal("fetch", async (input: string | URL | { url: string }) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("chat/completions")) {
        return Response.json({ choices: [{ message: { content: mockGeminiEvaluation("role-execution") } }] });
      }
      return new Response("{}", { status: 200 });
    });

    await saveAiCredential(
      fx.learner.id,
      { provider: "GEMINI", apiKey: "test-gemini-unified-key" },
      { purpose: "INTERVIEW" }
    );
    await saveAiCredential(
      otherLearner.id,
      { provider: "GEMINI", apiKey: "test-gemini-other-key" },
      { purpose: "INTERVIEW" }
    );

    // 1. Mentor creates an assigned interview for fx.learner
    const created = await request(app)
      .post("/api/v1/teach/interviews")
      .auth(mentorSession.sessionToken, { type: "bearer" })
      .send({
        title: "Staff Backend Ownership Check",
        interviewerRole: "Engineering Manager",
        interviewerName: "Morgan",
        learnerBrief: "Walk through a production scaling incident you led.",
        mentorInstructions: "Act as Morgan, an Engineering Manager probing ownership and incident response.",
        privateRubric: "Check concrete metrics, clear ownership, and calm communication.",
        maxMinutes: 15,
        learnerEmail: fx.learner.email,
      })
      .expect(201);

    const assigned = created.body.data.interview;
    expect(assigned.launchPath).toBe(`/interviews/a/${assigned.token}`);

    // 2. Unauthorized learner cannot start the assigned interview
    await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(otherSession.sessionToken, { type: "bearer" })
      .send({ assignedInterviewId: assigned.id, requestId: randomUUID() })
      .expect(403);

    // 3. Target learner starts the assigned interview via unified /api/v1/interviews/attempts
    const reqId = randomUUID();
    const started = await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ assignedInterviewId: assigned.id, requestId: reqId })
      .expect(200);

    const attemptId = started.body.data.id as string;
    expect(started.body.data.assignedInterviewId).toBe(assigned.id);
    expect(started.body.data.trackId).toBeNull();
    expect(started.body.data.durationSeconds).toBe(15 * 60);

    // Simulate one Q&A turn persisted by the relay and submit the attempt
    await prisma.aiInterviewSession.update({
      where: { id: attemptId },
      data: {
        turnCount: 1,
        transcript: [
          { role: "interviewer", content: "Tell me about a production incident you owned.", at: new Date().toISOString() },
          { role: "candidate", content: "I diagnosed a Postgres connection pool exhaustion during a release and rolled out PgBouncer.", at: new Date().toISOString() },
        ],
      },
    });

    await request(app)
      .post(`/api/v1/interviews/attempts/${attemptId}/submit`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);

    await processNextReport();

    const reportRes = await request(app)
      .get(`/api/v1/interviews/attempts/${attemptId}/report`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);
    expect(reportRes.body.data.status).toBe("READY");
    expect(reportRes.body.data.report.track).toBe("Staff Backend Ownership Check");
    expect(reportRes.body.data.report.overallScore).toBeGreaterThan(0);

    // Mentor sees the scored unified attempt in their assignment view
    const mentorView = await request(app)
      .get(`/api/v1/teach/interviews/${assigned.id}`)
      .auth(mentorSession.sessionToken, { type: "bearer" })
      .expect(200);
    expect(mentorView.body.data.interview.completedCount).toBe(1);
    expect(mentorView.body.data.interview.recentSessions[0].reportId).toBe(attemptId);
    expect(mentorView.body.data.interview.recentSessions[0].score).toBe(reportRes.body.data.report.overallScore);

    // 4. Learner starts a custom-topic interview via unified /api/v1/interviews/attempts
    const customStarted = await request(app)
      .post("/api/v1/interviews/attempts")
      .auth(fx.learnerToken, { type: "bearer" })
      .send({ customTopic: "Junior Python Developer", requestId: randomUUID() })
      .expect(200);

    const customId = customStarted.body.data.id as string;
    expect(customStarted.body.data.customTopic).toBe("Junior Python Developer");
    expect(customStarted.body.data.trackId).toBeNull();
    expect(customStarted.body.data.assignedInterviewId).toBeNull();

    await request(app)
      .post(`/api/v1/interviews/attempts/${customId}/cancel`)
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);

    // 5. Both assigned and custom attempts appear in unified /api/v1/interviews/history
    const historyRes = await request(app)
      .get("/api/v1/interviews/history?page=1")
      .auth(fx.learnerToken, { type: "bearer" })
      .expect(200);

    const items = historyRes.body.data.items as Array<{
      id: string;
      track: string;
      trackId: string | null;
      kind?: string;
      score: number | null;
    }>;
    const assignedEntry = items.find((item) => item.id === attemptId);
    const customEntry = items.find((item) => item.id === customId);
    expect(assignedEntry).toBeTruthy();
    expect(assignedEntry?.track).toBe("Staff Backend Ownership Check");
    expect(assignedEntry?.trackId).toBeNull();
    expect(assignedEntry?.kind).toBe("assigned");
    expect(assignedEntry?.score).toBe(reportRes.body.data.report.overallScore);

    expect(customEntry).toBeTruthy();
    expect(customEntry?.track).toBe("Junior Python Developer");
    expect(customEntry?.trackId).toBeNull();
    expect(customEntry?.kind).toBe("custom");
  } finally {
    vi.unstubAllGlobals();
    await prisma.user.delete({ where: { id: otherLearner.id } }).catch(() => {});
    await fx.cleanup();
  }
}, 25000);
