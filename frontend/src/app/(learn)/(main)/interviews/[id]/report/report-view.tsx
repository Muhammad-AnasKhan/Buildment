import { CheckCircle2, CircleAlert } from "lucide-react";
import type { ReadyReport } from "@/shared/api/interview-report";
import { cn } from "@/lib/utils";
import { scoreTone } from "../../score-tone";

function duration(seconds: number) {
  return [Math.floor(seconds / 60) + "m", (seconds % 60) + "s"].join(" ");
}

export function ReportView({ report }: { report: ReadyReport }) {
  const topics = new Map(report.topics.map((topic) => [topic.slug, topic.name]));
  const assessed = report.topics.filter((topic) => topic.count > 0).length;
  const overall = scoreTone(report.overallScore);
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
      <section className="grid gap-5 rounded-2xl border bg-card p-5 sm:grid-cols-[14rem_1fr] sm:items-center sm:gap-8 sm:p-7">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Overall score</h2>
            <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold", overall.badge)}>
              {overall.label}
            </span>
          </div>
          <p className="font-semibold tabular-nums">
            <span className={cn("text-5xl tracking-tight", overall.text)}>{report.overallScore}</span>
            <span className="text-lg text-muted-foreground"> / 100</span>
          </p>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", overall.fill)} style={{ width: report.overallScore + "%" }} />
          </div>
        </div>
        <div className="space-y-2 sm:border-l sm:pl-8">
          <h2 className="text-lg font-semibold">Summary</h2>
          <p className="leading-7">{report.summary}</p>
          <p className="text-sm text-muted-foreground">{assessed} of {report.topics.length} topics assessed · {report.coveredWeight}% of rubric weight covered</p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">Topic scores</h2>
            <p className="text-sm text-muted-foreground">Only assessed topics count toward your overall score.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-ok" />80+ Strong</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-primary" />60-79 On track</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-destructive" />Needs practice</span>
          </div>
        </div>
        <ul className="divide-y rounded-xl border bg-card px-4 sm:px-5">
          {report.topics.map((topic) => {
            const tone = topic.score === null ? null : scoreTone(topic.score, topic.weak);
            return (
              <li key={topic.slug} className="grid gap-2 py-3.5 sm:grid-cols-[2fr_2fr_7rem] sm:items-center sm:gap-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{topic.name}</span>
                  {tone && (topic.weak || tone.label === "Strong") && (
                    <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium", tone.badge)}>
                      {topic.weak ? "Needs practice" : tone.label}
                    </span>
                  )}
                </div>
                {topic.score === null || !tone ? (
                  <span className="text-sm text-muted-foreground sm:col-span-2 sm:text-right">Not assessed</span>
                ) : (
                  <>
                    <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-muted">
                      <div className={cn("h-full rounded-full", tone.fill)} style={{ width: topic.score + "%" }} />
                    </div>
                    <span className={cn("font-semibold tabular-nums sm:text-right", tone.text)}>{topic.score} / 100</span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2 className="size-5 shrink-0 text-ok" aria-hidden />
            Strengths
          </h2>
          <ul className="list-disc space-y-2.5 pl-5 leading-7">{report.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>
        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CircleAlert className="size-5 shrink-0 text-destructive" aria-hidden />
            Areas to improve
          </h2>
          <ul className="space-y-4">{report.weaknesses.map(({ point, fix }, index) => (
            <li key={index}><p className="font-medium">{point}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{fix}</p></li>
          ))}</ul>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Answer feedback</h2>
        {report.answers.map((item) => {
          const tone = scoreTone(item.score);
          return (
            <details key={item.answer} className="rounded-xl border bg-card">
              <summary className="cursor-pointer rounded-xl p-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2">
                <span className="inline-flex w-[calc(100%-1.5rem)] flex-wrap items-center justify-between gap-2 align-top">
                  <span className="font-medium">Answer {item.answer} · {topics.get(item.topic)}</span>
                  <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums", tone.badge)}>
                    {item.score} / 100
                  </span>
                </span>
                {item.question && <span className="mt-2 block text-sm text-muted-foreground">{item.question}</span>}
              </summary>
              <dl className="space-y-4 border-t p-4 leading-7 motion-safe:animate-in motion-safe:fade-in">
                <div><dt className="font-semibold">Your answer</dt><dd className="whitespace-pre-wrap">{item.response}</dd></div>
                <div><dt className="font-semibold">Feedback</dt><dd>{item.feedback}</dd></div>
                <div><dt className="font-semibold">Try next time</dt><dd>{item.improvement}</dd></div>
              </dl>
            </details>
          );
        })}
      </section>
      <section className="space-y-3 rounded-xl border bg-muted/60 p-5">
        <h2 className="text-xl font-semibold">Next steps</h2>
        <ol className="list-decimal space-y-2 pl-5">{report.nextSteps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      </section>
      <footer className="text-xs text-muted-foreground">Rubric v{report.rubricVersion} · Scoring v{report.scoringVersion}</footer>
    </article>
  );
}
