import { describe, expect, it } from "vitest";
import { shouldCancelInterviewForSilence } from "@/components/voice/interview-silence";

const base = {
  now: 120_000,
  lastUserSpeechAt: 0,
  active: true,
  connected: true,
  connecting: false,
  micActive: true,
  muted: false,
  userSpeaking: false,
  aiSpeaking: false,
  awaitingReply: false,
  opening: false,
};

describe("interview silence auto-cancel", () => {
  it("cancels after a full minute with no learner speech", () => {
    expect(shouldCancelInterviewForSilence({ ...base, now: 59_999 })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, now: 60_000 })).toBe(true);
  });

  it("does not cancel while the learner or interviewer is speaking", () => {
    expect(shouldCancelInterviewForSilence({ ...base, userSpeaking: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, aiSpeaking: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, awaitingReply: true })).toBe(false);
  });

  it("does not cancel while connecting, muted, or not live", () => {
    expect(shouldCancelInterviewForSilence({ ...base, connecting: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, muted: true })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, connected: false })).toBe(false);
    expect(shouldCancelInterviewForSilence({ ...base, micActive: false })).toBe(false);
  });
});
