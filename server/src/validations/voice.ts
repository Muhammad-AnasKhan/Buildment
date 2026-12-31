import { z } from "zod";
import {
  StartVoiceSessionSchema,
  VoiceLiveTokenInputSchema,
  VoiceModeSchema,
  VoiceSyncTurnsInputSchema,
  VoiceTranscribeInputSchema,
  VoiceTtsInputSchema,
  VoiceTurnInputSchema,
} from "../shared/voice/schema.js";

export const voiceSessionParams = z.object({
  sessionId: z.string().trim().min(1).max(64),
});

export const assignedInterviewTokenParams = z.object({
  token: z.string().trim().min(4).max(120),
});

export const listAssignedInterviewsQuery = z.object({
  courseId: z.string().trim().min(1).max(64).optional(),
  chapterId: z.string().trim().min(1).max(64).optional(),
  blockId: z.string().trim().min(1).max(64).optional(),
});

export const listVoiceSessionsQuery = z.object({
  mode: VoiceModeSchema.optional(),
  chapterId: z.string().trim().min(1).max(64).optional(),
  blockId: z.string().trim().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

export const startVoiceSessionBody = StartVoiceSessionSchema;
export const voiceTurnBody = VoiceTurnInputSchema;
export const voiceTtsBody = VoiceTtsInputSchema;
export const voiceTranscribeBody = VoiceTranscribeInputSchema;
export const voiceLiveTokenBody = VoiceLiveTokenInputSchema;
export const voiceSyncTurnsBody = VoiceSyncTurnsInputSchema;

export type ListVoiceSessionsQuery = z.infer<typeof listVoiceSessionsQuery>;
export type ListAssignedInterviewsQuery = z.infer<typeof listAssignedInterviewsQuery>;
