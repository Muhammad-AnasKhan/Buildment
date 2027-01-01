"use client";

import { useEffect } from "react";
import posthog from "posthog-js";
import { ANALYTICS_CONFIG } from "@/lib/analytics";

// No-op without a key, so local dev never needs a PostHog account — see .env.example.
function startAnalytics(): boolean {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return false;
  if (!posthog.__loaded) posthog.init(key, ANALYTICS_CONFIG);
  return true;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    startAnalytics();
  }, []);

  return children;
}

/** Ties page views to the signed-in account, by id and role. Renders nothing; safe to mount in several layouts. */
export function AnalyticsUser({ id, role }: { id: string; role: string }) {
  useEffect(() => {
    // Effects run from the inside out, so this can come before the provider's own.
    if (startAnalytics()) posthog.identify(id, { role });
  }, [id, role]);

  return null;
}

/** On sign-out, so the next person on this browser is not counted as the last one. */
export function forgetAnalyticsUser() {
  if (posthog.__loaded) posthog.reset();
}
