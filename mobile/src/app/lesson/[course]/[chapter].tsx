import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { Icon } from "@/components/icon";
import { COVERS, useKeyboard } from "@/components/keyboard";
import { LessonPage } from "@/components/lesson-page";
import { MiniPlayer } from "@/components/mini-player";
import { PageSkeleton } from "@/components/page-skeleton";
import { SavedLesson } from "@/components/saved-lesson";
import { color, gutter } from "@/components/theme";
import { Button, Empty, Link, T } from "@/components/ui";
import { isMissingRoute } from "@/lib/api";
import { WEB_URL } from "@/lib/config";
import { orSaved } from "@/lib/downloads";
import { lessonPage } from "@/lib/lesson-text";
import { decideLink, handoffUrl, lessonPath, placeFor, type LinkDecision } from "@/lib/links";
import { listenLength } from "@/lib/listening";
import { hrefFor } from "@/lib/open";
import { PROBLEM_WORDS, type PageProblem } from "@/lib/page-problem";
import type { Book, PlayerState } from "@/lib/player-store";
import { bookFor, courseFor } from "@/state/books";
import { downloads } from "@/state/downloads";
import { feel } from "@/state/feel";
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
  const [copy, setCopy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [chapter, setChapter] = useState(params.chapter);
  const turn = useRef(0);
  const keyboard = useKeyboard();
  const typing = COVERS && keyboard > 0;
  const signInTries = useRef(0);

  const open = useCallback(async (slug: string) => {
    const mine = ++turn.current;
    setProblem(null);
    setPage(null);
    setCopy(null);
    try {
      const saved = await downloads.lesson(course, slug).catch(() => null);
      const { data } = await orSaved<{ url?: string; saved?: string }>(lessonAddress(course, slug).then((url) => ({ url })), () => (saved === null ? null : { saved }));
      if (mine !== turn.current) return;
      if (data.url) setPage({ url: data.url, turn: mine });
      else setCopy(data.saved!);
    } catch (error) {
      if (mine === turn.current) setProblem(error instanceof Error ? error.message : "Something went wrong.");
    }
  }, [course]);

  /** The website's page did not load. The phone's copy, if there is one, is better than an error. */
  async function pageFailed(why: PageProblem) {
    // A lesson that is gone is a clear answer, so an old copy does not hide it.
    if (why === "missing") return setProblem(PROBLEM_WORDS.missing);
    const mine = turn.current;
    const saved = await downloads.lesson(course, chapter).catch(() => null);
    if (mine !== turn.current) return;
    if (saved === null) return setProblem(PROBLEM_WORDS[why]);
    setPage(null);
    setCopy(saved);
  }

  function show(slug: string) {
    setChapter(slug);
    void open(slug);
  }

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
          onFailed={(why) => void pageFailed(why)}
        />
      ) : copy !== null ? (
        <Saved
          course={course}
          chapter={chapter}
          source={copy}
          onChapter={show}
          onLink={(href) => {
            const place = placeFor(href, WEB_URL);
            if (place?.kind === "lesson" && place.course === course) return show(place.chapter);
            const decision = decideLink(href, WEB_URL);
            if (decision.action === "stay") return place ? router.push(hrefFor(place)) : undefined;
            leave(decision);
          }}
        />
      ) : (
        // It fills the box it is in, and would run under the clock without one of its own.
        <View style={styles.grow}>
          <PageSkeleton frame="lesson" />
        </View>
      )}
      {typing ? (
        <View style={{ height: keyboard }} />
      ) : (
        <>
          <ListenBar course={course} chapter={chapter} />
          <NowPlaying course={course} chapter={chapter} />
        </>
      )}
    </SafeAreaView>
  );
}

/** The phone's own copy of a lesson, with the way to its neighbours. */
function Saved({ course, chapter, source, onChapter, onLink }: { course: string; chapter: string; source: string; onChapter: (slug: string) => void; onLink: (href: string) => void }) {
  const chapters = (downloads.overview(course)?.syllabus?.modules ?? []).flatMap((module) => module.chapters);
  const at = chapters.findIndex((item) => item.slug === chapter);
  const title = chapters[at]?.title ?? "Lesson";
  const html = useMemo(() => lessonPage(title, source), [title, source]);
  const next = chapters[at + 1];
  return (
    <>
      <View style={styles.copy}>
        <Pressable role="button" aria-label="Back to the course" hitSlop={12} onPress={() => router.dismissTo(hrefFor({ kind: "course", course }))}>
          <Icon name="chevron-back" size={24} color={color.ink} />
        </Pressable>
        <View style={styles.grow}>
          <T tone="label">Saved copy</T>
          <T tone="small">Reading it here does not mark it as done.</T>
        </View>
        <Link label="Go online" onPress={() => onChapter(chapter)} />
      </View>
      <SavedLesson title={title} html={html} onLink={onLink} />
      {next && !next.locked ? <Button kind="quiet" lines={1} style={styles.next} label={`Next: ${next.title}`} onPress={() => onChapter(next.slug)} /> : null}
    </>
  );
}

const holds = (now: PlayerState, course: string, chapter: string) => now.book?.course === course && now.book.tracks[now.index]?.chapter === chapter;

/** The small player, unless it holds another chapter that is paused: then this chapter's own offer is enough. */
function NowPlaying({ course, chapter }: { course: string; chapter: string }) {
  const shows = usePlayer((now) => now.playing || now.waiting || holds(now, course, chapter));
  return shows ? <MiniPlayer /> : null;
}

/** Offers this chapter's recording, until it is the one in the player below. */
function ListenBar({ course, chapter }: { course: string; chapter: string }) {
  const now = useSession();
  const already = usePlayer((state) => holds(state, course, chapter));
  const [book, setBook] = useState<Book | null>(null);
  useEffect(() => {
    let here = true;
    void courseFor(course).then(({ data }) => bookFor(data)).then((found) => here && setBook(found), () => undefined);
    return () => void (here = false);
  }, [course]);

  const track = book?.tracks.find((item) => item.chapter === chapter);
  if (!book || !track || already || now.status !== "signed-in") return null;
  return (
    <Pressable role="button" onPress={() => (feel.press(), void player.open(now.user.id, book, chapter))} style={({ pressed }) => [styles.listen, pressed && { backgroundColor: color.cobaltSoft }]}>
      <Icon name="play-circle" size={24} color={color.cobalt} />
      <T tone="label" style={{ color: color.cobalt }}>
        Listen instead, {listenLength(track.minutes)}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.card },
  copy: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: gutter, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.line, backgroundColor: color.paper },
  grow: { flex: 1 },
  next: { margin: 12 },
  listen: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 52, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.card },
});
