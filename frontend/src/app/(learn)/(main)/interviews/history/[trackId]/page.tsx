import Link from "next/link";
import { serverApiFetch } from "@/lib/api-server";
import type { TrackProgress } from "@/shared/api/interview-progress";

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
  return <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
    <Link className="underline" href="/interviews/history">Interview history</Link>
    <h1 className="text-3xl font-semibold">{data ? data.track + " progress" : "Track progress"}</h1>
    {!response ? <p role="alert">Could not load progress. <a href={"/interviews/history/" + encodeURIComponent(trackId)} className="underline">Try again</a></p> :
      !data ? <p>No scored interviews yet for this track.</p> : <>
        <section className="space-y-3 rounded-xl border p-5">
          <h2 className="text-xl font-semibold">Latest score · {data.recent[0].score}/100</h2>
          <p>{notes[data.comparison]}</p>
          {data.change !== null && <strong className="block text-lg tabular-nums">{points(data.change)}</strong>}
          {data.topics.length > 0 && <div tabIndex={0} role="region" aria-label="Topic changes, scroll for all columns" className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-primary">
          <table className="w-full min-w-[24rem] text-left text-sm tabular-nums [&_th]:pr-3">
            <caption className="py-3 text-left font-semibold">Topic changes</caption>
            <thead><tr><th scope="col">Topic</th><th scope="col">Previous</th><th scope="col">Latest</th><th scope="col">Change</th></tr></thead>
            <tbody>{data.topics.map(t => <tr className="border-t" key={t.name}>
              <th scope="row" className="py-3 font-medium">{t.name}</th>
              <td>{t.previous}</td><td>{t.latest}</td><td>{points(t.change)}</td>
            </tr>)}</tbody>
          </table></div>}
        </section>
        <h2 className="text-xl font-semibold">Recent scored attempts</h2>
        <ol className="divide-y">{data.recent.map(item => <li key={item.id} className="py-3">
          <Link className="flex flex-wrap justify-between gap-2 underline" href={"/interviews/" + encodeURIComponent(item.id) + "/report"}>
            <time dateTime={item.date}>{new Date(item.date).toUTCString()}</time>
            <strong>{item.score}/100</strong>
          </Link>
        </li>)}</ol>
      </>}
  </main>;
}
