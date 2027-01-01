// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import { z } from "zod";
import type { VoiceSessionView } from "../voice/api";
import type { VoiceMode } from "../voice/modes";

export const ASSIGNED_INTERVIEW_MODES = ["interview", "scenario", "exercise"] as const;
export type AssignedInterviewMode = (typeof ASSIGNED_INTERVIEW_MODES)[number];

export const ASSIGNED_INTERVIEW_ROLE_PRESETS = [
  "Engineering Manager",
  "Hiring Manager",
  "Staff Software Engineer",
  "Tech Lead",
  "Product Manager",
  "Founder / CTO",
] as const;

export const AssignedInterviewModeSchema = z.enum(ASSIGNED_INTERVIEW_MODES);

export const CreateAssignedInterviewSchema = z.object({
  title: z.string().trim().min(2).max(160),
  interviewerRole: z.string().trim().min(2).max(120),
  interviewerName: z.string().trim().max(120).optional().nullable(),
  learnerBrief: z.string().trim().max(2000).optional().nullable(),
  mentorInstructions: z.string().trim().min(10).max(6000),
  privateRubric: z.string().trim().max(4000).optional().nullable(),
  opening: z.string().trim().max(600).optional().nullable(),
  mode: AssignedInterviewModeSchema.default("interview"),
  maxTurns: z.number().int().min(2).max(20).default(12),
  maxMinutes: z.number().int().min(2).max(30).default(20),
  learnerEmail: z.string().trim().email().max(320).optional().nullable(),
  classId: z.string().trim().min(1).max(64).optional().nullable(),
  courseId: z.string().trim().min(1).max(64).optional().nullable(),
  chapterId: z.string().trim().min(1).max(64).optional().nullable(),
  blockId: z.string().trim().min(1).max(64).optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
});
export type CreateAssignedInterviewInput = z.infer<typeof CreateAssignedInterviewSchema>;

export const UpdateAssignedInterviewSchema = CreateAssignedInterviewSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateAssignedInterviewInput = z.infer<typeof UpdateAssignedInterviewSchema>;

/** Safe learner-facing view. Never includes mentorInstructions or privateRubric. */
export type LearnerAssignedInterviewView = {
  id: string;
  token: string;
  title: string;
  interviewerRole: string;
  interviewerName: string | null;
  learnerBrief: string | null;
  opening: string | null;
  mode: VoiceMode;
  maxTurns: number;
  maxMinutes: number;
  isActive: boolean;
  dueAt: string | null;
  assignedByName: string | null;
  organizationName: string | null;
  isPartnerAssigned?: boolean;
  courseId: string | null;
  chapterId: string | null;
  blockId: string | null;
  launchPath: string;
  latestSession: VoiceSessionView | null;
  latestReportId?: string | null;
  latestReportScore?: number | null;
  attemptCount: number;
  createdAt: string;
};

/** Mentor/admin view includes full instructions, rubric, launch URL, and learner attempt summaries. */
export type MentorAssignedInterviewSessionSummary = {
  id: string;
  learnerId: string;
  learnerName: string | null;
  learnerEmail: string;
  status: VoiceSessionView["status"];
  turnCount: number;
  score?: number | null;
  reportId?: string | null;
  summary: VoiceSessionView["summary"];
  startedAt: string;
  finishedAt: string | null;
};

export type MentorAssignedInterviewView = {
  id: string;
  token: string;
  launchPath: string;
  launchUrl: string;
  title: string;
  interviewerRole: string;
  interviewerName: string | null;
  learnerBrief: string | null;
  mentorInstructions: string;
  privateRubric: string | null;
  opening: string | null;
  mode: VoiceMode;
  maxTurns: number;
  maxMinutes: number;
  isActive: boolean;
  dueAt: string | null;
  learnerEmail: string | null;
  classId: string | null;
  courseId: string | null;
  chapterId: string | null;
  blockId: string | null;
  organizationId: string | null;
  externalAssignmentId: string | null;
  externalMentorId: string | null;
  attemptCount: number;
  completedCount: number;
  recentSessions: MentorAssignedInterviewSessionSummary[];
  createdAt: string;
  updatedAt: string;
};
