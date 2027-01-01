"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { VoiceRoom } from "./voice-room";
import { interviewCatalog, type AttemptView, type InterviewTrackView } from "@/shared/api/interviews";

function durationLabel(seconds: number) {
  return [Math.floor(seconds / 60) ? Math.floor(seconds / 60) + " min" : "", seconds % 60 ? seconds % 60 + " sec" : ""].filter(Boolean).join(" ");
}

export function TrackPicker() {
  const chosen = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const [tracks, setTracks] = useState<InterviewTrackView[]>();
  const [selected, select] = useState<InterviewTrackView>();
  const [resumed, resume] = useState<AttemptView | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, refresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" } as const;
    Promise.all([
      apiFetch<unknown>("/api/v1/interviews/tracks", options),
      apiFetch<{ attempt: AttemptView | null; latestReportId: string | null }>("/api/v1/interviews/attempts/active", options),
    ]).then(([data, { attempt, latestReportId }]) => {
      if (controller.signal.aborted) return;
      const catalog = interviewCatalog.parse(data);
      setTracks(catalog.tracks);
      resume(attempt);
      setReportId(latestReportId);
      if (attempt) {
        const track = catalog.tracks.find((item) => item.id === attempt.trackId);
        select({
          id: attempt.trackId, name: track?.name ?? "Current", slug: track?.slug ?? "",
          topics: track?.topics ?? [], description: track?.description ?? "",
          durationSeconds: attempt.durationSeconds, inactivityTimeoutSeconds: attempt.inactivitySeconds,
        });
      }
    })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (selected) heading.current?.focus();
    else if (chosen.current) {
      const buttons = optionsRef.current?.querySelectorAll("button");
      const target = Array.from(buttons ?? []).find(button => button.value === chosen.current);
      (target ?? buttons?.[0])?.focus();
      chosen.current = null;
    }
  }, [selected]);

  if (failed) return <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xl border p-5">Could not load tracks. <Button onClick={() => { setFailed(false); refresh(retry + 1); }}>Try again</Button></div>;
  if (!tracks) return <div role="status" className="space-y-3">
    Loading interview tracks…
    <div aria-hidden className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map(n => <div key={n} className="h-40 rounded-xl border bg-muted motion-safe:animate-pulse" />)}
    </div>
  </div>;

  return (
    <div className="space-y-6">
      {!selected && reportId && (
        <Link className="inline-block font-medium text-primary underline" href={`/interviews/${encodeURIComponent(reportId)}/report`}>
          View latest scoring report
        </Link>
      )}
      {!selected && !tracks.length && <p role="status">No interview tracks are available right now.</p>}
      {!selected && <div ref={optionsRef} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tracks.map((track) => (
          <button key={track.id} type="button"
            value={track.id} onClick={() => { chosen.current = track.id; select(track); }}
            className="group flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-5 text-left hover:border-primary motion-safe:transition-colors focus-visible:outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">
            <span className="flex w-full items-center justify-between text-lg font-semibold">
              {track.name}
              <ArrowRight aria-hidden size={18} className="shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
            </span>
            <span className="grow text-sm leading-6 text-muted-foreground">{track.description}</span>
            <span className="flex w-full flex-wrap items-center gap-2 border-t pt-3 text-sm font-medium"><Clock3 aria-hidden size={15} />{durationLabel(track.durationSeconds)} · {track.topics.length} topics</span>
          </button>
        ))}
      </div>}
      {selected && <section className="space-y-3 rounded-xl border bg-card p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 sm:p-6">
        <h2 ref={heading} tabIndex={-1} className="scroll-mt-24 text-xl font-semibold focus-visible:outline-offset-4">{selected.name} interview</h2>
        <p className="text-sm font-medium">{durationLabel(selected.durationSeconds)} · {resumed ? "Session in progress" : "Voice practice"}</p>
        <ul className="flex flex-wrap gap-2">{selected.topics.map((name) => <li key={name} className="rounded-md bg-muted px-2 py-1 text-sm">{name}</li>)}</ul>
        <p className="text-sm text-muted-foreground">Once the interviewer finishes speaking, {selected.inactivityTimeoutSeconds} seconds of silence will end your session.</p>
      </section>}
      {selected && <VoiceRoom key={selected.id} track={selected} resumed={resumed} leave={() => { resume(null); select(undefined); refresh((value) => value + 1); }} />}
    </div>
  );
}
