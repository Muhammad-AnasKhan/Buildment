import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ReportClient } from "./report-client";

export const metadata = { title: "Interview report", robots: { index: false, follow: false } };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-5xl space-y-7 px-4 py-8 sm:px-8 sm:py-12">
      <nav aria-label="Interview navigation" className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/interviews" className="inline-flex items-center gap-2 text-sm font-medium hover:underline">
        <ArrowLeft size={16} aria-hidden /> Interview tracks
      </Link>
        <Link className="text-sm font-medium underline" href="/interviews/history">Interview history</Link>
      </nav>
      <ReportClient key={id} id={id} />
    </main>
  );
}
