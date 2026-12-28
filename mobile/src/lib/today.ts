import type { Game } from "./api-types";
import { GAMES, gameState } from "./practice";
import { studied } from "./progress";

/** One thing to do today. `words` says where it stands. */
export type Step = { id: "study" | Game["gameId"]; label: string; done: boolean; words: string };

/** Today's stops: some study, then each puzzle. Both come from what the server counted. */
export function todaySteps(week: readonly { seconds: number }[], games: readonly Game[]): Step[] {
  const seconds = week.at(-1)?.seconds ?? 0;
  return [
    { id: "study", label: "Study", done: seconds > 0, words: seconds <= 0 ? "Not yet" : seconds < 60 ? "Started" : studied(seconds) },
    ...games.map((game): Step => {
      const { solved, words } = gameState(game);
      return { id: game.gameId, label: GAMES[game.gameId].name, done: solved, words: solved ? words.replace("Solved in ", "") : game.you?.attempt ? "Started" : "New" };
    }),
  ];
}
