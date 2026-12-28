import { env } from "../../src/config/env.js";
import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { prisma } from "../../src/db/prisma.js";
import { createCourseFixture } from "../helpers/fixtures.js";

it("requires verified access and returns only learner-facing track fields", async () => {
  const app = createApp();
  const get = () => request(app).get("/api/v1/interviews/tracks");
  await get().expect(401);
  const fx = await createCourseFixture();
  const previous = env.AUTH_RESEND_KEY;
  env.AUTH_RESEND_KEY = "test-only";
  try {
    await seedInterviewTracks(prisma);
    await get().auth(fx.unverifiedToken, { type: "bearer" }).expect(403);
    const { body } = await get().auth(fx.learnerToken, { type: "bearer" }).expect(200);
    expect(body.data.tracks.map((t: { slug: string }) => t.slug)).toEqual(["full-stack", "ai-engineering", "founder", "frontend", "backend"]);
    expect(body.data.tracks[0].topics).toContain("Frontend");
    expect(JSON.stringify(body)).not.toMatch(/criteria|Guidance|weakBelow|weight/);
  } finally {
    env.AUTH_RESEND_KEY = previous;
    await fx.cleanup();
  }
}, 20000);
