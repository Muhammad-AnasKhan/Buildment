import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState, type ComponentProps } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Dot } from "@/components/dot";
import { color, pageWidth, radius } from "@/components/theme";
import { Button, Empty, Notice, T } from "@/components/ui";
import { clock, SKIP_BACK, SKIP_FORWARD } from "@/lib/listening";
import { hrefFor } from "@/lib/open";
import { player, usePlayer } from "@/state/player";

export default function PlayerScreen() {
  const { book, index, position, duration, playing, waiting, error, speed } = usePlayer();
  const track = book?.tracks[index];
  if (!book || !track) {
    return <Empty title="Nothing is playing" mood="sleep" action={<Button label="Close" onPress={() => router.back()} />} />;
  }
  return (
    <SafeAreaView style={styles.page} edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <View style={styles.art}>
            <Dot size={148} mood={playing ? "wave" : "happy"} />
          </View>
          <View style={styles.words}>
            <T tone="small">
              {book.title}, {index + 1} of {book.tracks.length}
            </T>
            <T tone="heading">{track.title}</T>
          </View>
          {error ? <Notice tone="error">This chapter could not be played. Check your connection, then press play.</Notice> : null}
          <Scrubber position={position} duration={duration} />
          <View style={styles.controls}>
            <IconButton icon="play-skip-back" label="Previous chapter" disabled={index === 0} onPress={() => player.jump(index - 1)} />
            <SkipButton seconds={SKIP_BACK} back onPress={player.back} />
            <Pressable role="button" aria-label={playing || waiting ? "Pause" : "Play"} onPress={() => player.toggle()} style={({ pressed }) => [styles.play, pressed && { backgroundColor: color.cobaltPressed }]}>
              {waiting ? <ActivityIndicator size="large" color="#FFFFFF" /> : <Ionicons name={playing ? "pause" : "play"} size={38} color="#FFFFFF" />}
            </Pressable>
            <SkipButton seconds={SKIP_FORWARD} onPress={player.forward} />
            <IconButton icon="play-skip-forward" label="Next chapter" disabled={index === book.tracks.length - 1} onPress={() => player.jump(index + 1)} />
          </View>
          <View style={styles.row}>
            <Button style={styles.grow} kind="quiet" label={`Speed ${speed}x`} aria-label={`Speed ${speed} times. Tap to change.`} onPress={player.changeSpeed} />
            <Button style={styles.grow} kind="quiet" label="Read it" onPress={() => router.dismissTo(hrefFor({ kind: "lesson", course: book.course, chapter: track.chapter }))} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Scrubber({ position, duration }: { position: number; duration: number }) {
  const [width, setWidth] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const shown = held ?? position;
  const part = duration > 0 ? Math.min(1, shown / duration) : 0;
  const at = (x: number) => (width > 0 ? Math.max(0, Math.min(1, x / width)) * duration : 0);
  return (
    <View style={styles.scrub}>
      <View
        role="slider"
        aria-label="Position"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${clock(shown)} of ${clock(duration)}`}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) => (event.nativeEvent.actionName === "increment" ? player.forward() : player.back())}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => setHeld(at(event.nativeEvent.locationX))}
        onResponderMove={(event) => setHeld(at(event.nativeEvent.locationX))}
        onResponderRelease={(event) => {
          player.seek(at(event.nativeEvent.locationX));
          setHeld(null);
        }}
        onResponderTerminate={() => setHeld(null)}
        style={styles.touchArea}
      >
        <View style={styles.line} pointerEvents="none">
          <View style={[styles.heard, { width: `${part * 100}%` }]} />
        </View>
        <View style={[styles.knob, { left: Math.max(0, part * width - 9) }]} pointerEvents="none" />
      </View>
      <View style={styles.times}>
        <T tone="small">{clock(shown)}</T>
        <T tone="small">{clock(duration)}</T>
      </View>
    </View>
  );
}

function IconButton({ icon, label, disabled, onPress }: { icon: ComponentProps<typeof Ionicons>["name"]; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={label} disabled={disabled} onPress={onPress} style={[styles.icon, disabled && { opacity: 0.35 }]}>
      <Ionicons name={icon} size={26} color={color.ink} />
    </Pressable>
  );
}

function SkipButton({ seconds, back, onPress }: { seconds: number; back?: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={back ? `Back ${seconds} seconds` : `Forward ${seconds} seconds`} onPress={onPress} style={styles.icon}>
      <Ionicons name={back ? "play-back" : "play-forward"} size={22} color={color.ink} />
      <T tone="small" style={{ color: color.ink }}>
        {seconds}s
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  content: { flexGrow: 1, alignItems: "center", padding: 24 },
  column: { width: "100%", maxWidth: pageWidth, gap: 24 },
  art: { alignItems: "center", justifyContent: "center", backgroundColor: color.cobaltSoft, borderRadius: radius, paddingVertical: 36 },
  words: { gap: 6 },
  scrub: { gap: 2 },
  touchArea: { height: 48, justifyContent: "center" },
  line: { height: 6, borderRadius: 3, backgroundColor: color.line, overflow: "hidden" },
  heard: { height: 6, backgroundColor: color.cobalt },
  knob: { position: "absolute", width: 18, height: 18, borderRadius: 9, backgroundColor: color.cobalt },
  times: { flexDirection: "row", justifyContent: "space-between" },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  icon: { width: 52, height: 56, alignItems: "center", justifyContent: "center" },
  play: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", backgroundColor: color.cobalt },
  row: { flexDirection: "row", gap: 12 },
  grow: { flex: 1 },
});
