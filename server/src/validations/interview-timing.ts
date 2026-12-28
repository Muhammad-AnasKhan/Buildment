import { z } from "zod";

const seconds = z.int32().positive();

export const interviewTiming = z.strictObject({
  durationSeconds: seconds,
  inactivityTimeoutSeconds: seconds,
});

export const interviewTimingUpdate = z.discriminatedUnion("scope", [
  z.strictObject({
    scope: z.literal("global"),
    defaultDurationSeconds: seconds.optional(),
    inactivityTimeoutSeconds: seconds.optional(),
  }).refine((value) => value.defaultDurationSeconds !== undefined || value.inactivityTimeoutSeconds !== undefined),
  z.strictObject({
    scope: z.literal("track"),
    trackId: z.string().trim().min(1),
    durationSeconds: seconds.nullable(),
  }),
]);
