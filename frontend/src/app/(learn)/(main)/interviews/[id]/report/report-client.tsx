"use client";

import { Practice } from "./practice";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api-client";
import { interviewReport, type InterviewReportView } from "@/shared/api/interview-report";
import { ReportView } from "./report-view";

const errors = {
  KEY: "Check your Gemini interview key in profile settings, then try again.",
  QUOTA: "Check your Gemini quota or wait for the rate limit to clear before trying again.",
  RUBRIC: "The rubric for this interview is unavailable. Please contact your mentor.",
  EVALUATION: "We could not complete the evaluation. Your submitted answers are saved.",
};

export function ReportClient({ id }: { id: string }) {
  const url = "/api/v1/interviews/attempts/" + encodeURIComponent(id) + "/report";
  const [view, setView] = useState<InterviewReportView>();
  const [failure, setFailure] = useState<"unavailable" | "delayed" | "network">();
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    async function read() {
      try {
        const response = await apiFetch<unknown>(url, { signal: controller.signal, cache: "no-store" });
        if (controller.signal.aborted) return;
        const next = interviewReport.parse(response);
        setView(next);
        if (next.status === "PENDING" || next.status === "EVALUATING") {
          if (++polls >= 50) setFailure("delayed");
          else timer = setTimeout(read, 3000);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const denied = error instanceof ApiError && [401, 403, 404].includes(error.status);
        setFailure(denied ? "unavailable" : "network");
      }
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [url, revision]);

  function reload() {
    setFailure(undefined);
    setView(undefined);
    refresh((value) => value + 1);
  }

  async function generate() {
    setBusy(true);
    try {
      await apiFetch(url, { method: "POST" });
      reload();
    } catch {
      setFailure("network");
    } finally {
      setBusy(false);
    }
  }

  if (failure) return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">Interview report</h1>
      <p role="alert">{failure === "unavailable" ? "This report is unavailable for your account."
        : failure === "delayed" ? "Your report is taking longer than usual. Check back on this page later."
        : "We could not load your report. Check your connection and try again."}</p>
      {failure !== "unavailable" && <Button onClick={reload}>Check again</Button>}
    </section>
  );
  if (view?.status === "READY") return <>
    <ReportView report={view.report} />
    {view.report.topics.some(t => t.weak && t.score !== null) && <Practice key={id} id={id} />}
  </>;
  if (view?.status === "FAILED" || view?.status === "NOT_REQUESTED") {
    const reason = view.status === "FAILED" ? view.error : null;
    return (
      <section className="space-y-4 rounded-xl border bg-card p-6">
        <h1 className="text-xl font-semibold">Interview report</h1>
        <p role="status">{reason ? errors[reason] : "Your submitted interview is ready for evaluation."}</p>
        {reason === "KEY" && <Link className="block underline" href="/settings/profile#interview-gemini-key">Manage interview key</Link>}
        {reason !== "RUBRIC" && <>
          <p className="text-sm text-muted-foreground">Evaluation uses your Gemini key and may incur provider charges.</p>
          <Button disabled={busy} onClick={generate}>{busy ? "Requesting…" : reason ? "Retry evaluation" : "Generate report"}</Button>
        </>}
      </section>
    );
  }
  return (
    <section className="space-y-3 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">Interview report</h1>
      <p role="status" aria-live="polite">{!view ? "Loading report…" : view.status === "PENDING"
        ? "Your answers are saved. Evaluation is queued." : "Evaluating your answers against the track rubric…"}</p>
      <div aria-hidden className="h-2 rounded-full bg-muted motion-safe:animate-pulse" />
      <p className="text-sm text-muted-foreground">You can leave this page and return through interview history.</p>
    </section>
  );
}
