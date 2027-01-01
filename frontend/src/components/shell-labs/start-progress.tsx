"use client";

import { useEffect, useState } from "react";

// A bar under a lab's start stages, so the learner sees it move while the machines start.
// Each stage owns a part of the bar. Inside the current stage the bar creeps toward the end of
// that part, slower and slower, without reaching it; the next stage moves it on. A hosted lab's
// server also reports a percent now and then (the lab machine says 10 while it makes the disk,
// 50 when it boots, 65 and 85 during setup): a report above the bar moves the bar up to it, and
// the creep goes on from there, because reports are far apart. The bar never goes back, and it
// shows 100 only when the server says the lab is ready.

/** Each stage's part of the bar, in the order of the stages: check, image, machines, lab. The
 * starts match the percents the lab machines report for image, boot and setup. */
const BANDS: readonly (readonly [number, number])[] = [
  [0, 5],
  [5, 50],
  [50, 65],
  [65, 97],
];
/**
 * How long the bar takes to creep half of the way left in its stage, in ms. After three times as
 * long it has gone three quarters of the way. A first start on a new lab machine can spend
 * minutes making the disk, so the curve slows down gently instead of stopping.
 */
const HALF_MS = [1000, 20_000, 8000, 12_000];
const TICK_MS = 250;

/** The bar creeps from `from`, starting at `since`, toward the end of stage `stage`'s part. */
export interface Creep {
  stage: number;
  from: number;
  since: number;
}

const stageIndex = (stage: number) => Math.min(Math.max(stage, 0), BANDS.length - 1);

/** Where the bar is at `now`. */
export function percentAt(creep: Creep, now: number): number {
  const index = stageIndex(creep.stage);
  const to = Math.max(BANDS[index][1], creep.from);
  const elapsed = Math.max(now - creep.since, 0);
  return creep.from + ((to - creep.from) * elapsed) / (elapsed + HALF_MS[index]);
}

/**
 * The creep after the stage or the server's report changed. A later stage starts at least at the
 * start of its part; an earlier one (a Restart shows "Start the machines" first) changes nothing.
 * A report above the bar moves the bar to it. Returns `creep` itself when nothing changes.
 */
export function follow(creep: Creep, stage: number, reported: number, now: number): Creep {
  const floor = Math.min(reported, 100);
  let next = creep;
  if (stage > next.stage) next = { stage, from: Math.max(percentAt(next, now), BANDS[stageIndex(stage)][0]), since: now };
  if (floor > percentAt(next, now)) next = { stage: next.stage, from: floor, since: now };
  return next;
}

interface StartProgressProps {
  /** The index of the current start stage. */
  stage: number;
  /** The last percent the lab server reported, if any. */
  reported?: number;
  /** The text of the server's last report, for example "saving the prepared machine". */
  detail?: string;
}

/** Mount it when a start begins. */
export function StartProgress({ stage, reported = 0, detail }: StartProgressProps) {
  const [now, setNow] = useState(Date.now);
  const [creep, setCreep] = useState<Creep>(() => follow({ stage, from: BANDS[stageIndex(stage)][0], since: now }, stage, reported, now));
  const next = follow(creep, stage, reported, now);
  if (next !== creep) setCreep(next);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const percent = Math.floor(percentAt(next, now));
  return (
    <div className="w-full max-w-xs space-y-2">
      <div className="flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Lab start"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className="h-full rounded-full bg-brand-yellow transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        <span aria-hidden className="w-10 text-right text-sm font-bold tabular-nums text-white/70">
          {percent}%
        </span>
      </div>
      {detail && <p className="text-left text-xs text-white/50">{detail.charAt(0).toUpperCase() + detail.slice(1)}</p>}
    </div>
  );
}
