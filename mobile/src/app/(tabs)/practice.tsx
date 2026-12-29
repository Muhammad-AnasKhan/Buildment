import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { GameArt, InterviewArt } from "@/components/art";
import { ListGhost } from "@/components/ghosts";
import { Icon, type IconName } from "@/components/icon";
import { Press } from "@/components/motion";
import { Screen } from "@/components/screen";
import { color, gutter } from "@/components/theme";
import { Button, Notice, Row, Rows, Section, Stale, T } from "@/components/ui";
import { hrefFor } from "@/lib/open";
import { GAMES, gameState, INTERVIEWS, interviewPath, pastCalls, puzzlePath, reportPath, TUTOR_MODES, tutorPath } from "@/lib/practice";
import { dayOf } from "@/lib/progress";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

const open = (path: string) => router.push(hrefFor({ kind: "activity", path }));
const go = <Icon name="chevron-forward" size={18} color={color.muted} />;
const MODE_ICONS: Record<(typeof TUTOR_MODES)[number]["id"], IconName> = { "learn-new": "bulb", scenario: "flame", exercise: "code-slash", recall: "albums" };

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

async function practice() {
  const [{ games }, calls] = await Promise.all([api.games(), api.voiceSessions().then(({ sessions }) => pastCalls(sessions), () => [])]);
  return { games, calls, day: dayOf(new Date()) };
}

export default function PracticeScreen() {
  const { data, error, busy, fresh, reload } = useLoad(practice, "practice");
  // Yesterday's times, kept on the phone, are not today's.
  const old = !fresh && data?.day !== dayOf(new Date());
  const games = (data?.games ?? []).map((game) => (old ? { ...game, you: null } : game));
  const calls = data?.calls.slice(0, 5) ?? [];

  return (
    <Screen inTabs onRefresh={reload}>
      <T tone="display">Practice</T>

      {data ? <Stale error={error} onRetry={reload} /> : error ? (
        <View style={styles.problem}>
          <Notice tone="error">{error}</Notice>
          <Button kind="quiet" label="Try again" busy={busy} onPress={reload} />
        </View>
      ) : (
        <ListGhost label="Loading today's puzzles" count={3} />
      )}

      {games.length > 0 ? (
        <Section title="Today's puzzles">
          <Rows>
            {games.map((game, index) => {
              const { solved, words } = gameState(game);
              const streak = game.you?.streak.count ?? 0;
              return (
                <Row
                  key={game.gameId}
                  front={<GameArt id={game.gameId} size={64} />}
                  title={GAMES[game.gameId].name}
                  text={
                    <>
                      <T tone="small">{GAMES[game.gameId].tagline}</T>
                      <T tone="small" style={{ color: solved ? color.ok : color.cobalt }}>
                        {words}
                        {streak > 1 ? `, ${streak} days in a row` : ""}
                      </T>
                    </>
                  }
                  end={solved ? <Icon name="checkmark-circle" size={24} color={color.ok} /> : go}
                  last={index === games.length - 1}
                  onPress={() => open(puzzlePath(game.gameId))}
                />
              );
            })}
          </Rows>
        </Section>
      ) : null}

      <Section title="Mock interviews" link="Any other role" onLink={() => open(interviewPath())}>
        <T style={styles.intro}>Answer out loud. You get written feedback at the end.</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shelf} contentContainerStyle={styles.shelfRow}>
          {INTERVIEWS.map((item) => (
            <Press key={item.id} role="link" onPress={() => open(interviewPath(item.id))} style={styles.interview}>
              <InterviewArt art={item.art} tone={item.tone} width={196} />
              <T tone="label">{item.label}</T>
            </Press>
          ))}
        </ScrollView>
      </Section>

      <Section title="On-call tutors">
        <T style={styles.intro}>Talk a topic through, or type if you can't speak.</T>
        <Rows>
          {TUTOR_MODES.map((mode, index) => (
            <Row
              key={mode.id}
              front={
                <View style={[styles.mode, index % 2 === 1 && { backgroundColor: color.marker }]}>
                  <Icon name={MODE_ICONS[mode.id]} size={22} color={index % 2 === 1 ? color.ink : "#FFFFFF"} />
                </View>
              }
              title={mode.title}
              text={mode.text}
              end={go}
              last={index === TUTOR_MODES.length - 1}
              onPress={() => open(tutorPath(mode.id))}
            />
          ))}
        </Rows>
      </Section>

      {calls.length > 0 ? (
        <Section title="Your reports">
          <Rows>
            {calls.map((call, index) => (
              <Row key={call.id} title={call.title} text={call.summary ? day(call.startedAt) : `${day(call.startedAt)}, left early`} end={go} last={index === calls.length - 1} onPress={() => open(reportPath(call))} />
            ))}
          </Rows>
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  problem: { gap: 12 },
  intro: { color: color.muted, marginTop: -8 },
  shelf: { marginHorizontal: -gutter },
  shelfRow: { gap: 14, paddingHorizontal: gutter },
  interview: { width: 196, gap: 8 },
  mode: { width: 44, height: 44, borderRadius: 3, alignItems: "center", justifyContent: "center", backgroundColor: color.cobalt },
});
