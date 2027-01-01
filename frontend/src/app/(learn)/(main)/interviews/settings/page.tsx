import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import { serverApiFetch } from "@/lib/api-server";
import type { TimingSettings } from "@/shared/api/interview-settings";
import { TimingEditor } from "./timing-editor";

export const metadata = { title: "Interview settings" };

export default async function Settings() {
  await requireRole("MENTOR", "ADMIN");
  const settings = await serverApiFetch<TimingSettings>("/api/v1/interviews/settings").catch(() => null);
  return <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
    <Link className="underline" href="/interviews">Back to interviews</Link>
    <h1 className="text-3xl font-semibold">Interview settings</h1>
    <p>Changes apply to new interviews for all learners. Interviews already started keep their original timing.</p>
    {settings ? <TimingEditor initial={settings} /> : <p role="alert">Settings unavailable. <a className="underline" href="/interviews/settings">Try again</a></p>}
  </main>;
}
