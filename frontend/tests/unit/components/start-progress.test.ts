import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StartProgress, follow, percentAt, type Creep } from "@/components/shell-labs/start-progress";
import { hostedLabRuntime, type HostedLabProgress } from "@/lib/hosted-lab/runtime";

const fresh = (stage: number, from: number): Creep => ({ stage, from, since: 0 });
const second = 1000;

describe("the bar under a lab's start stages", () => {
  it("starts each stage at the start of its part of the bar, where the lab machines' reports start", () => {
    const start = fresh(0, 0);
    expect([0, 1, 2, 3].map((stage) => percentAt(follow(start, stage, 0, 0), 0))).toEqual([0, 5, 50, 65]);
  });

  it("keeps moving inside a stage, slower and slower, and never reaches the next stage by itself", () => {
    const at = (seconds: number) => percentAt(fresh(1, 5), seconds * second);
    expect(at(10)).toBeGreaterThan(at(1));
    expect(at(60)).toBeGreaterThan(at(30));
    expect(at(210) - at(180)).toBeGreaterThan(0.3); // a first start's disk still moves the bar
    expect(at(210) - at(180)).toBeLessThan(at(30) - at(0));
    expect(percentAt(fresh(1, 5), 3600 * second)).toBeLessThan(50);
    expect(percentAt(fresh(3, 65), 3600 * second)).toBeLessThan(97);
  });

  it("moves up to a report above it and creeps on from there", () => {
    const moved = follow(fresh(1, 5), 1, 30, 2 * second); // a VM lab's image step reports 30
    expect(percentAt(moved, 2 * second)).toBe(30);
    expect(percentAt(moved, 12 * second)).toBeGreaterThan(30);
    expect(percentAt(follow(fresh(3, 65), 3, 85, 0), 0)).toBe(85); // "saving the prepared machine"
  });

  it("never goes back", () => {
    const high = fresh(2, 52);
    expect(follow(high, 0, 0, 0)).toBe(high); // a Restart shows a later stage first, then the early ones
    expect(follow(high, 1, 0, 0)).toBe(high); // an earlier stage does not aim the creep lower
    expect(percentAt(follow(high, 1, 0, 0), 10 * second)).toBeGreaterThan(52);
    expect(follow(high, 2, 10, 0)).toBe(high); // a report below the bar changes nothing
  });

  it("shows 100 only on the server's ready report", () => {
    expect(Math.floor(percentAt(fresh(3, 65), 3600 * second))).toBeLessThan(100);
    expect(percentAt(follow(fresh(3, 90), 3, 100, 0), 0)).toBe(100);
  });

  it("is a progress bar that says its value, with the report's text under it", () => {
    const html = renderToStaticMarkup(createElement(StartProgress, { stage: 3, reported: 85, detail: "saving the prepared machine" }));
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="85"');
    expect(html).toContain("85%");
    expect(html).toContain("Saving the prepared machine");
  });
});

describe("the hosted runtime's progress reports", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const view = (step: string, percent: number, detail?: string) => ({
    id: "s1",
    state: step === "ready" ? "ready" : "starting",
    expiresAt: "",
    progress: { step, percent, ...(detail ? { detail } : {}) },
  });
  const start = async (views: ReturnType<typeof view>[]) => {
    vi.stubGlobal("fetch", async () => Response.json({ success: true, data: views.shift() }));
    vi.stubGlobal("WebSocket", class {});
    const reports: HostedLabProgress[] = [];
    const stages: string[] = [];
    vi.useFakeTimers(); // the runtime asks for the status once a second
    const started = hostedLabRuntime("linux-1").start((stage) => stages.push(stage), (progress) => reports.push(progress));
    await vi.runAllTimersAsync();
    await started;
    return { reports, stages };
  };

  it("passes on each progress report, and shows the stages of a first start in order", async () => {
    // The order a lab machine reports a first start in: it picks the machine, makes the disk,
    // boots it, runs the setup, saves the prepared machine, then starts the learner's machine.
    const { reports, stages } = await start([
      view("place", 2),
      view("image", 10, "making the lab's disk"),
      view("boot", 50),
      view("setup", 65),
      view("setup", 85, "saving the prepared machine"),
      view("boot", 90),
      view("ready", 100),
    ]);
    expect(reports.map((report) => report.percent)).toEqual([2, 10, 50, 65, 85, 90, 100]);
    expect(reports[1].detail).toBe("making the lab's disk");
    expect(stages).toEqual(["support", "download", "boot", "setup", "ready"]);
  });

  it("shows the machines starting when a prepared lab goes from picking a machine to booting it", async () => {
    const { stages } = await start([view("place", 2), view("boot", 50), view("ready", 100)]);
    expect(stages).toEqual(["support", "download", "boot", "ready"]);
  });
});
