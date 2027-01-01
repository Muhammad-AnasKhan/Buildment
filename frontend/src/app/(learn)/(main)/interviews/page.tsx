import { canAccessTeachSurface, requireVerifiedUser } from "@/server/auth/guards";
import Link from "next/link";
import { TrackPicker } from "./track-picker";

export const metadata = { title: "Interview tracks" };

export default async function InterviewsPage() {
  const user = await requireVerifiedUser();
  return (
    <main className="mx-auto w-full max-w-5xl space-y-7 px-4 py-8 sm:px-8 sm:py-12">
      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">Mock interviews</p>
        <h1 className="text-3xl font-semibold tracking-tight">Choose your interview track</h1>
        <p className="text-muted-foreground">Practise out loud with Gemini. Edorax is free for this session. Your provider may charge for usage.</p>
        <Link href="/interviews/history" className="inline-block font-medium text-primary underline">View interview history</Link>
        {canAccessTeachSurface(user) && <Link href="/interviews/settings" className="ml-4 inline-block text-primary underline">Interview settings</Link>}
      </header>
      <TrackPicker />
    </main>
  );
}
