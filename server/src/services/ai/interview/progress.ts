import { z } from "zod";
import { prisma } from "../../../db/prisma.js";
import { reportContent } from "../../../shared/api/interview-report.js";
import type { TrackProgress } from "../../../shared/api/interview-progress.js";

const entry = z.object({
  id: z.string(), track: z.string(), date: z.date(), score: z.int().min(0).max(100),
  scoringVersion: z.int().positive(), rubricVersion: z.int().positive(), topics: reportContent.shape.topics,
});

// Newest first. A different set of assessed topics changes the denominator.
export function compareAttempts(input: unknown): TrackProgress | null {
  const rows = z.array(entry).parse(input);
  const [latest, previous] = rows;
  if (!latest) return null;
  const result: TrackProgress = {
    track: latest.track, comparison: "first", change: null, topics: [],
    recent: rows.map(({ id, date, score }) => ({ id, date: date.toISOString(), score })),
  };
  if (!previous) return result;
  if (latest.rubricVersion !== previous.rubricVersion || latest.scoringVersion !== previous.scoringVersion) {
    return { ...result, comparison: "version" };
  }
  const before = new Map(previous.topics.filter(t => t.score !== null).map(t => [t.slug, t.score]));
  const assessed = latest.topics.filter(t => t.score !== null);
  for (const { slug, name, score } of assessed) {
    const old = before.get(slug);
    if (old != null && score !== null) result.topics.push({ name, previous: old, latest: score, change: score - old });
  }
  if (!assessed.length || before.size !== assessed.length || result.topics.length !== assessed.length) {
    return { ...result, comparison: "coverage" };
  }
  return { ...result, comparison: "comparable", change: latest.score - previous.score };
}

export async function trackProgress(userId: string, trackId: string) {
  // Project topics only. Answer text and feedback stay out of this query.
  const rows = await prisma.$queryRaw`
    SELECT s.id, t.name AS track, s."createdAt" AS date, r."overallScore" AS score,
           r."scoringVersion", r."rubricVersion", r.result -> 'topics' AS topics
    FROM "AiInterviewSession" s
    JOIN "InterviewTrack" t ON t.id = s."trackId"
    JOIN "InterviewReport" r ON r."sessionId" = s.id
    WHERE s."userId" = ${userId} AND s."trackId" = ${trackId} AND s."blockId" IS NULL
      AND s.status = 'FINISHED' AND s."endReason" = 'Submitted' AND s."cancelledAt" IS NULL
      AND s."finishedAt" IS NOT NULL AND s."turnCount" > 0 AND r.status = 'READY'
    ORDER BY s."createdAt" DESC, s.id DESC LIMIT 12`;
  return compareAttempts(rows);
}
