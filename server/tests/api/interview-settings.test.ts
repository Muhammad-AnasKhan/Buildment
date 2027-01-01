import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { createCourseFixture } from "../helpers/fixtures.js";

it("protects settings, applies a mentor override to new attempts and preserves old timing", async () => {
  const api = request(createApp());
  const path = "/api/v1/interviews/settings";
  await api.get(path).expect(401);
  const fx = await createCourseFixture();
  const trackId = randomUUID();
  try {
    const mentor = (await createSession(fx.mentor.id)).sessionToken;
    await prisma.interviewTrack.create({ data: {
      id: trackId, slug: trackId, name: "Timing test", description: "Timing fixture", sortOrder: 500,
      questionGuidance: "Test", evaluationGuidance: "Test",
    } });
    const patch = (token: string, durationSeconds: number | null) => api.patch(path)
      .auth(token, { type: "bearer" }).send({ scope: "track", trackId, durationSeconds });
    await api.get(path).auth(fx.learnerToken, { type: "bearer" }).expect(403);
    await patch(fx.learnerToken, 600).expect(403);
    await patch(mentor, -1).expect(400);
    const result = await patch(mentor, 600).expect(200);
    const attempt = () => prisma.aiInterviewSession.create({
      data: { trackId, userId: fx.learner.id, status: "ABANDONED", endReason: "Time expired" },
    });
    const first = await attempt();
    await patch(mentor, null).expect(200);
    expect((await attempt()).configuredDurationSeconds).toBe(result.body.data.defaultDurationSeconds);
    expect((await prisma.aiInterviewSession.findUniqueOrThrow({ where: { id: first.id } })).configuredDurationSeconds).toBe(600);
  } finally {
    await prisma.aiInterviewSession.deleteMany({ where: { trackId } });
    await prisma.interviewTrack.deleteMany({ where: { id: trackId } });
    await fx.cleanup();
  }
}, 20000);
