import { prisma } from "../../../db/prisma.js";
import { Prisma } from "../../../generated/prisma/index.js";
import type { HistoryPage } from "../../../shared/api/interview-history.js";

const size = 10;
const LEGACY_MERGE_MAX_PAGE = 50;

const standaloneWhere = (userId: string) => ({
  userId,
  blockId: null,
  OR: [
    { trackId: { not: null } },
    { assignedInterviewId: { not: null } },
    { customTopic: { not: null } },
  ],
});

const legacyVoiceWhere = (userId: string) => ({
  userId,
  mode: "INTERVIEW" as const,
  OR: [
    { status: "FINISHED" as const, summary: { not: Prisma.DbNull } },
    { status: "ACTIVE" as const, turnCount: { gt: 0 } },
  ],
});

export async function historyPage(userId: string, page: number): Promise<HistoryPage> {
  const selectSession = {
    id: true, createdAt: true, finishedAt: true, cancelledAt: true, endReason: true,
    configuredDurationSeconds: true, turnCount: true, status: true, customTopic: true,
    track: { select: { id: true, name: true } },
    assignedInterview: { select: { id: true, title: true } },
    report: { select: { status: true, overallScore: true } },
  } as const;

  const mergeLegacy = page <= LEGACY_MERGE_MAX_PAGE;
  const windowSize = page * size + 1;

  const [rows, legacyRows] = await Promise.all([
    prisma.aiInterviewSession.findMany({
      where: standaloneWhere(userId),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: mergeLegacy ? 0 : (page - 1) * size,
      take: mergeLegacy ? windowSize : size + 1,
      select: selectSession,
    }),
    mergeLegacy
      ? prisma.voiceSession.findMany({
          where: legacyVoiceWhere(userId),
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: windowSize,
          select: {
            id: true,
            title: true,
            status: true,
            summary: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const now = Date.now();
  const unifiedItems = rows.map((row) => {
    const submitted = row.status === "FINISHED" && row.endReason === "Submitted" &&
      !!row.finishedAt && !row.cancelledAt && row.turnCount > 0;
    const expired = row.status === "ACTIVE" && row.configuredDurationSeconds !== null &&
      row.createdAt.getTime() + row.configuredDurationSeconds * 1000 <= now;
    const report: HistoryPage["items"][number]["report"] = submitted
      ? row.report?.status ?? "NOT_REQUESTED"
      : null;
    const kind: "track" | "assigned" | "custom" = row.track ? "track" : row.assignedInterview ? "assigned" : "custom";
    const track = row.track?.name ?? row.assignedInterview?.title ?? row.customTopic ?? "Interview";
    return {
      sortTime: row.createdAt.getTime(),
      item: {
        id: row.id,
        date: row.createdAt.toISOString(),
        track,
        trackId: row.track?.id ?? null,
        kind,
        status: submitted ? "Submitted" : row.status === "ACTIVE" && !expired ? "In progress"
          : row.endReason === "Cancelled by learner" ? "Cancelled" : "Abandoned",
        reason: submitted ? null : expired ? "Time expired" : row.endReason,
        score: report === "READY" ? row.report!.overallScore : null,
        report,
      },
    };
  });

  const legacyItems = legacyRows.map((row) => {
    const hasSummary = row.summary !== null;
    return {
      sortTime: row.createdAt.getTime(),
      item: {
        id: row.id,
        date: row.createdAt.toISOString(),
        track: row.title,
        trackId: null,
        kind: "legacy" as const,
        status: row.status === "FINISHED" ? "Submitted" : "Left early",
        reason: row.status === "FINISHED" ? null : "Ended before report",
        score: null,
        report: hasSummary ? ("READY" as const) : ("NOT_REQUESTED" as const),
      },
    };
  });

  if (!mergeLegacy) {
    return {
      more: unifiedItems.length > size,
      items: unifiedItems.slice(0, size).map((entry) => entry.item),
    };
  }

  const combined = [...unifiedItems, ...legacyItems].sort((a, b) =>
    b.sortTime - a.sortTime || b.item.id.localeCompare(a.item.id)
  );
  const start = (page - 1) * size;
  return {
    more: combined.length > start + size,
    items: combined.slice(start, start + size).map((entry) => entry.item),
  };
}
