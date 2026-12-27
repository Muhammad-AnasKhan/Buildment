"use client";

import { useState } from "react";
import { UiIcon } from "../lab-ui";
import type { HldLabSpec } from "./types";
import { HldBoard, type RunScore } from "./HldBoard";
import { BOARD_CSS, colorOf, tint } from "./board-style";
import { COMPONENT_CATALOG } from "./catalog";
import { KindGlyph } from "./Glyph";

/**
 * Compact chapter launcher card matching Edorax's flat Paper + Cobalt system.
 * Keeps prose uncluttered until the learner opens the full-screen workbench, then
 * retains edits and shows the latest test pass score when returning to the lesson.
 */
export function CourseLabLauncher({
  spec,
  initialSnapshot,
  onRunDone,
}: {
  spec: HldLabSpec;
  initialSnapshot?: unknown;
  onRunDone?: (score: RunScore) => void;
}) {
  const [launched, setLaunched] = useState(false);
  const [hasLaunched, setHasLaunched] = useState(false);
  const [lastScore, setLastScore] = useState<RunScore | null>(null);
  const previewNodes = (spec.startingBoard?.nodes ?? []).slice(0, 4);
  const targets = spec.levels[0]?.targets;
  const targetSummary = targets
    ? [
        typeof targets.rps === "number" ? { label: "Traffic", value: `${targets.rps.toLocaleString()} req/s` } : null,
        typeof targets.p99Ms === "number" ? { label: "Speed", value: `p99 < ${targets.p99Ms} ms` } : null,
        typeof targets.availability === "number"
          ? { label: "Availability", value: `${(targets.availability * 100).toFixed(1)}%` }
          : null,
        typeof targets.budgetPerHour === "number"
          ? { label: "Budget", value: `< $${targets.budgetPerHour.toFixed(2)}/hr` }
          : null,
      ].filter((target): target is { label: string; value: string } => target !== null)
    : [];

  const launch = () => {
    setHasLaunched(true);
    setLaunched(true);
  };

  return (
    <figure className="lab-board not-prose my-8 overflow-hidden rounded-[10px] border border-border bg-card text-foreground">
      <style>{BOARD_CSS}</style>

      {/* Clean Paper header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0 rounded-[5px] bg-[color:var(--lab-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--lab-accent)]">
            Hands-on lab
          </span>
          <span className="min-w-0 text-[15px] font-semibold leading-snug text-foreground sm:truncate">
            {spec.title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {lastScore ? (
            <span
              className={`lab-mono inline-flex items-center gap-1 rounded-[5px] border px-2 py-0.5 text-[11px] font-semibold ${
                lastScore.allPass
                  ? "border-[color:var(--lab-ok)]/40 bg-[color:var(--lab-ok-fill)] text-[color:var(--lab-ok-ink)]"
                  : "border-[color:var(--lab-down)]/40 bg-[color:var(--lab-down-fill)] text-[color:var(--lab-down-ink)]"
              }`}
            >
              <UiIcon name={lastScore.allPass ? "checkCircle" : "failCircle"} size={12} />
              <span>
                {lastScore.passed}/{lastScore.total} checks
              </span>
            </span>
          ) : (
            <span className="hidden text-[12px] text-muted-foreground sm:inline">Focused workspace</span>
          )}
        </div>
      </div>

      {/* Brief + Targets */}
      <div className="grid border-b border-border bg-card sm:grid-cols-[minmax(0,1fr)_248px]">
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <div className="text-[12px] font-semibold text-[color:var(--lab-accent)]">Goal</div>
          <p className="mb-0 mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{spec.purpose}</p>
        </div>
        {targetSummary.length > 0 ? (
          <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:border-l sm:border-t-0">
            {targetSummary.map((target) => (
              <div key={target.label} className="bg-muted/35 px-3 py-2.5">
                <div className="text-[11px] font-medium text-muted-foreground">{target.label}</div>
                <div className="lab-mono mt-0.5 whitespace-nowrap text-[12px] font-bold text-foreground">
                  {target.value}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Responsive starting architecture preview (wraps cleanly on phones without horizontal scrollbar) */}
      <div className="bg-[color:var(--lab-canvas)] px-4 py-5 sm:px-5" aria-hidden="true">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
          <span className="font-semibold text-foreground">Starting architecture</span>
          <span>Click parts inside the lab to resize and inspect them</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {previewNodes.map((node, index) => {
            const color = colorOf(node.kind);
            const component = COMPONENT_CATALOG[node.kind];
            return (
              <div key={node.id} className="contents">
                {index > 0 ? (
                  <UiIcon
                    name="caretRight"
                    size={14}
                    className="hidden text-muted-foreground sm:inline-block"
                  />
                ) : null}
                <div className="flex min-w-[128px] items-center gap-2.5 rounded-[8px] border border-border bg-card px-3 py-2">
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-[5px]"
                    style={{ color, backgroundColor: tint(color, 12) }}
                  >
                    <KindGlyph kind={node.kind} size={16} />
                  </span>
                  <span className="text-[12px] font-semibold leading-tight text-foreground">
                    {component.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Primary Action Footer */}
      <div className="flex flex-col gap-3 border-t border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <p className="m-0 text-[13px] font-semibold text-foreground">
            Open the interactive architecture board
          </p>
          <p className="m-0 mt-0.5 text-[11.5px] text-muted-foreground">
            Your layout and test runs stay saved if you close and reopen.
          </p>
        </div>
        <button
          type="button"
          onClick={launch}
          aria-haspopup="dialog"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-[7px] bg-[color:var(--lab-accent)] px-4 py-2 text-[13px] font-semibold text-[color:var(--lab-on-accent)] transition-opacity hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--lab-accent)]"
        >
          <span>{hasLaunched ? "Resume lab workspace" : "Open full-screen lab"}</span>
          <UiIcon name="expand" size={14} />
        </button>
      </div>

      {hasLaunched ? (
        <HldBoard
          spec={spec}
          initialSnapshot={initialSnapshot}
          fullscreenActive={launched}
          hideWhenInline
          onExitFullscreen={() => setLaunched(false)}
          onRunDone={(score) => {
            setLastScore(score);
            onRunDone?.(score);
          }}
        />
      ) : null}
    </figure>
  );
}
