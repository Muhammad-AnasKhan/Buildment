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

  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <Link className="text-primary underline" href="/interviews">Back to interviews</Link>
    <h1 className="text-3xl font-semibold">Interview history</h1>
    {!result && <p role="alert">History is unavailable. Refresh the page to try again.</p>}
    {result?.items.length === 0 && <p>{page === 1 ? "Your interviews will appear here once you start practising." : "No more interviews."}</p>}
    <ul className="divide-y">
      {result?.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div>
          <h2 className="font-semibold">{item.track}</h2>
          <time className="text-sm text-muted-foreground" dateTime={item.date}>
            {new Date(item.date).toUTCString()}
          </time>
          <p>{item.status}{item.reason && " · " + item.reason}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link className="underline" href={"/interviews/history/" + encodeURIComponent(item.trackId)}>Track progress</Link>
          {item.score !== null && <strong>{item.score}/100</strong>}
          {item.report && <Link className="text-primary underline" href={"/interviews/" + encodeURIComponent(item.id) + "/report"}>
            {labels[item.report]}
          </Link>}
        </div>
      </li>)}
    </ul>
    <nav aria-label="History pages" className="flex gap-5">
      {page > 1 && <Link className="underline" href={"?page=" + (page - 1)}>Newer</Link>}
      <span>Page {page}</span>
      {result?.more && <Link className="underline" href={"?page=" + (page + 1)}>Older</Link>}
    </nav>
  </main>;
}
