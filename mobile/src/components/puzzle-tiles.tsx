import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import type { Game } from "@/lib/api-types";
import { hrefFor } from "@/lib/open";
import { GAMES, gameState, puzzlePath } from "@/lib/practice";
import { GameArt } from "./art";
import { color } from "./theme";
import { T } from "./ui";

export const openPuzzle = (game: Game) => router.push(hrefFor({ kind: "activity", path: puzzlePath(game.gameId) }));

/** Today's puzzles side by side. */
export function PuzzleTiles({ games }: { games: readonly Game[] }) {
  return (
    <View style={styles.row}>
      {games.map((game) => {
        const { solved, words } = gameState(game);
        const { name } = GAMES[game.gameId];
        return (
          <Pressable key={game.gameId} role="link" aria-label={`${name}. ${words}`} onPress={() => openPuzzle(game)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
            <GameArt id={game.gameId} size={92} />
            <T tone="label">{name}</T>
            <T tone="small" style={[styles.words, solved && { color: color.ok }]}>
              {words}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  tile: { flex: 1, gap: 2 },
  words: { fontSize: 13, lineHeight: 18 },
});
