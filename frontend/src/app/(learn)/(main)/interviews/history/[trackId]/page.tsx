import Link from "next/link";
import { serverApiFetch } from "@/lib/api-server";
import type { TrackProgress } from "@/shared/api/interview-progress";
import { cn } from "@/lib/utils";
import { deltaTone, scoreTone } from "../../score-tone";

export const metadata = { title: "Track progress" };

const notes = {
  first: "Complete another scored interview on this track to see how your results change.",
  version: "The scoring method or rubric changed between the last two attempts. Scores are shown separately.",
  coverage: "The assessed topics changed. Only topics assessed both times can be compared.",
  comparable: "Comparing the two most recent scored attempts on this track.",
};
const points = (value: number) => value === 0 ? "No change" :
  (value > 0 ? "+" : "") + value + (Math.abs(value) === 1 ? " point" : " points");

export default async function Progress({ params }: { params: Promise<{ trackId: string }> }) {
  const { trackId } = await params;
  const url = "/api/v1/interviews/tracks/" + encodeURIComponent(trackId) + "/progress";
  const response = await serverApiFetch<{ progress: TrackProgress | null }>(url).catch(() => null);
  const data = response?.progress;
  const latestTone = data ? scoreTone(data.recent[0].score) : null;
  return <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
    <Link className="text-primary underline" href="/interviews/history">Interview history</Link>
    <h1 className="text-3xl font-semibold">{data ? data.track + " progress" : "Track progress"}</h1>
    {!response ? <p role="alert">Could not load progress. <a href={"/interviews/history/" + encodeURIComponent(trackId)} className="underline">Try again</a></p> :
      !data || !latestTone ? <p>No scored interviews yet for this track.</p> : <>
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Latest score · <span className={cn("tabular-nums", latestTone.text)}>{data.recent[0].score}/100</span></h2>
            <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold", latestTone.badge)}>
              {latestTone.label}
            </span>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", latestTone.fill)} style={{ width: data.recent[0].score + "%" }} />
          </div>
          <p className="text-sm text-muted-foreground">{notes[data.comparison]}</p>
          {data.change !== null && <strong className={cn("block text-lg tabular-nums", deltaTone(data.change))}>{points(data.change)}</strong>}
          {data.topics.length > 0 && <div tabIndex={0} role="region" aria-label="Topic changes, scroll for all columns" className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-primary">
          <table className="w-full min-w-[24rem] text-left text-sm tabular-nums [&_th]:pr-3">
            <caption className="py-3 text-left font-semibold">Topic changes</caption>
            <thead><tr className="text-muted-foreground"><th scope="col">Topic</th><th scope="col">Previous</th><th scope="col">Latest</th><th scope="col">Change</th></tr></thead>
            <tbody>{data.topics.map(t => {
              const rowTone = scoreTone(t.latest);
              return <tr className="border-t" key={t.name}>
                <th scope="row" className="py-3 font-medium">{t.name}</th>
                <td>{t.previous}</td>
                <td className={cn("font-semibold", rowTone.text)}>{t.latest}</td>
                <td className={cn("font-semibold", deltaTone(t.change))}>{points(t.change)}</td>
              </tr>;
            })}</tbody>
          </table></div>}
        </section>
        <h2 className="text-xl font-semibold">Recent scored attempts</h2>
        <ol className="divide-y rounded-xl border bg-card px-4">{data.recent.map(item => {
          const itemTone = scoreTone(item.score);
          return <li key={item.id} className="py-3.5">
            <Link className="flex flex-wrap items-center justify-between gap-2 underline" href={"/interviews/" + encodeURIComponent(item.id) + "/report"}>
              <time dateTime={item.date}>{new Date(item.date).toUTCString()}</time>
              <strong className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-sm tabular-nums no-underline", itemTone.badge)}>
                {item.score}/100
              </strong>
            </Link>
          </li>;
        })}</ol>
      </>}
  </main>;
}
