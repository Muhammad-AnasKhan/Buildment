import { randomBytes } from "node:crypto";
import { env } from "../../../config/env.js";
import { prisma } from "../../../db/prisma.js";
import type {
  AiInterviewSession,
  AssignedMockInterview,
  InterviewReport,
  VoiceSession,
} from "../../../generated/prisma/index.js";
import type {
  CreateAssignedInterviewInput,
  LearnerAssignedInterviewView,
  MentorAssignedInterviewSessionSummary,
  MentorAssignedInterviewView,
  UpdateAssignedInterviewInput,
} from "../../../shared/api/assigned-interviews.js";
import { voiceModeFromPrisma, voiceModeToPrisma } from "../../../shared/voice/modes.js";
import type { SessionUser } from "../../../types/auth.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../../utils/errors.js";
import { toVoiceSessionView } from "./service.js";

export function normalizeAssignedEmail(email: string | null | undefined): string | null {
  const trimmed = email?.trim().toLowerCase();
  return trimmed && trimmed.includes("@") ? trimmed : null;
}

export function generateAssignedInterviewToken(): string {
  return randomBytes(12).toString("base64url");
}

export function assignedInterviewLaunchPath(token: string): string {
  return `/interviews/a/${encodeURIComponent(token)}`;
}

export function assignedInterviewLaunchUrl(token: string): string {
  const base = env.APP_URL.replace(/\/+$/, "");
  return `${base}${assignedInterviewLaunchPath(token)}`;
}

type AttemptWithMeta = AiInterviewSession & {
  user?: { id: string; name: string | null; email: string } | null;
  report?: Pick<InterviewReport, "status" | "overallScore" | "result"> | null;
};

type InterviewWithMeta = AssignedMockInterview & {
  createdBy?: { name: string | null } | null;
  organization?: { name: string } | null;
  sessions?: Array<
    VoiceSession & {
      user?: { id: string; name: string | null; email: string } | null;
    }
  >;
  interviewAttempts?: AttemptWithMeta[];
  _count?: { sessions: number; interviewAttempts?: number };
};

export function toLearnerAssignedInterviewView(
  row: InterviewWithMeta,
  userId: string,
  now = new Date()
): LearnerAssignedInterviewView {
  const userSessions = (row.sessions ?? []).filter((session) => session.userId === userId);
  const userAttempts = (row.interviewAttempts ?? []).filter((attempt) => attempt.userId === userId);
  const latest = userSessions[0] ? toVoiceSessionView(userSessions[0], now) : null;
  const latestSubmittedAttempt = userAttempts.find(
    (attempt) =>
      attempt.status === "FINISHED" &&
      attempt.endReason === "Submitted" &&
      attempt.finishedAt &&
      !attempt.cancelledAt &&
      attempt.turnCount > 0
  );
  return {
    id: row.id,
    token: row.token,
    title: row.title,
    interviewerRole: row.interviewerRole,
    interviewerName: row.interviewerName,
    learnerBrief: row.learnerBrief,
    opening: row.opening,
    mode: voiceModeFromPrisma(row.mode),
    maxTurns: row.maxTurns,
    maxMinutes: row.maxMinutes,
    isActive: row.isActive,
    dueAt: row.dueAt?.toISOString() ?? null,
    assignedByName: row.createdBy?.name ?? null,
    organizationName: row.organization?.name ?? null,
    isPartnerAssigned: Boolean(row.organizationId || row.externalAssignmentId),
    courseId: row.courseId,
    chapterId: row.chapterId,
    blockId: row.blockId,
    launchPath: assignedInterviewLaunchPath(row.token),
    latestSession: latest,
    latestReportId: latestSubmittedAttempt?.id ?? null,
    latestReportScore: latestSubmittedAttempt?.report?.status === "READY" ? latestSubmittedAttempt.report.overallScore : null,
    attemptCount: userSessions.length + userAttempts.length,
    createdAt: row.createdAt.toISOString(),
  };
}

