import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { processNextReport } from "../../src/services/ai/interview/reports.js";
import { createCourseFixture } from "../helpers/fixtures.js";

// Run on an isolated, freshly migrated database with no competing report worker.
// The relay suite tests audio delivery. Here we start from its persisted turns.
it("keeps a single private report and progress record for each track", async () => {
  const fx = await createCourseFixture();
  const api = request(createApp());
  const root = "/api/v1/interviews";
  const auth = (req: request.Test) => req.auth(fx.learnerToken, { type: "bearer" });
  const key = "test-only-interview-lifecycle-key";
  let topic = "";
  const provider = vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify({
    summary: "Good start", strengths: ["Clear example"], weaknesses: [{ point: "Missing detail", fix: "Measure it" }],
    nextSteps: ["Quantify your impact"], answers: [{ answer: 1, topic, accuracy: 40, reasoning: 40,
      application: 40, feedback: "Clear example", improvement: "Add a measurement" }],
  }) } }] }));
  try {
    await seedInterviewTracks(prisma);
    vi.stubGlobal("fetch", provider);
    const other = (await createSession(fx.mentor.id)).sessionToken;
    await auth(api.put(root + "/credential")).send({ apiKey: key }).expect(200);
    const tracks = await prisma.interviewTrack.findMany({
      where: { slug: { in: ["frontend", "backend", "ai-engineering", "founder", "full-stack"] } },
      include: { topics: { orderBy: { sortOrder: "asc" } } },
    });
    expect(tracks).toHaveLength(5);
    for (const track of tracks) {
      topic = track.topics[0].slug;
      const body = { trackId: track.id, requestId: randomUUID() };
      const start = () => auth(api.post(root + "/attempts")).send(body).expect(200);
      const attempt = (await start()).body.data;
      expect((await start()).body.data.id).toBe(attempt.id);
      expect(attempt).toMatchObject({ durationSeconds: 1500, inactivitySeconds: 60 });
      const path = root + "/attempts/" + attempt.id;
      await prisma.aiInterviewSession.update({ where: { id: attempt.id }, data: {
        transcript: [
          { role: "interviewer", content: "How did you measure the result?", at: "1" },
          { role: "candidate", content: "I compared two samples.", at: "2" },
        ], turnCount: 1,
      } });
      await auth(api.post(path + "/submit")).expect(200);
      await auth(api.post(path + "/submit")).expect(200);
      provider.mockClear();
      await processNextReport();
      await processNextReport();
      const report = await auth(api.get(path + "/report")).expect(200);
      expect(report.body.data).toMatchObject({ status: "READY", report: { overallScore: 40, track: track.name } });
      expect(JSON.stringify(report.body)).not.toContain(key);
      await api.get(path + "/report").auth(other, { type: "bearer" }).expect(404);
      const areas = await auth(api.get(path + "/practice")).expect(200);
      expect(areas.body.data[0].topic).toBe(track.topics[0].name);
      const progress = await auth(api.get(root + "/tracks/" + track.id + "/progress")).expect(200);
      expect(progress.body.data.progress.recent).toMatchObject([{ id: attempt.id, score: 40 }]);
      expect(provider).toHaveBeenCalledOnce();
    }
    const history = await auth(api.get(root + "/history")).expect(200);
    expect(history.body.data.items).toHaveLength(5);
  } finally {
    vi.unstubAllGlobals();
    await fx.cleanup();
  }
}, 60000);
