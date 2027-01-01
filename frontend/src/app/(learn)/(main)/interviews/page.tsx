import Link from "next/link";
import { History, SlidersHorizontal } from "lucide-react";
import { canAccessTeachSurface, requireVerifiedUser } from "@/server/auth/guards";
import { TrackPicker } from "./track-picker";

export const metadata = { title: "Interview tracks" };

export default async function InterviewsPage() {
  const user = await requireVerifiedUser();
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Choose your interview track</h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Practise out loud with Gemini in full-screen voice mode. Requires a microphone and your own Gemini key.
          </p>
        </div>
        <nav aria-label="Interview tools" className="flex flex-wrap items-center gap-2">
          <Link
            href="/interviews/history"
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-muted/40"
          >
            <History className="size-4 text-muted-foreground" aria-hidden />
            View interview history
          </Link>
          {canAccessTeachSurface(user) && (
            <Link
              href="/interviews/settings"
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-muted/40"
            >
              <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
              Interview settings
            </Link>
          )}
        </nav>
      </header>
      <TrackPicker />
    </main>
  );
}
