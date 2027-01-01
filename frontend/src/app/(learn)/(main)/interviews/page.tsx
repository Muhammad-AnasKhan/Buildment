import Link from "next/link";
import { History, SlidersHorizontal } from "lucide-react";
import { AreaHero, AreaPage } from "@/components/areas/area-page";
import { canAccessTeachSurface, requireVerifiedUser } from "@/server/auth/guards";
import { TrackPicker } from "./track-picker";

export const metadata = { title: "Interviews" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InterviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const [user, query] = await Promise.all([requireVerifiedUser(), searchParams]);
  const initialTopic = typeof query.topic === "string" ? query.topic : undefined;

  return (
    <AreaPage>
      <AreaHero
        title="Interviews"
        mood="happy"
        intro="Pick a role track, open an interview assigned by your mentor, or type your own topic. Answer out loud in full-screen voice mode and get a scored report at the end."
      >
        <Link
          href="/interviews/history"
          className="inline-flex min-h-11 items-center gap-2 border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:border-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <History className="size-4 text-primary" aria-hidden />
          Interview history
        </Link>
        {canAccessTeachSurface(user) && (
          <Link
            href="/interviews/settings"
            className="inline-flex min-h-11 items-center gap-2 border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:border-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
            Timing settings
          </Link>
        )}
      </AreaHero>

      <div className="mt-9">
        <TrackPicker initialTopic={initialTopic} />
      </div>
    </AreaPage>
  );
}
