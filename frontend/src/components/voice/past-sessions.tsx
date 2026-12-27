"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, FileText } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { VoiceSummaryCard } from "@buildment/learning-ui/components/voice/VoiceSummaryCard";
import { Button } from "@/components/ui/button";
import { finishVoiceSession, listVoiceSessions } from "@/lib/voice-client";
import { useUrlStep } from "@/lib/use-url-step";
import type { VoiceSessionView } from "@/shared/voice/api";

type Kind = "interviews" | "tutors";

/** The calls worth listing: finished ones, and ones the learner left after saying something (their report can still be made). */
export function pastSessions(sessions: readonly VoiceSessionView[], kind: Kind): VoiceSessionView[] {
  return sessions.filter(
    (s) => (s.mode === "interview") === (kind === "interviews") && ((s.status === "FINISHED" && s.summary !== null) || (s.status === "ACTIVE" && s.turnCount > 0))
  );
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** One past call: its report and what was said. A call that was left early gets its report from here. */
export function PastReport({ session, backLabel, onBack, onFinished }: {
  session: VoiceSessionView;
  backLabel: string;
  onBack: () => void;
  onFinished: (session: VoiceSessionView) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const finish = async () => {
    setBusy(true);
    setProblem(null);
    try {
      onFinished(await finishVoiceSession(session.id));
    } catch (caught) {
      setProblem(caught instanceof Error && caught.message ? caught.message : "The report could not be made just now. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="flex min-h-11 items-center gap-2 border border-border bg-card px-3 text-sm font-bold text-foreground outline-none transition-colors hover:border-foreground focus-visible:outline-3 focus-visible:outline-focus"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {backLabel}
      </button>
      <div>
        <h2 className="font-heading text-2xl font-bold text-foreground">{session.title}</h2>
        <p className="mt-1 text-base text-muted-foreground" suppressHydrationWarning>
          {when(session.startedAt)}
        </p>
      </div>
      {session.summary ? (
        <VoiceSummaryCard mode={session.mode} summary={session.summary} />
      ) : (
        <div className="border border-border bg-card p-5">
          <p className="text-base text-foreground">You left before the end, so there is no report yet. Your answers are saved.</p>
          <Button className="mt-4" size="lg" onClick={() => void finish()} disabled={busy}>
            {busy ? "Writing your report..." : "Get my report"}
          </Button>
          {problem ? (
            <p role="alert" className="mt-3 text-base text-destructive">
              {problem}
            </p>
          ) : null}
        </div>
      )}
      {session.transcript.length > 0 ? (
        <details className="border border-border bg-card">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-base font-bold outline-none focus-visible:outline-3 focus-visible:outline-focus">What was said</summary>
          <ol className="space-y-3 border-t border-border p-4 text-base">
            {session.transcript.map((turn, i) => (
              <li key={i}>
                <span className="font-bold">{turn.role === "user" ? "You" : session.mode === "interview" ? "Interviewer" : "Tutor"}: </span>
                <span className="text-muted-foreground">{turn.content}</span>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

/**
 * The learner's past calls under the page's own content, and one report in its place when it is open (?report=).
 * Signed out, or when the list cannot be read, only the page's own content shows.
 */
export function PastSessions({ kind, title, backLabel, children }: { kind: Kind; title: string; backLabel: string; children: ReactNode }) {
  const [sessions, setSessions] = useState<VoiceSessionView[]>([]);
  const [reportId, setReportId] = useUrlStep("report");
  // A call is open while a topic is in the address. Coming back from it reads the list again, so the new report is there.
  const inCall = (useSearchParams() as URLSearchParams | null)?.has("topic") ?? false;

  useEffect(() => {
    if (inCall) return;
    let active = true;
    listVoiceSessions({ limit: 20, mode: kind === "interviews" ? "interview" : undefined })
      .then((rows) => {
        if (active) setSessions(pastSessions(rows, kind));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [inCall, kind]);

  const replace = useCallback((next: VoiceSessionView) => setSessions((all) => all.map((s) => (s.id === next.id ? next : s))), []);
  const open = sessions.find((s) => s.id === reportId);
  if (open) return <PastReport session={open} backLabel={backLabel} onBack={() => setReportId(null)} onFinished={replace} />;

  return (
    <>
      {children}
      {!inCall && sessions.length > 0 ? (
        <section aria-label={title} className="mt-10">
          <h2 className="font-heading text-2xl font-bold text-foreground">{title}</h2>
          <ul className="mt-4 divide-y divide-border border border-border bg-card">
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setReportId(s.id)}
                  className="group flex w-full items-center gap-4 p-4 text-left outline-none transition-colors hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus"
                >
                  <FileText className="size-5 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold text-foreground">{s.title}</span>
                    <span className="block text-sm text-muted-foreground">{when(s.startedAt)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-primary">{s.summary ? "See report" : "Get report"}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
