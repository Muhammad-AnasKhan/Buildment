"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api-client";
import { pairInterviewAnswers, type AttemptView, type InterviewTrackView } from "@/shared/api/interviews";
import { InterviewAudio } from "./audio";

const path = "/api/v1/interviews/attempts";

function Countdown({ expiresAt, serverTime }: Pick<AttemptView, "expiresAt" | "serverTime">) {
  const [remaining, setRemaining] = useState(Math.ceil((expiresAt - serverTime) / 1000));
  useEffect(() => {
    const end = performance.now() + expiresAt - serverTime;
    const tick = () => setRemaining(Math.max(0, Math.ceil((end - performance.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [expiresAt, serverTime]);
  return <span role="timer" aria-label="Time remaining" className="font-mono text-xl tabular-nums">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</span>;
}

export function VoiceRoom({ track, resumed, leave }: {
  track: InterviewTrackView;
  resumed: AttemptView | null;
  leave: () => void;
}) {
  const [attempt, setAttempt] = useState(resumed);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const cancelDialog = useRef<HTMLDialogElement>(null);
  const outcome = useRef<HTMLParagraphElement>(null);
  const [ending, setEnding] = useState(false);
  const audio = useRef<InterviewAudio | null>(null);
  const requestId = useRef("");
  useEffect(() => {
    const stop = () => { audio.current?.stop(); audio.current = null; };
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); stop(); };
  }, []);

  async function start() {
    if (audio.current) return;
    setError("");
    setRunning(true);
    setLabel("Checking Gemini and microphone access…");
    let row = attempt;
    try {
      const call = new InterviewAudio();
      audio.current = call;
      await call.prepare();
      if (audio.current !== call) return;
      if (!row) {
        requestId.current ||= crypto.randomUUID();
        row = await apiFetch<AttemptView>(path, {
          method: "POST", json: { trackId: track.id, requestId: requestId.current },
        });
        setAttempt(row);
      }
      if (row.status !== "ACTIVE" || audio.current !== call) return;
      setLabel("Connecting to Gemini…");
      await call.run(row.id, (next, status) => {
        setAttempt(next);
        setLabel(status);
      }, () => setLabel("Connection interrupted. Reconnecting…"));
    } catch (cause) {
      if (!audio.current && row) return;
      setError(cause instanceof ApiError ? cause.message : "Check microphone permission, browser audio support and your connection.");
      if (row) {
        const current = await apiFetch<AttemptView>(path + "/" + row.id).catch(() => null);
        if (current) setAttempt(current);
      }
    } finally {
      audio.current?.stop();
      audio.current = null;
      setRunning(false);
      setLabel("");
    }
  }

  async function end(action: "submit" | "cancel") {
    if (!attempt || ending) return;
    setEnding(true);
    setError("");
    try {
      const result = await apiFetch<AttemptView>(path + "/" + attempt.id + "/" + action, { method: "POST" });
      audio.current?.stop();
      audio.current = null;
      setAttempt(result);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not confirm the session ended. Please retry.");
      const current = await apiFetch<AttemptView>(path + "/" + attempt.id).catch(() => null);
      if (current) setAttempt(current);
    } finally {
      setEnding(false);
    }
  }

  const hasAnswer = !!attempt && pairInterviewAnswers(attempt.transcript).length > 0;
  const ended = !!attempt && attempt.status !== "ACTIVE";
  useEffect(() => {
    if (ended) {
      cancelDialog.current?.close();
      outcome.current?.focus();
    }
  }, [ended]);
  return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{ended ? "Session summary" : attempt ? "Live interview" : "Before you start"}</h2>
      {attempt && !ended && <Countdown {...attempt} />}
    </div>
    {!running && !ended && <p className="text-sm text-muted-foreground">
      Allow microphone access to speak. Your audio goes to Gemini and your transcript is saved. Submitting sends your answers for evaluation using your Gemini key and may incur charges.
      {" "}<Link className="underline" href="/settings/profile#interview-gemini-key">Manage your Gemini interview key</Link>
    </p>}
    <p ref={outcome} tabIndex={-1} role="status" className="font-medium empty:sr-only">
      {ended ? attempt?.reason : ending ? "Ending interview…" : label}
    </p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {!running && !ended && <Button onClick={start} disabled={ending}>{attempt ? "Resume interview" : "Start interview"}</Button>}
      {attempt && !ended && <>
        <Button disabled={ending || !hasAnswer} onClick={() => end("submit")}>Submit</Button>
        <Button variant="outline" disabled={ending} onClick={() => cancelDialog.current?.showModal()}>Cancel interview</Button>
        <dialog ref={cancelDialog} aria-labelledby="cancel-title" aria-describedby="cancel-description"
          className="m-auto w-[min(26rem,90vw)] space-y-4 rounded-xl border bg-card p-5 text-card-foreground backdrop:bg-black/50">
          <h3 id="cancel-title" className="text-lg font-semibold">Cancel this interview?</h3>
          <p id="cancel-description">Your timer is still running. Cancelling ends the session without a score.</p>
          <form method="dialog" className="flex flex-wrap gap-2">
            <Button type="submit">Keep practising</Button>
            <Button type="submit" variant="outline" onClick={() => void end("cancel")}>Yes, cancel</Button>
          </form>
        </dialog>
      </>}
      {!attempt && !running && <Button variant="outline" onClick={leave}>Change track</Button>}
      {attempt?.status === "FINISHED" && attempt.reason === "Submitted" && hasAnswer && (
        <Link href={`/interviews/${encodeURIComponent(attempt.id)}/report`}
          className="inline-flex items-center rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">
          View scoring report
        </Link>
      )}
      {ended && <Button onClick={leave}>Choose another track</Button>}
    </div>
    {attempt && !ended && !hasAnswer &&
      <p className="text-sm text-muted-foreground">Submit becomes available after your first answer.</p>}
    {attempt && attempt.transcript.length > 0 && <>
      <h3 className="font-semibold">Transcript <span className="text-sm font-normal text-muted-foreground">· newest first</span></h3>
      <ol tabIndex={0} className="max-h-96 space-y-3 overflow-y-auto rounded-lg focus-visible:outline-2 focus-visible:outline-primary" aria-label="Interview transcript, newest first">
      {attempt.transcript.slice().reverse().map((turn, i) => <li key={turn.at + (attempt.transcript.length - i)} className="break-words rounded-lg bg-muted/50 p-3">
        <strong className="block text-sm">{turn.role === "candidate" ? "You" : "Interviewer"}</strong>{turn.content}
      </li>)}
    </ol></>}
  </section>;
}
