"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function InterviewError({ reset }: { reset: () => void }) {
  return <section className="mx-auto my-10 max-w-xl space-y-4 rounded-xl border bg-card p-6">
    <h1 role="alert" className="text-xl font-semibold">We couldn’t load this interview page</h1>
    <p>Check your connection and try again.</p>
    <div className="flex flex-wrap items-center gap-4">
      <Button onClick={reset}>Try again</Button>
      <Link className="underline" href="/interviews/history">Interview history</Link>
    </div>
  </section>;
}
