import { canAccessTeachSurface, requireVerifiedUser } from "@/server/auth/guards";
import Link from "next/link";
import { TrackPicker } from "./track-picker";

export const metadata = { title: "Interview tracks" };

export default async function InterviewsPage() {
  const user = await requireVerifiedUser();
  return (
    <main className="mx-auto w-full max-w-5xl space-y-7 px-4 py-8 sm:px-8 sm:py-12">
      <header className="space-y-3">
        <p className="text-sm font-medium text-primary">Mock interviews</p>
        <h1 className="text-3xl font-semibold tracking-tight">Choose your interview track</h1>
        <p className="max-w-2xl leading-7 text-muted-foreground">Choose a topic to practise out loud. You’ll need a microphone and your own Gemini key. Gemini usage may incur charges.</p>
        <nav aria-label="Interview tools" className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/interviews/history" className="inline-block font-medium text-primary underline">View interview history</Link>
        {canAccessTeachSurface(user) && <Link href="/interviews/settings" className="inline-block text-primary underline">Interview settings</Link>}
        </nav>
      </header>
      <TrackPicker />
    </main>
  );
}
