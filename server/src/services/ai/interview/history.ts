import { prisma } from "../../../db/prisma.js";
import type { HistoryPage } from "../../../shared/api/interview-history.js";

const size = 10;

export async function historyPage(userId: string, page: number): Promise<HistoryPage> {
  const rows = await prisma.aiInterviewSession.findMany({
    where: {
      userId,
      blockId: null,
      OR: [
        { trackId: { not: null } },
        { assignedInterviewId: { not: null } },
        { customTopic: { not: null } },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * size, take: size + 1,
    select: {
      id: true, createdAt: true, finishedAt: true, cancelledAt: true, endReason: true,
      configuredDurationSeconds: true, turnCount: true, status: true, customTopic: true,
      track: { select: { id: true, name: true } },
      assignedInterview: { select: { id: true, title: true } },
      report: { select: { status: true, overallScore: true } },
    },
  });

  return {
    more: rows.length > size,
    items: rows.slice(0, size).map(row => {
      const submitted = row.status === "FINISHED" && row.endReason === "Submitted" &&
        !!row.finishedAt && !row.cancelledAt && row.turnCount > 0;
      const expired = row.status === "ACTIVE" && row.configuredDurationSeconds !== null &&
        row.createdAt.getTime() + row.configuredDurationSeconds * 1000 <= Date.now();
      const report = submitted ? row.report?.status ?? "NOT_REQUESTED" : null;
      const kind = row.track ? "track" : row.assignedInterview ? "assigned" : "custom";
      const track = row.track?.name ?? row.assignedInterview?.title ?? row.customTopic ?? "Interview";
      return {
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
      };
    }),
  };
}
