// A shell lab on Community Cloud's lab machines. The runtime has the same methods as
// BrowserLabRuntime, so the lab page runs either one. Its calls go to this site's own API
// (/api/v1/shell-labs/hosted), which holds the service key and runs the checks; only the
// terminal connects to the lab machines directly, with a single-use address from that API.
import { ApiError, apiFetch } from "@/lib/api-client";
import { HostedLabRuntime, type HostedLabApi, type HostedLabStage, type SessionView, type StepResult } from "./sdk/browser";

/** The lab server's report while a lab starts: its step, a percent (100 only when ready) and a short text. */
export type HostedLabProgress = NonNullable<SessionView["progress"]>;

const BASE = "/api/v1/shell-labs/hosted";
const STAGE_ORDER: HostedLabStage[] = ["support", "download", "boot", "setup", "ready"];
const id = (value: string) => encodeURIComponent(value);
const STOPPED = "The lab was stopped.";
const remove = (session: string) => apiFetch<void>(`${BASE}/sessions/${id(session)}`, { method: "DELETE" });

/**
 * HostedLabRuntime with three additions the lab page needs:
 * - stop() also ends a session that is still starting. Lab machines cost money while they run, and
 *   the page calls stop() when the learner leaves, even in the middle of a start.
 * - Once the server says the session is gone, has ended or has stopped (its time ran out, it was
 *   idle too long, or the learner started another lab), `running` turns false, so the page stops
 *   checking a session that no longer runs.
 * - The next start() after that asks the server again instead of keeping the old session: the
 *   server starts a stopped session again (its machines kept their work) or makes a new one.
 * - start() can also pass on the server's progress report (a percent and a short text) each time
 *   it answers, for the page's progress bar. The SDK passes on only the stage.
 * - The stages start() shows only move forward. The SDK shows the server's "place" step (picking a
 *   lab machine, before the disk is made) as starting the machines, and a lab machine reports
 *   "boot" again after it saved a newly prepared lab, so the SDK's stages can go back.
 */
export class HostedShellLabRuntime {
  readonly #api: HostedLabApi;
  #inner: HostedLabRuntime;
  /** Bumped by stop(): a start that began before it gives up instead of keeping a session. */
  #generation = 0;
  /** The generation when start() was called. A stop() after that call cancels the start. */
  #startedIn = 0;
  /** The session the current start created or picked up, from its first answer until stop(). */
  #pending: string | null = null;
  #ended = false;
  /** Where the current start sends the server's progress reports. */
  #onProgress: ((progress: HostedLabProgress) => void) | null = null;
  /** The step of the server's last answer: the SDK picks its stage from that same answer. */
  #lastStep: string | undefined;
  /** Shows a stage of the current start, if it is later than the one shown. */
  #show: ((stage: HostedLabStage) => void) | null = null;

  constructor(slug: string) {
    this.#api = {
      start: async () => {
        const generation = this.#startedIn;
        if (generation !== this.#generation) throw new Error(STOPPED);
        const view = await apiFetch<SessionView>(`${BASE}/labs/${id(slug)}/start`, { method: "POST", json: {} });
        if (generation !== this.#generation) {
          await remove(view.id).catch(() => undefined);
          throw new Error(STOPPED);
        }
        this.#pending = view.id;
        this.#report(view);
        return view;
      },
      status: async (session) => {
        if (session !== this.#pending) throw new Error(STOPPED);
        const view = await apiFetch<SessionView>(`${BASE}/sessions/${id(session)}`, { cache: "no-store" });
        if (session !== this.#pending) throw new Error(STOPPED);
        this.#report(view);
        return view;
      },
      check: (session, stepIds, { mistakes }) =>
        apiFetch<StepResult[]>(`${BASE}/sessions/${id(session)}/check`, { method: "POST", json: { stepIds, mistakes } }),
      terminal: (session, cols, rows) => apiFetch<{ url: string }>(`${BASE}/sessions/${id(session)}/terminal`, { method: "POST", json: { cols, rows } }),
      stop: async (session) => {
        await remove(session);
      },
    };
    this.#inner = new HostedLabRuntime(this.#api);
  }

  get running(): boolean {
    return this.#inner.running && !this.#ended;
  }

  #report(view: SessionView): void {
    const step = view.progress?.step;
    this.#lastStep = step;
    if (view.progress) this.#onProgress?.(view.progress);
    // After "place" the SDK already shows boot, so it would not show the real boot step again.
    if (view.state === "starting" && (step === "boot" || step === "setup")) this.#show?.(step);
  }

  start(onStage: (stage: HostedLabStage) => void, onProgress?: (progress: HostedLabProgress) => void): Promise<void> {
    this.#startedIn = this.#generation;
    this.#onProgress = onProgress ?? null;
    this.#lastStep = undefined;
    let shown = -1;
    const show = (stage: HostedLabStage) => {
      const next = stage === "boot" && this.#lastStep === "place" ? "download" : stage;
      const index = STAGE_ORDER.indexOf(next);
      if (index <= shown) return;
      shown = index;
      onStage(next);
    };
    this.#show = show;
    if (this.#ended) {
      // Forget the session that stopped running without deleting it: the server answers the
      // learner's session of this lab again, and starts it again if its idle limit stopped it.
      this.#inner = new HostedLabRuntime(this.#api);
      this.#pending = null;
      this.#ended = false;
    }
    return this.#inner.start(show);
  }

  openTerminal(cols: number, rows: number): ReturnType<HostedLabRuntime["openTerminal"]> {
    return this.#inner.openTerminal(cols, rows);
  }

  async check(steps: { id: string }[], options: { mistakes?: boolean } = {}): Promise<StepResult[]> {
    const inner = this.#inner;
    const session = inner.sessionId;
    try {
      return await inner.check(steps, options);
    } catch (error) {
      // 404: no such session any more; 409: it is no longer ready; 410: it has ended. Only for the
      // session this check ran on: a Restart may have replaced it while the check was running.
      if (error instanceof ApiError && [404, 409, 410].includes(error.status) && inner === this.#inner && inner.sessionId === session) {
        this.#ended = true;
      }
      throw error;
    }
  }

  async stop(): Promise<void> {
    this.#generation += 1;
    const pending = this.#pending;
    const live = this.#inner.sessionId;
    this.#pending = null;
    this.#ended = false;
    this.#onProgress = null;
    this.#show = null;
    await this.#inner.stop();
    if (pending && pending !== live) {
      await remove(pending).catch(() => undefined);
    }
  }
}

export function hostedLabRuntime(slug: string): HostedShellLabRuntime {
  return new HostedShellLabRuntime(slug);
}
