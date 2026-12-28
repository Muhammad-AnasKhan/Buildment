import type { ComponentType } from "react";
import type { GameId } from "@/shared/games/catalog";
import type { GameBoardProps } from "@/components/games/board-types";
import { TwoDozenBoard } from "@/components/games/two-dozen-board";

/** The board for each game. A new game adds one line here. */
export const GAME_BOARDS: Record<GameId, ComponentType<GameBoardProps>> = {
  "two-dozen": TwoDozenBoard,
};
