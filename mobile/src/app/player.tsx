import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Cover } from "@/components/cover";
import { Icon, type IconName } from "@/components/icon";
import { Press } from "@/components/motion";
import { color, font, gutter, pageWidth, radius, touch } from "@/components/theme";
import { Button, Empty, Notice, T } from "@/components/ui";
import { splitTitle } from "@/lib/courses";
import { clock, listenLength, SKIP_BACK, SKIP_FORWARD } from "@/lib/listening";
import { hrefFor } from "@/lib/open";
import { feel } from "@/state/feel";
import { player, usePlayer } from "@/state/player";

export default function PlayerScreen() {
  const { book, index, position, duration, playing, waiting, error, speed, sleep } = usePlayer();
  const track = book?.tracks[index];
  if (!book || !track) {
    return (
      <View style={{ flex: 1, backgroundColor: color.paper }}>
        <Empty title="Nothing is playing" mood="sleep" action={<Button label="Close" onPress={() => router.back()} />} />
      </View>
    );
  }
  return (
    <SafeAreaView style={styles.page} edges={["left", "right", "bottom"]}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <Cover url={book.coverUrl ?? null} slug={book.course} ratio={4 / 3} wide style={styles.art} />
          <View style={styles.words}>
            <T tone="heading" style={styles.white}>
              {track.title}
            </T>
            <T style={styles.soft}>
              {splitTitle(book.title).name}, {index + 1} of {book.tracks.length}
            </T>
          </View>
          {error ? <Notice tone="error">This chapter could not be played. Check your connection, then press play.</Notice> : null}
          <Scrubber position={position} duration={duration} />
          <View style={styles.controls}>
            <IconButton icon="play-skip-back" label="Previous chapter" disabled={index === 0} onPress={() => player.jump(index - 1)} />
            <SkipButton seconds={SKIP_BACK} back onPress={player.back} />
            <Press role="button" aria-label={playing || waiting ? "Pause" : "Play"} onPress={() => (feel.press(), player.toggle())} style={styles.play}>
              {waiting ? <ActivityIndicator size="large" color={color.ink} /> : <Icon name={playing ? "pause" : "play"} size={38} color={color.ink} />}
            </Press>
            <SkipButton seconds={SKIP_FORWARD} onPress={player.forward} />
            <IconButton icon="play-skip-forward" label="Next chapter" disabled={index === book.tracks.length - 1} onPress={() => player.jump(index + 1)} />
          </View>
          <View style={styles.row}>
            <Choice icon="speedometer-outline" words={`${speed}x speed`} label={`Speed ${speed} times. Tap to change.`} on={speed !== 1} onPress={player.changeSpeed} />
            <Choice
              icon="moon-outline"
              words={sleep === null ? "Sleep timer" : sleep.choice === "chapter" ? "After this one" : `In ${sleep.choice} min`}
              label={sleep === null ? "Sleep timer, off. Tap to change." : sleep.choice === "chapter" ? "Stops after this chapter. Tap to change." : `Stops ${sleep.choice} minutes after you set it. Tap to change.`}
              on={sleep !== null}
              onPress={player.changeSleep}
            />
            <Choice icon="book-outline" words="Read it" label="Read this chapter" onPress={() => router.dismissTo(hrefFor({ kind: "lesson", course: book.course, chapter: track.chapter }))} />
          </View>
          {index + 1 < book.tracks.length ? (
            <View>
              <View style={styles.nextHead}>
                <T tone="section" role="heading" style={styles.white}>
                  Up next
                </T>
                <Pressable role="link" hitSlop={14} onPress={() => router.dismissTo({ pathname: "/course/[slug]/listen", params: { slug: book.course } })} style={({ pressed }) => pressed && { opacity: 0.6 }}>
                  <T tone="label" style={styles.soft}>
                    All chapters
                  </T>
                </Pressable>
              </View>
              {book.tracks.slice(index + 1, index + 1 + NEXT).map((item, offset) => (
                <Pressable key={item.chapter} role="button" aria-label={`Play ${item.title}`} onPress={() => (feel.press(), player.jump(index + 1 + offset))} style={({ pressed }) => [styles.next, pressed && { opacity: 0.6 }]}>
                  <T tone="label" numberOfLines={1} style={[styles.white, styles.grow]}>
                    {item.title}
                  </T>
                  <T tone="small" style={styles.soft}>
                    {listenLength(item.minutes)}
                  </T>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** How many of the chapters that follow are listed. The rest are one tap away. */
const NEXT = 4;

/** A setting of the player. Marker yellow says it is on. */
function Choice({ icon, words, label, on, onPress }: { icon: IconName; words: string; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Press role="button" aria-label={label} onPress={() => (feel.tick(), onPress())} outer={styles.grow} style={[styles.choice, on && { borderColor: color.marker }]}>
      <Icon name={icon} size={20} color={on ? color.marker : "#FFFFFF"} />
      <T numberOfLines={1} style={[styles.choiceWords, on && { color: color.marker }]}>
        {words}
      </T>
    </Press>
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
          feel.tick();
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
        <T tone="small" style={styles.soft}>
          {clock(shown)}
        </T>
        <T tone="small" style={styles.soft}>
          {clock(duration)}
        </T>
      </View>
    </View>
  );
}

function IconButton({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={label} disabled={disabled} onPress={onPress} style={[styles.icon, disabled && { opacity: 0.35 }]}>
      <Icon name={icon} size={26} color="#FFFFFF" />
    </Pressable>
  );
}

function SkipButton({ seconds, back, onPress }: { seconds: number; back?: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={back ? `Back ${seconds} seconds` : `Forward ${seconds} seconds`} onPress={onPress} style={styles.icon}>
      <Icon name={back ? "play-back" : "play-forward"} size={22} color="#FFFFFF" />
      <T tone="small" style={styles.white}>
        {seconds}s
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.ink },
  content: { flexGrow: 1, alignItems: "center", padding: gutter, paddingTop: 0 },
  column: { width: "100%", maxWidth: pageWidth, gap: 24 },
  art: { marginHorizontal: -gutter },
  white: { color: "#FFFFFF" },
  soft: { color: color.onInk },
  words: { gap: 6 },
  scrub: { gap: 2 },
  touchArea: { height: 48, justifyContent: "center" },
  line: { height: 6, borderRadius: 3, backgroundColor: color.track, overflow: "hidden" },
  heard: { height: 6, backgroundColor: color.marker },
  knob: { position: "absolute", width: 18, height: 18, borderRadius: 9, backgroundColor: color.marker },
  times: { flexDirection: "row", justifyContent: "space-between" },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  icon: { width: 52, height: 56, alignItems: "center", justifyContent: "center" },
  play: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", backgroundColor: color.marker },
  row: { flexDirection: "row", gap: 10 },
  grow: { flex: 1 },
  choice: { minHeight: 64, gap: 4, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#3A4270", borderRadius: radius },
  choiceWords: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: "#FFFFFF" },
  nextHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingBottom: 6 },
  next: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: touch + 4, borderTopWidth: 1, borderTopColor: color.track },
});
