import type { CaptureResult, PostHogConfig } from "posthog-js";

// What the browser sends to PostHog: page views, and which account they belong to (id and role only).
// Sign-ups, enrollments, payments and completions are sent by the API (server/src/services/analytics).

/** Query parameters worth keeping: where a visitor came from. Everything else can hold an email or a token. */
const KEPT_PARAMS = /^(utm_\w+|ref|gclid|fbclid)$/;

/** Pages whose address ends in a secret or a personal link, so the last part is left out. */
const SECRET_PATHS = /^(\/(?:invite|org-invite|join|verify|instructor-invites|course-transfers|interviews\/a|mock-interviews\/a))\/[^/]+/;

/** An address without tokens, emails or search words. Anything that is not an address comes back unchanged. */
export function safeAnalyticsUrl(value: string): string {
  const absolute = /^https?:\/\//.test(value);
  if (!absolute && !value.startsWith("/")) return value;
  let url: URL;
  try {
    url = new URL(value, "http://relative.invalid");
  } catch {
    return "";
  }
  for (const key of [...url.searchParams.keys()]) if (!KEPT_PARAMS.test(key)) url.searchParams.delete(key);
  const path = `${url.pathname.replace(SECRET_PATHS, "$1/hidden")}${url.search}`;
  return absolute ? `${url.origin}${path}` : path;
}

/** PostHog copies the address into several properties (current, initial, previous, session entry), so all are cleaned. */
function cleanProperties(properties: Record<string, unknown>) {
  for (const [key, value] of Object.entries(properties)) {
    if (typeof value === "string" && /url|pathname|referrer$/i.test(key)) properties[key] = safeAnalyticsUrl(value);
  }
  // Page titles can hold a person's name.
  delete properties.title;
}

export function cleanAnalyticsEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  for (const properties of [event.properties, event.$set, event.$set_once, event.properties.$set, event.properties.$set_once]) {
    if (properties && typeof properties === "object") cleanProperties(properties as Record<string, unknown>);
  }
  return event;
}

export const ANALYTICS_CONFIG = {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
  // Next.js changes pages without loading them, and those count as page views too.
  capture_pageview: "history_change",
  capture_pageleave: true,
  person_profiles: "identified_only",
  // No analytics cookie: the privacy page says the only cookie is the one that keeps you signed in.
  persistence: "localStorage",
  respect_dnt: true,
  before_send: cleanAnalyticsEvent,
  // Feature flag requests send the full address and skip before_send. Edorax uses no PostHog flags.
  advanced_disable_flags: true,
  // Lessons, exams and mentor pages show people's answers and names. These stay off even when they are
  // turned on in the PostHog project.
  autocapture: false,
  capture_heatmaps: false,
  capture_dead_clicks: false,
  capture_exceptions: false,
  disable_session_recording: true,
  disable_surveys: true,
} satisfies Partial<PostHogConfig>;
