import Link from "next/link";
import { serverApiFetch } from "@/lib/api-server";
import type { HistoryPage } from "@/shared/api/interview-history";
import { cn } from "@/lib/utils";
import { attemptStatusBadge, scoreTone } from "../score-tone";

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
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-3xl font-semibold">Interview history</h1>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-ok" />80+ Strong</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-primary" />60-79 On track</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-destructive" />Needs practice</span>
      </div>
    </div>
    {!result && <p role="alert">History is unavailable. <a className="underline" href={"?page=" + page}>Try again</a></p>}
    {result?.items.length === 0 && <p>{page === 1 ? "Your interviews will appear here once you start practising." : "No more interviews."}</p>}
    <ul className="divide-y rounded-xl border bg-card px-4 sm:px-6">
      {result?.items.map(item => {
        const tone = item.score === null ? null : scoreTone(item.score);
        return <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{item.track}</h2>
              {item.kind === "assigned" && (
                <span className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Mentor assigned
                </span>
              )}
              {item.kind === "custom" && (
                <span className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Custom topic
                </span>
              )}
              {item.kind === "legacy" && (
                <span className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Earlier interview
                </span>
              )}
              <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium", attemptStatusBadge(item.status))}>
                {item.status}
              </span>
            </div>
            <time className="block text-sm text-muted-foreground" dateTime={item.date}>
              {new Date(item.date).toUTCString()}
            </time>
            {item.reason && <p className="text-sm text-muted-foreground">{item.reason}</p>}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            {item.score !== null && tone && (
              <div className="flex items-center gap-2.5">
                <div aria-hidden className="hidden h-2 w-20 overflow-hidden rounded-full bg-muted sm:block">
                  <div className={cn("h-full rounded-full", tone.fill)} style={{ width: item.score + "%" }} />
                </div>
                <strong className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-sm tabular-nums", tone.badge)}>
                  {item.score}/100
                </strong>
              </div>
            )}
            {item.trackId && (
              <Link aria-label={"Track progress for " + item.track} className="inline-flex min-h-11 items-center text-sm underline" href={"/interviews/history/" + encodeURIComponent(item.trackId)}>Track progress</Link>
            )}
            {item.report && (
              <Link
                aria-label={labels[item.report] + " for " + item.track + " on " + new Date(item.date).toUTCString()}
                className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
                href={
                  item.kind === "legacy"
                    ? "/interviews/past/" + encodeURIComponent(item.id)
                    : "/interviews/" + encodeURIComponent(item.id) + "/report"
                }
              >
                {item.kind === "legacy" && item.report === "NOT_REQUESTED" ? "Get my report" : labels[item.report]}
              </Link>
            )}
          </div>
        </li>;
      })}
    </ul>
    {result && <nav aria-label="History pages" className="flex flex-wrap items-center gap-5">
      {page > 1 && <Link className="underline" href={"?page=" + (page - 1)}>Newer</Link>}
      <span>Page {page}</span>
      {result?.more && <Link className="underline" href={"?page=" + (page + 1)}>Older</Link>}
    </nav>}
  </main>;
}
