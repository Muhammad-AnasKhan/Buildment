import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../../../src/config/env.js";
import { trackEvent } from "../../../src/services/analytics/posthog.js";

const config = env as { POSTHOG_KEY?: string; POSTHOG_HOST: string };

afterEach(() => {
  config.POSTHOG_KEY = undefined;
  vi.unstubAllGlobals();
});

describe("trackEvent", () => {
  it("sends nothing without a key", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    trackEvent("u1", "user_signed_up");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends the event under the learner's id", () => {
    config.POSTHOG_KEY = "phc_test";
    const fetch = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    trackEvent("u1", "course_enrolled", { courseId: "c1" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://us.i.posthog.com/i/v0/e/");
    expect(JSON.parse(init.body)).toMatchObject({ api_key: "phc_test", event: "course_enrolled", distinct_id: "u1", properties: { courseId: "c1" } });
  });

  it("does not throw when PostHog cannot be reached", async () => {
    config.POSTHOG_KEY = "phc_test";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(() => trackEvent("u1", "user_signed_up")).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});
