// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
// Every daily puzzle game, in one place. The server registry and the /puzzles pages both read this,
// so a new game starts with one entry here (docs/16-learning-areas.mdx, "Puzzles").

export const GAME_IDS = ["two-dozen"] as const;
export type GameId = (typeof GAME_IDS)[number];

/** How far back old puzzles can be practised. */
export const PRACTICE_DAYS = 30;

export interface GameInfo {
  id: GameId;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** How to play, one short step per line. */
  howTo: readonly string[];
}

export const GAMES: Readonly<Record<GameId, GameInfo>> = {
  "two-dozen": {
    id: "two-dozen",
    name: "Two Dozen",
    tagline: "Four numbers. Use each one once and make 24.",
    howTo: [
      "Tap a number, then a sign, then another number. The two become one.",
      "Keep going until one number is left. You need all four numbers and exactly 24.",
      "Fractions on the way are fine. Undo and start again as often as you like.",
    ],
  },
};

export function isGameId(value: string): value is GameId {
  return (GAME_IDS as readonly string[]).includes(value);
}
