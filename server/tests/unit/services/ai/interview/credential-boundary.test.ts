import { expect, it, vi } from "vitest";
import { saveAiCredential, loadInterviewKey, testAiCredential } from "../../../../../src/services/ai/credentials.js";
const findUnique = vi.hoisted(() => vi.fn());
vi.mock("../../../../../src/db/prisma.js", () => ({ prisma: { aiCredential: { findUnique } } }));

it("rejects a course provider before sending or saving an interview key", async () => {
  const fetchImpl = vi.fn();
  await expect(saveAiCredential("owner", { provider: "OPENROUTER", apiKey: "unit-only" },
    { purpose: "INTERVIEW", fetchImpl })).rejects.toMatchObject({ code: "AI_KEY_INVALID" });
  expect(fetchImpl).not.toHaveBeenCalled();
});
it("refuses a misconfigured interview row before contacting either provider", async () => {
  const fetchImpl = vi.fn();
  findUnique.mockResolvedValue({ provider: "OPENROUTER" });
  await expect(testAiCredential("owner", { purpose: "INTERVIEW", fetchImpl })).rejects.toMatchObject({ code: "AI_KEY_REQUIRED" });
  await expect(loadInterviewKey("owner")).rejects.toMatchObject({ code: "AI_KEY_REQUIRED" });
  expect(findUnique).toHaveBeenCalledWith({ where: { userId_purpose: { userId: "owner", purpose: "INTERVIEW" } } });
  expect(fetchImpl).not.toHaveBeenCalled();
});
