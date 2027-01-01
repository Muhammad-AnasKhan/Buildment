"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BrainCircuit,
  Clock3,
  FileCheck2,
  Layers,
  LayoutTemplate,
  Rocket,
  Server,
} from "lucide-react";
import { motion } from "motion/react";
import {
  ReducedMotionConfig,
  scale,
  useMotionTokens,
  useShouldReduceMotion,
} from "@animate-ui/react/utils/motion";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { VoiceRoom } from "./voice-room";
import { interviewCatalog, type AttemptView, type InterviewTrackView } from "@/shared/api/interviews";

function durationLabel(seconds: number) {
  return [Math.floor(seconds / 60) ? Math.floor(seconds / 60) + " min" : "", seconds % 60 ? seconds % 60 + " sec" : ""].filter(Boolean).join(" ");
}

function TrackIcon({ slug }: { slug: string }) {
  const cls = "size-4 text-primary";
  switch (slug) {
    case "ai-engineering":
      return <BrainCircuit className={cls} aria-hidden />;
    case "founder":
      return <Rocket className={cls} aria-hidden />;
    case "frontend":
      return <LayoutTemplate className={cls} aria-hidden />;
    case "backend":
      return <Server className={cls} aria-hidden />;
    default:
      return <Layers className={cls} aria-hidden />;
  }
}

function TrackPickerInner() {
  const { spring } = useMotionTokens();
  const reducedMotion = useShouldReduceMotion();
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

  if (failed) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <span className="text-sm text-foreground">Could not load interview tracks.</span>
        <Button onClick={() => { setFailed(false); refresh(retry + 1); }}>Try again</Button>
      </div>
    );
  }

  if (!tracks) {
    return (
      <div role="status" className="space-y-3">
        <p className="text-sm text-muted-foreground">Loading interview tracks…</p>
        <div aria-hidden className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(n => <div key={n} className="h-44 rounded-xl border border-border bg-muted/60" />)}
        </div>
      </div>
    );
  }

  if (selected) {
    return (
      <VoiceRoom
        key={selected.id}
        track={selected}
        resumed={resumed}
        headingRef={heading}
        leave={() => { resume(null); select(undefined); refresh((value) => value + 1); }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {reportId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm">
            <FileCheck2 className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="text-muted-foreground">Your latest scored interview report is ready.</span>
          </div>
          <Link
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4"
            href={`/interviews/${encodeURIComponent(reportId)}/report`}
          >
            View latest scoring report
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
      {!tracks.length && <p role="status" className="text-sm text-muted-foreground">No interview tracks are available right now.</p>}
      <div ref={optionsRef} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tracks.map((track) => (
          <motion.button
            key={track.id}
            type="button"
            value={track.id}
            whileHover={reducedMotion ? undefined : { y: -2 }}
            whileTap={reducedMotion ? undefined : { scale: scale.press }}
            transition={spring.press}
            onClick={() => { chosen.current = track.id; select(track); }}
            className="group flex h-full min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-5 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-2.5 text-base font-semibold text-foreground">
                <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-secondary/50">
                  <TrackIcon slug={track.slug} />
                </span>
                {track.name}
              </span>
              <ArrowRight aria-hidden size={17} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="grow text-sm leading-6 text-muted-foreground">{track.description}</span>
            <span className="flex w-full flex-wrap items-center gap-2 border-t border-border pt-3 text-xs font-medium text-muted-foreground">
              <Clock3 aria-hidden size={14} />
              {durationLabel(track.durationSeconds)} · {track.topics.length} topics
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

export function TrackPicker() {
  return (
    <ReducedMotionConfig>
      <TrackPickerInner />
    </ReducedMotionConfig>
  );
}
