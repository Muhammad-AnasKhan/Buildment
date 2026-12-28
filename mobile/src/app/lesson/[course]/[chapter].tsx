import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { Icon } from "@/components/icon";
import { LessonPage } from "@/components/lesson-page";
import { MiniPlayer } from "@/components/mini-player";
import { PageSkeleton } from "@/components/page-skeleton";
import { color } from "@/components/theme";
import { Button, Empty, T } from "@/components/ui";
import { isMissingRoute } from "@/lib/api";
import { WEB_URL } from "@/lib/config";
import { handoffUrl, lessonPath, placeFor, type LinkDecision } from "@/lib/links";
import { listenLength } from "@/lib/listening";
import { hrefFor } from "@/lib/open";
import type { Book } from "@/lib/player-store";
import { bookFor } from "@/state/books";
import { player, usePlayer } from "@/state/player";
import { api, useSession } from "@/state/session";

/** The page's address, signed in to this app's session. */
async function lessonAddress(course: string, chapter: string): Promise<string> {
  try {
    return handoffUrl(WEB_URL, (await api.webHandoff()).code, lessonPath(course, chapter));
  } catch (error) {
    // The website may not have the one-time code yet. Signing in also left the phone a cookie for the
    // website, so try with that.
    if (isMissingRoute(error)) return `${WEB_URL}${lessonPath(course, chapter)}`;
    throw error;
  }
}

export default function LessonScreen() {
  const params = useLocalSearchParams<{ course: string; chapter: string }>();
  const { course } = params;
  const [page, setPage] = useState<{ url: string; turn: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [chapter, setChapter] = useState(params.chapter);
  const turn = useRef(0);
  const signInTries = useRef(0);

  const open = useCallback(async (slug: string) => {
    const mine = ++turn.current;
    setProblem(null);
    try {
      const url = await lessonAddress(course, slug);
      if (mine === turn.current) setPage({ url, turn: mine });
    } catch (error) {
      if (mine === turn.current) setProblem(error instanceof Error ? error.message : "Something went wrong.");
    }
  }, [course]);

  useEffect(() => {
    signInTries.current = 0;
    setChapter(params.chapter);
    void open(params.chapter);
    return () => void turn.current++;
  }, [open, params.chapter]);

  function leave(decision: Exclude<LinkDecision, { action: "stay" }>) {
    if (decision.action === "go") return router.dismissTo(hrefFor(decision.place));
    if (decision.action === "browser") return void WebBrowser.openBrowserAsync(decision.url).catch(() => undefined);
    if (decision.action === "sign-in") {
      // The one-time code ran out, for example on a slow connection. One fresh code is worth trying.
      if (signInTries.current++ === 0) return void open(chapter);
      setProblem("The lesson could not sign you in. Sign out in the You tab, then sign in again.");
    }
    // "refuse": the page wanted to go somewhere this app does not show, so it stays where it is.
  }

  function moved(href: string) {
    const place = placeFor(href, WEB_URL);
    if (place?.kind === "lesson" && place.course === course) setChapter(place.chapter);
  }

  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right", "bottom"]}>
      {problem ? (
        <Empty
          title="Could not open this lesson"
          text={problem}
          mood="sleep"
          action={
            <>
              <Button label="Try again" onPress={() => void open(chapter)} />
              <Button kind="quiet" label="Back to the course" onPress={() => router.dismissTo(hrefFor({ kind: "course", course }))} />
            </>
          }
        />
      ) : page ? (
        <LessonPage
          key={page.turn}
          url={page.url}
          title="Lesson"
          onLeave={leave}
          onPage={moved}
          onSound={() => {
            const now = player.get();
            if (now.playing || now.waiting) player.toggle();
          }}
          onFailed={() => setProblem("Check your connection and try again.")}
        />
      ) : (
        <PageSkeleton frame="lesson" />
      )}
      <ListenBar course={course} chapter={chapter} />
      <NowPlaying course={course} chapter={chapter} />
    </SafeAreaView>
  );
}

/** The small player, unless it holds another chapter that is paused: then this chapter's own offer is enough. */
function NowPlaying({ course, chapter }: { course: string; chapter: string }) {
  const { book, index, playing, waiting } = usePlayer();
  const here = book?.course === course && book.tracks[index]?.chapter === chapter;
  return here || playing || waiting ? <MiniPlayer /> : null;
}

/** Offers this chapter's recording, until it is the one in the player below. */
function ListenBar({ course, chapter }: { course: string; chapter: string }) {
  const now = useSession();
  const { book: playingBook, index } = usePlayer();
  const [book, setBook] = useState<Book | null>(null);
  useEffect(() => {
    let here = true;
    void api.course(course).then(bookFor).then((found) => here && setBook(found), () => undefined);
    return () => void (here = false);
  }, [course]);

  const track = book?.tracks.find((item) => item.chapter === chapter);
  const already = playingBook?.course === course && playingBook.tracks[index]?.chapter === chapter;
  if (!book || !track || already || now.status !== "signed-in") return null;
  return (
    <Pressable role="button" onPress={() => void player.open(now.user.id, book, chapter)} style={({ pressed }) => [styles.listen, pressed && { backgroundColor: color.cobaltSoft }]}>
      <Icon name="play-circle" size={24} color={color.cobalt} />
      <T tone="label" style={{ color: color.cobalt }}>
        Listen instead, {listenLength(track.minutes)}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.card },
  listen: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 52, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.card },
});