function summarizeReportResult(result: unknown): MentorAssignedInterviewSessionSummary["summary"] {
  if (!result || typeof result !== "object") return null;
  const r = result as Record<string, unknown>;
  const headline = typeof r.summary === "string" ? r.summary : "";
  const strengths = Array.isArray(r.strengths) ? r.strengths.filter((s): s is string => typeof s === "string") : [];
  const improvements = Array.isArray(r.weaknesses)
    ? r.weaknesses
        .map((w) => {
          if (!w || typeof w !== "object") return null;
          const entry = w as Record<string, unknown>;
          if (typeof entry.point !== "string" || typeof entry.fix !== "string") return null;
          return { point: entry.point, fix: entry.fix };
        })
        .filter((item): item is { point: string; fix: string } => item !== null)
    : [];
  const nextSteps = Array.isArray(r.nextSteps) ? r.nextSteps.filter((s): s is string => typeof s === "string") : [];
  if (!headline && !strengths.length && !improvements.length) return null;
  return { headline, strengths, improvements, nextSteps };
}

export function toMentorAssignedInterviewView(row: InterviewWithMeta, now = new Date()): MentorAssignedInterviewView {
  const sessions = row.sessions ?? [];
  const attempts = row.interviewAttempts ?? [];

  const legacyEntries: MentorAssignedInterviewSessionSummary[] = sessions.slice(0, 10).map((session) => {
    const view = toVoiceSessionView(session, now);
    return {
      id: session.id,
      learnerId: session.userId,
      learnerName: session.user?.name ?? null,
      learnerEmail: session.user?.email ?? "",
      status: view.status,
      turnCount: view.turnCount,
      score: null,
      reportId: null,
      summary: view.summary,
      startedAt: view.startedAt,
      finishedAt: view.finishedAt,
    };
  });

  const unifiedEntries: MentorAssignedInterviewSessionSummary[] = attempts.slice(0, 10).map((attempt) => ({
    id: attempt.id,
    learnerId: attempt.userId,
    learnerName: attempt.user?.name ?? null,
    learnerEmail: attempt.user?.email ?? "",
    status: attempt.status,
    turnCount: attempt.turnCount,
    score: attempt.report?.status === "READY" ? attempt.report.overallScore : null,
    reportId: attempt.status === "FINISHED" && attempt.endReason === "Submitted" ? attempt.id : null,
    summary: attempt.report?.status === "READY" ? summarizeReportResult(attempt.report.result) : null,
    startedAt: attempt.createdAt.toISOString(),
    finishedAt: attempt.finishedAt?.toISOString() ?? null,
  }));

  const recentSessions = [...unifiedEntries, ...legacyEntries]
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 10);

  const completedCount =
    sessions.filter((s) => s.status === "FINISHED").length +
    attempts.filter((a) => a.status === "FINISHED" && a.endReason === "Submitted").length;
  const totalCount =
    (row._count?.sessions ?? sessions.length) +
    (row._count?.interviewAttempts ?? attempts.length);

  return {
    id: row.id,
    token: row.token,
    launchPath: assignedInterviewLaunchPath(row.token),
    launchUrl: assignedInterviewLaunchUrl(row.token),
    title: row.title,
    interviewerRole: row.interviewerRole,
    interviewerName: row.interviewerName,
    learnerBrief: row.learnerBrief,
    mentorInstructions: row.mentorInstructions,
    privateRubric: row.privateRubric,
    opening: row.opening,
    mode: voiceModeFromPrisma(row.mode),
    maxTurns: row.maxTurns,
    maxMinutes: row.maxMinutes,
    isActive: row.isActive,
    dueAt: row.dueAt?.toISOString() ?? null,
    learnerEmail: row.learnerEmail,
    classId: row.classId,
    courseId: row.courseId,
    chapterId: row.chapterId,
    blockId: row.blockId,
    organizationId: row.organizationId,
    externalAssignmentId: row.externalAssignmentId,
    externalMentorId: row.externalMentorId,
    attemptCount: totalCount,
    completedCount,
    recentSessions,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Verifies that `user` is allowed to open or start `interview`.
 * Creator and platform admins can always preview. Targeted learners must match userId/email;
 * class- or course-scoped assignments require active membership/enrollment.
 */
export async function assertCanAccessAssignedInterview(
  user: Pick<SessionUser, "id" | "email" | "role">,
  interview: AssignedMockInterview
): Promise<void> {
  const isOwnerOrAdmin = user.role === "ADMIN" || (interview.createdById !== null && interview.createdById === user.id);
  if (isOwnerOrAdmin) return;

  if (!interview.isActive) {
    throw new NotFoundError("This assigned interview is no longer active.", "ASSIGNED_INTERVIEW_INACTIVE");
  }

  const userEmail = normalizeAssignedEmail(user.email);
  const hasLearnerTarget = Boolean(interview.learnerId || interview.learnerEmail);
  if (hasLearnerTarget) {
    const matchesId = Boolean(interview.learnerId && interview.learnerId === user.id);
    const matchesEmail = Boolean(interview.learnerEmail && userEmail && interview.learnerEmail.toLowerCase() === userEmail);
    if (!matchesId && !matchesEmail) {
      throw new ForbiddenError("This interview was assigned to a different learner.", "ASSIGNED_INTERVIEW_FORBIDDEN");
    }
    return;
  }

  if (interview.classId) {
    const [member, cls] = await Promise.all([
      prisma.teachingClassMember.findUnique({
        where: { classId_userId: { classId: interview.classId, userId: user.id } },
        select: { id: true },
      }),
      prisma.teachingClass.findUnique({ where: { id: interview.classId }, select: { teacherId: true } }),
    ]);
    if (!member && cls?.teacherId !== user.id) {
      throw new ForbiddenError("Join the class for this interview before starting.", "ASSIGNED_INTERVIEW_FORBIDDEN");
    }
    return;
  }

  if (interview.courseId) {
    const [enrollment, course] = await Promise.all([
      prisma.enrollment.findUnique({
        where: { courseId_userId: { courseId: interview.courseId, userId: user.id } },
        select: { id: true },
      }),
      prisma.course.findUnique({ where: { id: interview.courseId }, select: { mentorId: true } }),
    ]);
    if (!enrollment && course?.mentorId !== user.id) {
      throw new ForbiddenError("Enroll in this course to open its assigned interview.", "ASSIGNED_INTERVIEW_FORBIDDEN");
    }
  }
}

export async function loadAssignedInterviewForUser(
  user: Pick<SessionUser, "id" | "email" | "role">,
  idOrToken: { id?: string; token?: string }
): Promise<AssignedMockInterview> {
  const row = idOrToken.id
    ? await prisma.assignedMockInterview.findUnique({ where: { id: idOrToken.id } })
    : await prisma.assignedMockInterview.findUnique({ where: { token: idOrToken.token! } });
  if (!row) {
    throw new NotFoundError("Assigned interview not found.", "ASSIGNED_INTERVIEW_NOT_FOUND");
  }
  await assertCanAccessAssignedInterview(user, row);
  return row;
}

export async function getLearnerAssignedInterviewByToken(
  user: SessionUser,
  token: string
): Promise<LearnerAssignedInterviewView> {
  const row = await prisma.assignedMockInterview.findUnique({
    where: { token },
    include: {
      createdBy: { select: { name: true } },
      organization: { select: { name: true } },
      sessions: {
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      interviewAttempts: {
        where: { userId: user.id },
        include: { report: { select: { status: true, overallScore: true, result: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });
  if (!row) {
    throw new NotFoundError("Assigned interview not found.", "ASSIGNED_INTERVIEW_NOT_FOUND");
  }
  await assertCanAccessAssignedInterview(user, row);
  return toLearnerAssignedInterviewView(row, user.id);
}

export async function listLearnerAssignedInterviews(
  user: SessionUser,
  filter: { courseId?: string; chapterId?: string; blockId?: string } = {}
): Promise<LearnerAssignedInterviewView[]> {
  const userEmail = normalizeAssignedEmail(user.email);
  const memberships = await prisma.teachingClassMember.findMany({
    where: { userId: user.id },
    select: { classId: true },
  });
  const classIds = memberships.map((m) => m.classId);

  const scopeFilter = {
    ...(filter.courseId ? { courseId: filter.courseId } : {}),
    ...(filter.chapterId ? { chapterId: filter.chapterId } : {}),
    ...(filter.blockId ? { blockId: filter.blockId } : {}),
  };

  const targetingOr = [
    { learnerId: user.id },
    ...(userEmail ? [{ learnerEmail: userEmail }] : []),
    ...(classIds.length > 0 ? [{ classId: { in: classIds }, learnerId: null, learnerEmail: null }] : []),
    ...(filter.courseId || filter.chapterId || filter.blockId
      ? [{ learnerId: null, learnerEmail: null, classId: null }]
      : []),
  ];

  const rows = await prisma.assignedMockInterview.findMany({
    where: {
      isActive: true,
      ...scopeFilter,
      OR: targetingOr,
    },
    include: {
      createdBy: { select: { name: true } },
      organization: { select: { name: true } },
      sessions: {
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
      interviewAttempts: {
        where: { userId: user.id },
        include: { report: { select: { status: true, overallScore: true, result: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
    take: 30,
  });

  const visible: LearnerAssignedInterviewView[] = [];
  for (const row of rows) {
    try {
      await assertCanAccessAssignedInterview(user, row);
      visible.push(toLearnerAssignedInterviewView(row, user.id));
    } catch {
      // Skip items the learner is not enrolled in or allowed to open.
    }
  }
  return visible;
}

async function assertMentorCanTargetResources(
  user: SessionUser,
  refs: { classId?: string | null; courseId?: string | null }
): Promise<void> {
  if (user.role === "ADMIN") return;
  if (refs.classId) {
    const cls = await prisma.teachingClass.findUnique({
      where: { id: refs.classId },
      select: { teacherId: true },
    });
    if (!cls) throw new NotFoundError("Class not found.");
    if (cls.teacherId !== user.id) {
      throw new ForbiddenError("You can only assign interviews to your own classes.");
    }
  }
  if (refs.courseId) {
    const course = await prisma.course.findUnique({
      where: { id: refs.courseId },
      select: {
        mentorId: true,
        instructors: { where: { userId: user.id }, select: { id: true } },
      },
    });
    if (!course) throw new NotFoundError("Course not found.");
    if (course.mentorId !== user.id && course.instructors.length === 0) {
      throw new ForbiddenError("You can only attach interviews to courses you teach.");
    }
  }
}

export async function createMentorAssignedInterview(
  user: SessionUser,
  input: CreateAssignedInterviewInput
): Promise<MentorAssignedInterviewView> {
  await assertMentorCanTargetResources(user, { classId: input.classId, courseId: input.courseId });

  const normalizedEmail = normalizeAssignedEmail(input.learnerEmail);
  const linkedUser = normalizedEmail
    ? await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } })
    : null;

  const dueAt = input.dueAt ? new Date(input.dueAt) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) {
    throw new BadRequestError("Invalid dueAt timestamp.");
  }

  const created = await prisma.assignedMockInterview.create({
    data: {
      token: generateAssignedInterviewToken(),
      createdById: user.id,
      classId: input.classId ?? null,
      courseId: input.courseId ?? null,
      chapterId: input.chapterId ?? null,
      blockId: input.blockId ?? null,
      learnerId: linkedUser?.id ?? null,
      learnerEmail: normalizedEmail,
      title: input.title,
      interviewerRole: input.interviewerRole,
      interviewerName: input.interviewerName?.trim() || null,
      learnerBrief: input.learnerBrief?.trim() || null,
      mentorInstructions: input.mentorInstructions,
      privateRubric: input.privateRubric?.trim() || null,
      opening: input.opening?.trim() || null,
      mode: voiceModeToPrisma(input.mode),
      maxTurns: input.maxTurns,
      maxMinutes: input.maxMinutes,
      dueAt,
    },
    include: {
      sessions: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      interviewAttempts: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          report: { select: { status: true, overallScore: true, result: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: { select: { sessions: true, interviewAttempts: true } },
    },
  });

  return toMentorAssignedInterviewView(created);
}

export async function listMentorAssignedInterviews(user: SessionUser): Promise<MentorAssignedInterviewView[]> {
  const rows = await prisma.assignedMockInterview.findMany({
    where: user.role === "ADMIN" ? {} : { createdById: user.id },
    include: {
      sessions: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      interviewAttempts: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          report: { select: { status: true, overallScore: true, result: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: { select: { sessions: true, interviewAttempts: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return rows.map((row) => toMentorAssignedInterviewView(row));
}

export async function getMentorAssignedInterview(
  user: SessionUser,
  id: string
): Promise<MentorAssignedInterviewView> {
  const row = await prisma.assignedMockInterview.findUnique({
    where: { id },
    include: {
      sessions: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
      interviewAttempts: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          report: { select: { status: true, overallScore: true, result: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
      _count: { select: { sessions: true, interviewAttempts: true } },
    },
  });
  if (!row) throw new NotFoundError("Assigned interview not found.");
  if (user.role !== "ADMIN" && row.createdById !== user.id) {
    throw new ForbiddenError("You do not have access to this assigned interview.");
  }
  return toMentorAssignedInterviewView(row);
}

export async function updateMentorAssignedInterview(
  user: SessionUser,
  id: string,
  input: UpdateAssignedInterviewInput
): Promise<MentorAssignedInterviewView> {
  const existing = await prisma.assignedMockInterview.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Assigned interview not found.");
  if (user.role !== "ADMIN" && existing.createdById !== user.id) {
    throw new ForbiddenError("You do not have access to this assigned interview.");
  }

  await assertMentorCanTargetResources(user, {
    classId: input.classId !== undefined ? input.classId : existing.classId,
    courseId: input.courseId !== undefined ? input.courseId : existing.courseId,
  });

  let learnerEmailUpdate: string | null | undefined;
  let learnerIdUpdate: string | null | undefined;
  if (input.learnerEmail !== undefined) {
    learnerEmailUpdate = normalizeAssignedEmail(input.learnerEmail);
    const linked = learnerEmailUpdate
      ? await prisma.user.findUnique({ where: { email: learnerEmailUpdate }, select: { id: true } })
      : null;
    learnerIdUpdate = linked?.id ?? null;
  }

  const updated = await prisma.assignedMockInterview.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.interviewerRole !== undefined ? { interviewerRole: input.interviewerRole } : {}),
      ...(input.interviewerName !== undefined ? { interviewerName: input.interviewerName?.trim() || null } : {}),
      ...(input.learnerBrief !== undefined ? { learnerBrief: input.learnerBrief?.trim() || null } : {}),
      ...(input.mentorInstructions !== undefined ? { mentorInstructions: input.mentorInstructions } : {}),
      ...(input.privateRubric !== undefined ? { privateRubric: input.privateRubric?.trim() || null } : {}),
      ...(input.opening !== undefined ? { opening: input.opening?.trim() || null } : {}),
      ...(input.mode !== undefined ? { mode: voiceModeToPrisma(input.mode) } : {}),
      ...(input.maxTurns !== undefined ? { maxTurns: input.maxTurns } : {}),
      ...(input.maxMinutes !== undefined ? { maxMinutes: input.maxMinutes } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.classId !== undefined ? { classId: input.classId } : {}),
      ...(input.courseId !== undefined ? { courseId: input.courseId } : {}),
      ...(input.chapterId !== undefined ? { chapterId: input.chapterId } : {}),
      ...(input.blockId !== undefined ? { blockId: input.blockId } : {}),
      ...(learnerEmailUpdate !== undefined ? { learnerEmail: learnerEmailUpdate, learnerId: learnerIdUpdate } : {}),
      ...(input.dueAt !== undefined ? { dueAt: input.dueAt ? new Date(input.dueAt) : null } : {}),
    },
    include: {
      sessions: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      interviewAttempts: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          report: { select: { status: true, overallScore: true, result: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: { select: { sessions: true, interviewAttempts: true } },
    },
  });

  return toMentorAssignedInterviewView(updated);
}
