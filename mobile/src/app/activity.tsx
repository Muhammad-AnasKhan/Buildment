import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { AboveKeyboard } from "@/components/keyboard";
import { LessonPage } from "@/components/lesson-page";
import { PageSkeleton } from "@/components/page-skeleton";
import { color } from "@/components/theme";
import { Button, Empty } from "@/components/ui";
import { isMissingRoute } from "@/lib/api";
import type { Game } from "@/lib/api-types";
import { WEB_URL } from "@/lib/config";
import { handoffUrl, placeFor, type LinkDecision } from "@/lib/links";
import { hrefFor } from "@/lib/open";
import { PROBLEM_WORDS } from "@/lib/page-problem";
import { GAMES } from "@/lib/practice";
import { player } from "@/state/player";
import { api, useSession } from "@/state/session";

const quiet = () => {
  const now = player.get();
  if (now.playing || now.waiting) player.toggle();
};

function titleFor(path: string): string {
  const [, area, id] = path.split(/[/?]/);
  if (area === "puzzles") return GAMES[id as Game["gameId"]]?.name ?? "Puzzle";
  return area === "mock-interviews" ? "Mock interview" : "Tutor";
}

/** A puzzle, a mock interview or a call with a tutor. The website runs it, inside the app. */
export default function ActivityScreen() {
  const { path = "" } = useLocalSearchParams<{ path: string }>();
  const allowed = placeFor(path, WEB_URL)?.kind === "activity";
  const now = useSession();
  const [page, setPage] = useState<{ url: string; turn: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const turn = useRef(0);

  const open = useCallback(async () => {
    const mine = ++turn.current;
    setProblem(null);
    setPage(null);
    let url = `${WEB_URL}${path}`;
    try {
      url = handoffUrl(WEB_URL, (await api.webHandoff()).code, path);
    } catch (error) {
      if (mine === turn.current && !isMissingRoute(error)) return setProblem(error instanceof Error ? error.message : "Something went wrong.");
    }
    if (mine === turn.current) setPage({ url, turn: mine });
  }, [path]);

  useEffect(() => {
    if (allowed) void open();
    return () => void turn.current++;
  }, [allowed, open]);
  // The learner is about to talk, so nothing else should.
  useEffect(() => {
    if (!path.startsWith("/puzzles")) quiet();
  }, [path]);

  function leave(decision: Exclude<LinkDecision, { action: "stay" }>) {
    if (decision.action === "go") return router.dismissTo(hrefFor(decision.place));
    if (decision.action === "browser") return void WebBrowser.openBrowserAsync(decision.url).catch(() => undefined);
    if (decision.action === "sign-in") setProblem(NOT_SIGNED_IN);
  }

  return (
    <SafeAreaView style={styles.page} edges={["left", "right", "bottom"]}>
      <Stack.Screen options={{ title: titleFor(path) }} />
      <AboveKeyboard>
        {problem || !allowed ? (
          <Empty title="Could not open this page" text={problem ?? "This link is not part of the app."} mood="sleep" action={allowed ? <Button label="Try again" onPress={() => void open()} /> : <Button label="Close" onPress={() => router.back()} />} />
        ) : page ? (
          <LessonPage
            key={page.turn}
            url={page.url}
            title={titleFor(path)}
            frame="activity"
            onLeave={leave}
            onPage={() => undefined}
            onSound={quiet}
            onFailed={(why) => setProblem(PROBLEM_WORDS[why])}
            onAccount={(id) => {
              if (now.status === "signed-in" && id !== now.user.id) setProblem(NOT_SIGNED_IN);
            }}
            // Signing in also left the phone a cookie for the website, so the page itself may still open signed in.
            onHandoffRefused={() => setPage({ url: `${WEB_URL}${path}`, turn: ++turn.current })}
          />
        ) : (
          <PageSkeleton frame="activity" />
        )}
      </AboveKeyboard>
    </SafeAreaView>
  );
}

const NOT_SIGNED_IN = "It could not sign you in, so nothing you do here would be saved. Sign out in the You tab, sign in again, then come back.";

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.paper } });
