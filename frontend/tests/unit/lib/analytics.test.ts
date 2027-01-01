import { describe, expect, it } from "vitest";
import type { CaptureResult } from "posthog-js";
import { ANALYTICS_CONFIG, cleanAnalyticsEvent, safeAnalyticsUrl } from "@/lib/analytics";

describe("safeAnalyticsUrl", () => {
  it.each([
    ["https://www.edorax.com/reset-password?token=abc&email=a@b.com", "https://www.edorax.com/reset-password"],
    ["https://www.edorax.com/?utm_source=linkedin&redirectTo=%2Finvite%2Fabc", "https://www.edorax.com/?utm_source=linkedin"],
    ["https://www.edorax.com/invite/secret-token", "https://www.edorax.com/invite/hidden"],
    ["/org-invite/secret-token", "/org-invite/hidden"],
    ["/join/ABC123", "/join/hidden"],
    ["/mock-interviews/a/secret-token", "/mock-interviews/a/hidden"],
    ["https://www.edorax.com/login#access=abc", "https://www.edorax.com/login"],
    ["/courses/networking/ports", "/courses/networking/ports"],
    ["/verify-email", "/verify-email"],
    ["$direct", "$direct"],
  ])("%s becomes %s", (from, to) => expect(safeAnalyticsUrl(from)).toBe(to));
});

describe("cleanAnalyticsEvent", () => {
  it("cleans every copy of the address and drops the page title", () => {
    const event = {
      uuid: "1",
      event: "$pageview",
      properties: {
        $current_url: "https://www.edorax.com/invite/secret",
        $pathname: "/invite/secret",
        $referrer: "https://www.edorax.com/login?email=a@b.com",
        $session_entry_url: "https://www.edorax.com/invite/secret",
        title: "Sara Khan",
        $browser: "Chrome",
      },
      $set_once: { $initial_current_url: "https://www.edorax.com/invite/secret" },
    } as unknown as CaptureResult;
    const sent = JSON.stringify(cleanAnalyticsEvent(event));
    expect(sent).not.toMatch(/secret|a@b\.com|Sara/);
    expect(sent).toContain("Chrome");
  });

  it("passes on an event that was already dropped", () => expect(cleanAnalyticsEvent(null)).toBeNull());
});

it("records no clicks, screens or cookies, and makes no flag requests", () => {
  expect(ANALYTICS_CONFIG).toMatchObject({ autocapture: false, disable_session_recording: true, persistence: "localStorage", advanced_disable_flags: true });
});
