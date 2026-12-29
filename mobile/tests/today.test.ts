import { expect, it } from "vitest";
import type { Game } from "../src/lib/api-types";
import { todaySteps } from "../src/lib/today";

const game = (gameId: Game["gameId"], attempt: { seconds: number | null } | null): Game => ({ gameId, solvedToday: 4, you: { attempt, streak: { count: 0 } } });

it("lists today's study and every puzzle, with where each stands", () => {
  const steps = todaySteps([{ seconds: 900 }, { seconds: 1200 }], [game("two-dozen", { seconds: 41 }), game("sudoku-six", { seconds: null }), game("cable-run", null)]);
  expect(steps.map(({ label, done, words }) => [label, done, words])).toEqual([
    ["Study", true, "20 min"],
    ["Two Dozen", true, "0:41"],
    ["Sudoku Six", false, "Started"],
    ["Cable Run", false, "New"],
  ]);
});

it("counts only today's study, not yesterday's", () => {
  expect(todaySteps([{ seconds: 900 }, { seconds: 0 }], [])[0]).toMatchObject({ done: false, words: "Not yet" });
  expect(todaySteps([{ seconds: 20 }], [])[0]).toMatchObject({ done: true, words: "Started" });
  expect(todaySteps([], [])[0]!.done).toBe(false);
});
