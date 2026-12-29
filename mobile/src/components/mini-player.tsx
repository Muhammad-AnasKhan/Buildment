import { router } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { splitTitle } from "@/lib/courses";
import { feel } from "@/state/feel";
import { player, usePlayer } from "@/state/player";
import { Cover } from "./cover";
import { Icon } from "./icon";
import { color, touch } from "./theme";
import { T } from "./ui";

/** What is playing now, at the foot of a page. Tapping the title opens the full player. */
export function MiniPlayer() {
  const { book, index, position, duration, playing, waiting, error } = usePlayer();
  const track = book?.tracks[index];
  if (!book || !track) return null;
  return (
    <View style={styles.bar}>
      <View style={[styles.progress, { width: `${duration > 0 ? Math.min(100, (position / duration) * 100) : 0}%` }]} />
      <Pressable role="button" aria-label={`Open the player: ${track.title}`} onPress={() => router.push("/player")} style={({ pressed }) => [styles.open, pressed && { opacity: 0.7 }]}>
        <Cover url={book.coverUrl ?? null} slug={book.course} ratio={1} style={styles.cover} />
        <View style={styles.title}>
        <T tone="label" numberOfLines={1} style={styles.light}>
          {track.title}
        </T>
        <T tone="small" numberOfLines={1} style={styles.soft}>
          {error ? "Could not play. Tap play to try again." : splitTitle(book.title).name}
        </T>
        </View>
      </Pressable>
      <Pressable role="button" aria-label={playing || waiting ? "Pause" : "Play"} onPress={() => (feel.press(), player.toggle())} style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}>
        {waiting ? <ActivityIndicator color="#FFFFFF" /> : <Icon name={playing ? "pause" : "play"} size={26} color="#FFFFFF" />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", backgroundColor: color.ink, minHeight: 64 },
  progress: { position: "absolute", top: 0, left: 0, height: 3, backgroundColor: color.marker },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 12, paddingVertical: 9 },
  cover: { width: 46, borderRadius: 3 },
  title: { flex: 1 },
  button: { width: touch + 16, minHeight: 64, alignItems: "center", justifyContent: "center" },
  light: { color: "#FFFFFF" },
  soft: { color: color.onInk },
});
