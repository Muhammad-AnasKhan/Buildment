"use client";

import { useEffect, useState } from "react";

// A bar under a lab's start stages, so the learner sees it move while the machines start.
// The start only reports which stage it is in, so the percent is an estimate: each stage owns a part
// of the bar, and inside the current stage the bar creeps toward the end of that part, slower and
// slower, without reaching it. The next stage moves it on. The bar never goes back, and it stops
// short of 100: the terminal replaces it when the lab is ready.

/** Each stage's part of the bar, in the order of the stages: check, image, machines, lab. */
const BANDS: readonly (readonly [number, number])[] = [
  [0, 8],
  [8, 45],
  [45, 70],
  [70, 97],
];
/**
 * How long each stage takes to fill half of its part, in ms. After three times as long it is at
 * three quarters. A first start on a new lab machine can spend minutes preparing the image, so
 * the curve slows down gently instead of stopping.
 */
const HALF_MS = [1000, 20_000, 8000, 12_000];
const TICK_MS = 250;

/** The estimate after `elapsed` ms in stage `stage` (0 to 3). Never below `floor`. */
export function startPercent(stage: number, elapsed: number, floor = 0): number {
  const index = Math.min(Math.max(stage, 0), BANDS.length - 1);
  const [from, to] = BANDS[index];
  const time = Math.max(elapsed, 0);
  return Math.max(floor, from + ((to - from) * time) / (time + HALF_MS[index]));
}

/** `stage` is the index of the current start stage. Mount it when a start begins. */
export function StartProgress({ stage }: { stage: number }) {
  const [now, setNow] = useState(Date.now);
  const [current, setCurrent] = useState({ stage, since: now, floor: 0 });
  if (current.stage !== stage) {
    // A new stage: carry on from what the bar showed, so it never goes back.
    setCurrent({ stage, since: now, floor: startPercent(current.stage, now - current.since, current.floor) });
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const percent = Math.floor(startPercent(current.stage, now - current.since, current.floor));
  return (
    <div className="flex w-full max-w-xs items-center gap-3">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-label="Lab start, estimated"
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
  );
}
