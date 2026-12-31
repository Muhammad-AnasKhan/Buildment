import { prisma } from "../../db/prisma.js";
import type { AssignedMockInterview, VoiceSession } from "../../generated/prisma/index.js";
import { voiceModeFromPrisma, voiceModeToPrisma } from "../../shared/voice/modes.js";
import type { AuthenticatedOrganization } from "../../types/auth.js";
import { BadRequestError, NotFoundError } from "../../utils/errors.js";
import type {
  CreateIntegrationInterviewBody,
  IntegrationInterviewLookupQuery,
} from "../../validations/integrations.js";
import {
  assignedInterviewLaunchUrl,
  generateAssignedInterviewToken,
  normalizeAssignedEmail,
} from "../ai/voice/assigned.js";
import { toVoiceSessionView } from "../ai/voice/service.js";

type InterviewWithSessions = AssignedMockInterview & {
  sessions: VoiceSession[];
};

function deriveStatus(sessions: VoiceSession[]): "not_started" | "in_progress" | "completed" {
  if (sessions.some((s) => s.status === "FINISHED")) return "completed";
  if (sessions.some((s) => s.status === "ACTIVE")) return "in_progress";
  return "not_started";
}

function serializeIntegrationInterview(row: InterviewWithSessions, includeTranscript = false) {
  const latest = row.sessions[0] ? toVoiceSessionView(row.sessions[0]) : null;
  const latestFinished = row.sessions.find((s) => s.status === "FINISHED");
  const finishedView = latestFinished ? toVoiceSessionView(latestFinished) : null;

  return {
    interview_id: row.id,
    token: row.token,
    launch_url: assignedInterviewLaunchUrl(row.token),
    learner_email: row.learnerEmail,
    title: row.title,
    interviewer_role: row.interviewerRole,
    interviewer_name: row.interviewerName,
    learner_brief: row.learnerBrief,
    mode: voiceModeFromPrisma(row.mode),
    max_turns: row.maxTurns,
    max_minutes: row.maxMinutes,
    is_active: row.isActive,
    due_at: row.dueAt?.toISOString() ?? null,
    course_id: row.courseId,
    chapter_id: row.chapterId,
    block_id: row.blockId,
    external_assignment_id: row.externalAssignmentId,
    external_mentor_id: row.externalMentorId,
    status: deriveStatus(row.sessions),
    attempt_count: row.sessions.length,
    latest_session: latest
      ? {
          session_id: latest.id,
          status: latest.status,
          turn_count: latest.turnCount,
          started_at: latest.startedAt,
          finished_at: latest.finishedAt,
          summary: latest.summary,
          ...(includeTranscript ? { transcript: latest.transcript } : {}),
        }
      : null,
    completed_summary: finishedView?.summary ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

/**
 * Create (or idempotently return an existing) partner-assigned persona interview.
 * When `external_assignment_id` is supplied, repeat calls for the same org return the existing record.
 */
export async function createIntegrationInterview(
  org: AuthenticatedOrganization,
  body: CreateIntegrationInterviewBody
) {
  const email = normalizeAssignedEmail(body.student_email);
  if (!email) throw new BadRequestError("Invalid student_email");

  if (body.external_assignment_id) {
    const existing = await prisma.assignedMockInterview.findUnique({
      where: {
        organizationId_externalAssignmentId: {
          organizationId: org.id,
          externalAssignmentId: body.external_assignment_id,
        },
      },
      include: { sessions: { orderBy: { createdAt: "desc" }, take: 5 } },
    });
    if (existing) {
      return { created: false as const, body: { ...serializeIntegrationInterview(existing), created: false } };
    }
  }

  const linkedUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  const dueAt = body.due_at ? new Date(body.due_at) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) {
    throw new BadRequestError("Invalid due_at timestamp");
  }

  const created = await prisma.assignedMockInterview.create({
    data: {
      token: generateAssignedInterviewToken(),
      organizationId: org.id,
      learnerId: linkedUser?.id ?? null,
      learnerEmail: email,
      externalAssignmentId: body.external_assignment_id ?? null,
      externalMentorId: body.mentor_id ?? null,
      courseId: body.course_id ?? null,
      chapterId: body.chapter_id ?? null,
      blockId: body.block_id ?? null,
      title: body.title,
      interviewerRole: body.interviewer_role,
      interviewerName: body.interviewer_name?.trim() || null,
      learnerBrief: body.learner_brief?.trim() || null,
      mentorInstructions: body.instructions,
      privateRubric: body.private_rubric?.trim() || null,
      opening: body.opening?.trim() || null,
      mode: voiceModeToPrisma(body.mode ?? "interview"),
      maxTurns: body.max_turns ?? 12,
      maxMinutes: body.max_minutes ?? 20,
      dueAt,
    },
    include: { sessions: { orderBy: { createdAt: "desc" }, take: 5 } },
  });

  return { created: true as const, body: { ...serializeIntegrationInterview(created), created: true } };
}

export async function listIntegrationInterviews(
  org: AuthenticatedOrganization,
  query: IntegrationInterviewLookupQuery
) {
  const email = query.learner_email ? normalizeAssignedEmail(query.learner_email) : null;
  const rows = await prisma.assignedMockInterview.findMany({
    where: {
      organizationId: org.id,
      ...(query.external_assignment_id ? { externalAssignmentId: query.external_assignment_id } : {}),
      ...(email ? { learnerEmail: email } : {}),
    },
    include: { sessions: { orderBy: { createdAt: "desc" }, take: 5 } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return rows.map((row) => serializeIntegrationInterview(row));
}

export async function getIntegrationInterview(org: AuthenticatedOrganization, interviewId: string) {
  const row = await prisma.assignedMockInterview.findFirst({
    where: { id: interviewId, organizationId: org.id },
    include: { sessions: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  if (!row) throw new NotFoundError("Assigned interview not found");
  return serializeIntegrationInterview(row, true);
}

export async function deactivateIntegrationInterview(org: AuthenticatedOrganization, interviewId: string) {
  const existing = await prisma.assignedMockInterview.findFirst({
    where: { id: interviewId, organizationId: org.id },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError("Assigned interview not found");

  const updated = await prisma.assignedMockInterview.update({
    where: { id: existing.id },
    data: { isActive: false },
    include: { sessions: { orderBy: { createdAt: "desc" }, take: 5 } },
  });
  return serializeIntegrationInterview(updated);
}
