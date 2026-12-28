import { expect, it } from "vitest";
import { seedInterviewTracks } from "../../prisma/interview-tracks.js";
import { prisma } from "../../src/db/prisma.js";

it("installs five complete rubrics once, preserving track and topic IDs on a second run", async () => {
  const slugs = ["full-stack", "ai-engineering", "founder", "frontend", "backend"];
  const read = () => prisma.interviewTrack.findMany({
    where: { slug: { in: slugs } },
    orderBy: { sortOrder: "asc" },
    include: { topics: { orderBy: { sortOrder: "asc" } } },
  });
  await seedInterviewTracks(prisma);
  const first = await read();
  expect(first.map((track) => track.slug)).toEqual(slugs);
  expect(first.map((track) => track.topics.length)).toEqual([6, 6, 7, 6, 7]);
  for (const track of first) {
    expect(track.questionGuidance).toBeTruthy();
    expect(track.evaluationGuidance).toBeTruthy();
    expect(track.topics.reduce((sum, topic) => sum + topic.weight, 0)).toBe(100);
    for (const topic of track.topics) expect(topic.criteria[0]).toBeTruthy();
  }
  await seedInterviewTracks(prisma);
  expect(await read()).toEqual(first);
}, 20000);
