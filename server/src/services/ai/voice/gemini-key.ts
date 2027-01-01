import { env } from "../../../config/env.js";
import { prisma } from "../../../db/prisma.js";
import { parseEncryptionKey } from "../credential-crypto.js";
import { loadAiKeyForUse } from "../credentials.js";

/**
 * Finds a learner's saved Gemini BYOK key across GENERAL and INTERVIEW slots.
 * Prefers GENERAL when it is Gemini, then falls back to INTERVIEW so a Gemini
 * key saved in either Settings card enables Gemini Live, TTS, and STT.
 */
export async function findUserGeminiVoicePurpose(
  userId: string,
  encryptionKey?: Buffer | null
): Promise<"GENERAL" | "INTERVIEW" | null> {
  const key = encryptionKey !== undefined ? encryptionKey : parseEncryptionKey(env.AI_KEY_ENCRYPTION_KEY);
  if (!key) return null;
  const general = await prisma.aiCredential.findUnique({
    where: { userId_purpose: { userId, purpose: "GENERAL" } },
    select: { provider: true },
  });
  if (general?.provider === "GEMINI") return "GENERAL";
  const interview = await prisma.aiCredential.findUnique({
    where: { userId_purpose: { userId, purpose: "INTERVIEW" } },
    select: { provider: true },
  });
  if (interview?.provider === "GEMINI") return "INTERVIEW";
  return null;
}

export async function loadUserGeminiVoiceKey(
  userId: string,
  encryptionKey?: Buffer | null
): Promise<{ apiKey: string; model: string } | null> {
  const key = encryptionKey !== undefined ? encryptionKey : parseEncryptionKey(env.AI_KEY_ENCRYPTION_KEY);
  if (!key) return null;
  const purpose = await findUserGeminiVoicePurpose(userId, key);
  if (!purpose) return null;
  const loaded = await loadAiKeyForUse(userId, { encryptionKey: key, purpose });
  return { apiKey: loaded.apiKey, model: loaded.model };
}
