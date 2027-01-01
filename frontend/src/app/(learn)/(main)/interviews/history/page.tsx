import Link from "next/link";
import { serverApiFetch } from "@/lib/api-server";
import type { HistoryPage } from "@/shared/api/interview-history";

export const metadata = { title: "Interview history" };

const labels = {
  NOT_REQUESTED: "Request evaluation", FAILED: "Review evaluation issue",
  READY: "Open report", PENDING: "Queued", EVALUATING: "Evaluating",
};

export default async function History({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const value = Number((await searchParams).page);
  const page = Number.isInteger(value) && value > 0 && value <= 1000000 ? value : 1;
  const result = await serverApiFetch<HistoryPage>("/api/v1/interviews/history?page=" + page)
    .catch(() => null);

  return <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-10">
    <Link className="text-primary underline" href="/interviews">Back to interviews</Link>
    <h1 className="text-3xl font-semibold">Interview history</h1>
    {!result && <p role="alert">History is unavailable. <a className="underline" href={"?page=" + page}>Try again</a></p>}
    {result?.items.length === 0 && <p>{page === 1 ? "Your interviews will appear here once you start practising." : "No more interviews."}</p>}
    <ul className="divide-y rounded-xl bg-card px-4 sm:px-6">
      {result?.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div>
          <h2 className="font-semibold">{item.track}</h2>
          <time className="text-sm text-muted-foreground" dateTime={item.date}>
            {new Date(item.date).toUTCString()}
          </time>
          <p>{item.status}{item.reason && " · " + item.reason}</p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <Link aria-label={"Track progress for " + item.track} className="inline-flex min-h-11 items-center underline" href={"/interviews/history/" + encodeURIComponent(item.trackId)}>Track progress</Link>
          {item.score !== null && <strong>{item.score}/100</strong>}
          {item.report && <Link aria-label={labels[item.report] + " for " + item.track + " on " + new Date(item.date).toUTCString()} className="inline-flex min-h-11 items-center font-medium text-primary underline" href={"/interviews/" + encodeURIComponent(item.id) + "/report"}>
            {labels[item.report]}
          </Link>}
        </div>
      </li>)}
    </ul>
    {result && <nav aria-label="History pages" className="flex flex-wrap items-center gap-5">
      {page > 1 && <Link className="underline" href={"?page=" + (page - 1)}>Newer</Link>}
      <span>Page {page}</span>
      {result?.more && <Link className="underline" href={"?page=" + (page + 1)}>Older</Link>}
    </nav>}
  </main>;
}
