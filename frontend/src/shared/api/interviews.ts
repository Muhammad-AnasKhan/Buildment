// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
import { z } from "zod";

export const interviewCatalog = z.strictObject({
  tracks: z.array(z.strictObject({
    id: z.string().min(1),
    slug: z.string(),
    name: z.string(),
    description: z.string(),
    durationSeconds: z.int32().positive(),
    inactivityTimeoutSeconds: z.int32().positive(),
    topics: z.array(z.string()),
  })),
});
export type InterviewTrackView = z.infer<typeof interviewCatalog>["tracks"][number];
