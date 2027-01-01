import type { ReadyReport } from "@/shared/api/interview-report";

function duration(seconds: number) {
  return [Math.floor(seconds / 60) + "m", (seconds % 60) + "s"].join(" ");
}

export function ReportView({ report }: { report: ReadyReport }) {
  const topics = new Map(report.topics.map((topic) => [topic.slug, topic.name]));
  const assessed = report.topics.filter((topic) => topic.count > 0).length;
  const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" })
    .format(new Date(report.evaluatedAt));
  return (
    <article className="space-y-8 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 [overflow-wrap:anywhere]">
      <header className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">Interview report</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{report.track}</h1>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <time dateTime={report.evaluatedAt}>Evaluated {date}</time>
          <span>{duration(report.elapsedSeconds)} of {duration(report.durationSeconds)}</span>
          <span>{report.answers.length} {report.answers.length === 1 ? "answer" : "answers"}</span>
        </div>
      </header>
      <section className="grid gap-5 rounded-2xl border bg-card p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8 sm:p-7">
        <div>
          <h2 className="text-sm font-medium">Overall score</h2>
          <p className="mt-1 font-semibold tabular-nums">
            <span className="text-5xl tracking-tight">{report.overallScore}</span>
            <span className="text-lg text-muted-foreground"> / 100</span>
          </p>
        </div>
        <div className="space-y-2 sm:border-l sm:pl-8">
          <h2 className="text-lg font-semibold">Summary</h2>
          <p className="leading-7">{report.summary}</p>
          <p className="text-sm text-muted-foreground">{assessed} of {report.topics.length} topics assessed · {report.coveredWeight}% of rubric weight covered</p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Topic scores</h2>
        <p className="text-sm text-muted-foreground">Only assessed topics count toward your overall score.</p>
        <ul className="divide-y">
          {report.topics.map((topic) => (
            <li key={topic.slug} className="grid gap-2 py-3 sm:grid-cols-[2fr_2fr_7rem] sm:items-center sm:gap-5">
              <div>
                <span className="font-medium">{topic.name}</span>
                {topic.weak && <span className="ml-2 inline-block rounded-md bg-muted px-2 py-1 text-xs">Needs practice</span>}
              </div>
              {topic.score === null ? <span className="text-sm text-muted-foreground sm:col-span-2 sm:text-right">Not assessed</span> : <>
                <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-foreground" style={{ width: topic.score + "%" }} />
                </div>
                <span className="font-semibold tabular-nums sm:text-right">{topic.score} / 100</span>
              </>}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Strengths</h2>
          <ul className="list-disc space-y-3 pl-5 leading-7">{report.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Areas to improve</h2>
          <ul className="space-y-4">{report.weaknesses.map(({ point, fix }, index) => (
            <li key={index}><p className="font-medium">{point}</p><p className="mt-1 text-muted-foreground">{fix}</p></li>
          ))}</ul>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Answer feedback</h2>
        {report.answers.map((item) => (
          <details key={item.answer} className="rounded-xl border bg-card">
            <summary className="cursor-pointer rounded-xl p-4 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2">
              <span className="font-medium">Answer {item.answer} · {topics.get(item.topic)} · {item.score} / 100</span>
              {item.question && <span className="mt-2 block text-sm text-muted-foreground">{item.question}</span>}
            </summary>
            <dl className="space-y-4 border-t p-4 leading-7 motion-safe:animate-in motion-safe:fade-in">
              <div><dt className="font-semibold">Your answer</dt><dd className="whitespace-pre-wrap">{item.response}</dd></div>
              <div><dt className="font-semibold">Feedback</dt><dd>{item.feedback}</dd></div>
              <div><dt className="font-semibold">Try next time</dt><dd>{item.improvement}</dd></div>
            </dl>
          </details>
        ))}
      </section>
      <section className="space-y-3 rounded-xl bg-muted p-5">
        <h2 className="text-xl font-semibold">Next steps</h2>
        <ol className="list-decimal space-y-2 pl-5">{report.nextSteps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      </section>
      <footer className="text-xs text-muted-foreground">Rubric v{report.rubricVersion} · Scoring v{report.scoringVersion}</footer>
    </article>
  );
}
