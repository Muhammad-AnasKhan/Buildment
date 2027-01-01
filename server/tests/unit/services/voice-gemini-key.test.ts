import { beforeEach, expect, it, vi } from "vitest";

const findUnique = vi.hoisted(() => vi.fn());
const loadAiKeyForUse = vi.hoisted(() => vi.fn());

vi.mock("../../../src/db/prisma.js", () => ({
  prisma: { aiCredential: { findUnique } },
}));
vi.mock("../../../src/services/ai/credentials.js", () => ({
  loadAiKeyForUse,
}));

import { findUserGeminiVoicePurpose, loadUserGeminiVoiceKey } from "../../../src/services/ai/voice/gemini-key.js";

const key = Buffer.alloc(32, 7);

beforeEach(() => {
  findUnique.mockReset();
  loadAiKeyForUse.mockReset();
});

it("falls back to an INTERVIEW Gemini key when GENERAL is absent or not Gemini", async () => {
  findUnique
    .mockResolvedValueOnce({ provider: "OPENROUTER" })
    .mockResolvedValueOnce({ provider: "GEMINI" })
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ provider: "GEMINI" });
  loadAiKeyForUse.mockResolvedValue({ provider: "GEMINI", apiKey: "gm-key", model: "gemini-2.5-flash" });

  expect(await findUserGeminiVoicePurpose("u1", key)).toBe("INTERVIEW");
  expect(await loadUserGeminiVoiceKey("u1", key)).toEqual({ apiKey: "gm-key", model: "gemini-2.5-flash" });
  expect(loadAiKeyForUse).toHaveBeenCalledWith("u1", { encryptionKey: key, purpose: "INTERVIEW" });
});

it("prefers GENERAL Gemini when both GENERAL and INTERVIEW Gemini keys exist", async () => {
  findUnique.mockResolvedValueOnce({ provider: "GEMINI" });
  expect(await findUserGeminiVoicePurpose("u1", key)).toBe("GENERAL");
  expect(findUnique).toHaveBeenCalledOnce();
});

it("returns null when encryption key is unavailable or user has no Gemini key", async () => {
  expect(await findUserGeminiVoicePurpose("u1", null)).toBeNull();
  findUnique.mockResolvedValue(null);
  expect(await findUserGeminiVoicePurpose("u1", key)).toBeNull();
});
