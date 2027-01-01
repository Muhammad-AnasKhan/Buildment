import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export type AnalyticsEvent =
  | "user_signed_up"
  | "course_enrolled"
  | "course_purchased"
  | "chapter_completed"
  | "course_completed";

/**
 * Sends one product event to PostHog. Off without POSTHOG_KEY. Never throws and never makes the caller wait:
 * losing an event is fine, failing a sign-up or a payment because of one is not.
 * Send ids and plain facts only, never names, emails or answers.
 */
export function trackEvent(userId: string, event: AnalyticsEvent, properties: Record<string, string | number | boolean | null> = {}): void {
  if (!env.POSTHOG_KEY) return;
  void fetch(`${env.POSTHOG_HOST}/i/v0/e/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(5_000),
    body: JSON.stringify({
      api_key: env.POSTHOG_KEY,
      event,
      distinct_id: userId,
      timestamp: new Date().toISOString(),
      // Without this, PostHog would place every learner where the server is.
      properties: { ...properties, $geoip_disable: true },
    }),
  })
    .then((response) => {
      if (!response.ok) logger.warn({ event, status: response.status }, "[analytics] PostHog refused an event");
    })
    .catch((error) => logger.warn({ err: error, event }, "[analytics] could not reach PostHog"));
}
