import { INTERVIEW_SILENCE_TIMEOUT_SECONDS } from "@/shared/voice/modes";

export type InterviewSilenceState = {
  now: number;
  lastUserSpeechAt: number;
  active: boolean;
  connected: boolean;
  connecting: boolean;
  micActive: boolean;
  muted: boolean;
  userSpeaking: boolean;
  aiSpeaking: boolean;
  awaitingReply: boolean;
  opening: boolean;
};

/** True only when a live mock interview has heard nothing from the learner for a full minute. */
export function shouldCancelInterviewForSilence(state: InterviewSilenceState): boolean {
  if (
    !state.active ||
    !state.connected ||
    state.connecting ||
    !state.micActive ||
    state.muted ||
    state.userSpeaking ||
    state.aiSpeaking ||
    state.awaitingReply ||
    state.opening
  ) {
    return false;
  }
  return state.now - state.lastUserSpeechAt >= INTERVIEW_SILENCE_TIMEOUT_SECONDS * 1000;
}
