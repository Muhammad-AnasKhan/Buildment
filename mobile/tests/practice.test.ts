import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { VoiceSession } from "../src/lib/api-types";
import { gameState, GAMES, INTERVIEWS, interviewPath, pastCalls, puzzlePath, reportPath, TUTOR_MODES, tutorPath } from "../src/lib/practice";
import { placeFor } from "../src/lib/links";

const repo = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

it("lists the website's own puzzles, interviews and tutor modes", () => {
  const catalog = repo("server/src/shared/games/catalog.ts");
  const ids = /GAME_IDS = \[(.*?)\]/s.exec(catalog)![1]!.match(/[a-z-]+/g);
  expect(Object.keys(GAMES)).toEqual(ids);
  for (const game of Object.values(GAMES)) expect(catalog).toContain(`tagline: "${game.tagline}"`);

  const topics = repo("frontend/src/components/voice/voice-topics.ts");
  const interviews = [...topics.matchAll(/^ {2}interview: \[(.*?)^ {2}\],/gms)].flatMap((part) => [...part[1]!.matchAll(/^ {6}id: "(.+?)"/gm)].map((id) => id[1]));
  expect(INTERVIEWS.map((item) => item.id)).toEqual(interviews);

  const hub = repo("frontend/src/components/voice/voice-hub-client.tsx");
  for (const mode of TUTOR_MODES) expect(hub).toContain(`id: "${mode.id}",\n    title: "${mode.title}"`);
});

it("opens each of them on a page the app may show", () => {
  const paths = [puzzlePath("two-dozen"), interviewPath(), interviewPath("sql-data"), tutorPath("recall"), reportPath({ id: "a b", mode: "recall" })];
  for (const path of paths) expect(placeFor(path, "https://www.edorax.com"), path).toEqual({ kind: "activity", path });
});

it("says where today's puzzle stands", () => {
  const streak = { count: 2 };
  expect(gameState({ you: null }).words).toBe("New today");
  expect(gameState({ you: { attempt: { seconds: null }, streak } })).toEqual({ solved: false, words: "The clock is running" });
  expect(gameState({ you: { attempt: { seconds: 83 }, streak } })).toEqual({ solved: true, words: "Solved in 1:23" });
});

it("lists only calls that have, or can still get, a report", () => {
  const call = (id: string, change: Partial<VoiceSession>): VoiceSession => ({ id, mode: "recall", status: "FINISHED", title: id, turnCount: 3, startedAt: "", summary: {}, ...change });
  const calls = [call("done", {}), call("empty", { status: "ACTIVE", turnCount: 0, summary: null }), call("left", { status: "ACTIVE", summary: null }), call("dropped", { status: "ABANDONED" })];
  expect(pastCalls(calls).map((item) => item.id)).toEqual(["done", "left"]);
});

// The server's own type for a call needs packages this app does not have, so its words are compared instead.
it("reads calls the way the server sends them", () => {
  const view = /export type VoiceSessionView = \{(.*?)^\};/ms.exec(repo("server/src/shared/voice/api.ts"))![1]!;
  for (const field of ["id: string;", "mode: VoiceMode;", "status: VoiceSessionStatus;", "title: string;", "turnCount: number;", "startedAt: string;", "summary: VoiceSessionSummary | null;"]) expect(view).toContain(`  ${field}`);
});
