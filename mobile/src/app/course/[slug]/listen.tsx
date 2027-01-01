import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, useLocalSearchParams } from "expo-router";
import { Fragment } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Cover } from "@/components/cover";
import { DownloadBox } from "@/components/download-box";
import { ListGhost } from "@/components/ghosts";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { color, font, gutter, pageWidth, touch } from "@/components/theme";
import { Button, Empty, headingSize, Notice, Rows, T } from "@/components/ui";
import { splitTitle } from "@/lib/courses";
import { widestWord } from "@/lib/large-text";
import { clock, listenLength, readListenState, resumeAt, resumeTarget } from "@/lib/listening";
import { listenKey } from "@/lib/player-store";
import { bookFor, courseFor } from "@/state/books";
import { feel } from "@/state/feel";
import { player, usePlayer } from "@/state/player";
import { useSession } from "@/state/session";
import { useLoad } from "@/state/use-load";

export default function ListenToCourseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { width, fontScale } = useWindowDimensions();
  const now = useSession();
  const userId = now.status === "signed-in" ? now.user.id : "";
  const active = usePlayer((now) => (now.book?.course === slug ? (now.book.tracks[now.index]?.chapter ?? null) : null));
  const playing = usePlayer((now) => now.playing || now.waiting);
  const { data, error, busy, fresh, reload } = useLoad(async () => {
    const { data: overview, offline } = await courseFor(slug);
    const book = await bookFor(overview);
    return { book, overview, offline, saved: readListenState(await AsyncStorage.getItem(listenKey(userId, slug)).catch(() => null)) };
  }, `listen.${slug}`);

  if (!data) {
    return <Screen>{error ? <Empty title="Could not load the audio" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} /> : <ListGhost label="Loading the audio" count={7} />}</Screen>;
  }
  const { book, overview, saved } = data;
  const offline = error !== null || (fresh && data.offline);
  if (book.tracks.length === 0) {
    return (
      <Screen>
        <Empty title="No audio to play yet" text="A chapter's recording opens together with the chapter." mood="sleep" />
      </Screen>
    );
  }
  const play = (chapter?: string) => {
    feel.press();
    void player.open(userId, book, chapter);
  };
  const total = book.tracks.reduce((sum, track) => sum + track.minutes, 0);
  const { name } = splitTitle(book.title);
  // A long word, or large letters: the title goes under the picture instead of beside it.
  const under = widestWord(name) * headingSize * fontScale > Math.min(width - 2 * gutter, pageWidth) - COVER - GAP;
  const target = resumeTarget(book.tracks, saved);

  return (
    <Screen foot={active ? undefined : <Button lines={1} icon="play" label={saved ? `Resume: ${book.tracks[target.index]!.title}` : "Start listening"} onPress={() => play()} />}>
      <Stack.Screen options={{ title: "" }} />
      <View style={[styles.head, under && styles.under]}>
        <Cover url={overview.course.coverUrl} slug={slug} ratio={1} style={styles.cover} />
        <View style={[styles.words, !under && styles.grow]}>
          <T tone="heading" beside={under ? 0 : COVER + GAP}>
            {name}
          </T>
          <T tone="small">
            {book.tracks.length} chapters, {listenLength(total)}
          </T>
        </View>
      </View>
      {offline ? <Notice>No connection to Edorax. Chapters on your phone still play.</Notice> : null}
      <DownloadBox overview={overview} offline={offline} />
      <Rows>
        {book.tracks.map((track, index) => {
          const state = saved?.tracks[track.chapter];
          const on = track.chapter === active;
          const from = resumeAt(state);
          const opensModule = track.module !== book.tracks[index - 1]?.module;
          return (
            <Fragment key={track.chapter}>
              {opensModule ? (
                <T tone="label" role="heading" style={[styles.module, index > 0 && styles.divided]}>
                  {track.module}
                </T>
              ) : null}
              <Pressable
                role="button"
                aria-label={`Play ${track.title}`}
                onPress={() => play(track.chapter)}
                style={({ pressed }) => [styles.track, styles.divided, on && styles.on, pressed && { backgroundColor: color.cobaltSoft }]}
              >
                <Icon name={on ? "volume-high" : state?.done ? "checkmark-circle" : "play-circle-outline"} size={24} color={color.cobalt} />
                <View style={styles.grow}>
                  <T tone="label">{track.title}</T>
                  <T tone="small">{on ? (playing ? "Playing now" : "Paused") : from > 0 ? `${listenLength(track.minutes)}, stopped at ${clock(from)}` : listenLength(track.minutes)}</T>
                </View>
              </Pressable>
            </Fragment>
          );
        })}
      </Rows>
    </Screen>
  );
}

const COVER = 112;
const GAP = 16;

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: GAP },
  under: { flexDirection: "column", alignItems: "flex-start" },
  cover: { width: COVER },
  words: { gap: 6 },
  grow: { flex: 1 },
  track: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: touch + 12, paddingHorizontal: gutter, paddingVertical: 10 },
  module: { paddingHorizontal: gutter, paddingTop: 18, paddingBottom: 10, fontFamily: font.bold, backgroundColor: color.paper },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
  on: { backgroundColor: color.cobaltSoft },
});
