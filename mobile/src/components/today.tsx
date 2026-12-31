import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import type { Game } from "@/lib/api-types";
import { hrefFor } from "@/lib/open";
import { puzzlePath } from "@/lib/practice";
import { todaySteps } from "@/lib/today";
import { GameArt } from "./art";
import { Level } from "./cable";
import { LiveDot } from "./dot";
import { Icon } from "./icon";
import { Press } from "./motion";
import { color, font } from "./theme";
import { Section, T } from "./ui";

const ART = 60;

/** What today still holds, as stops on one cable. It fills in as they get done. */
export function Today({ week, games, onStudy }: { week: readonly { seconds: number }[]; games: readonly Game[]; onStudy: (() => void) | null }) {
  const steps = todaySteps(week, games);
  const done = steps.filter((step) => step.done).length;
  const all = done === steps.length;
  return (
    <Section title="Today" note={all ? undefined : `${done} of ${steps.length} done`}>
      <View style={styles.row}>
        {steps.map((step, index) => {
          const { id, label, words } = step;
          const live = (other: number) => (steps[other] ? step.done && steps[other].done : null);
          return (
            <Press
              key={id}
              role="link"
              aria-label={`${label}. ${step.done ? "Done" : words}`}
              disabled={id === "study" && !onStudy}
              outer={styles.grow}
              style={styles.step}
              onPress={() => (id === "study" ? onStudy?.() : router.push(hrefFor({ kind: "activity", path: puzzlePath(id) })))}
            >
              <Level before={live(index - 1)} after={live(index + 1)} height={ART}>
                {id === "study" ? (
                  <View style={styles.book}>
                    <Icon name="book" size={28} color="#FFFFFF" />
                  </View>
                ) : (
                  <GameArt id={id} size={ART} />
                )}
                {step.done ? (
                  <View style={styles.tick}>
                    <Icon name="checkmark" size={14} color="#FFFFFF" />
                  </View>
                ) : null}
              </Level>
              <View style={styles.words}>
                <T numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.label}>
                  {label}
                </T>
                <T numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.state, step.done && { color: color.ok }]}>
                  {words}
                </T>
              </View>
            </Press>
          );
        })}
      </View>
      {all ? (
        <View style={styles.all}>
          <LiveDot size={52} mood="wave" />
          <T tone="label" style={styles.grow}>
            That is everything for today. New puzzles come tomorrow.
          </T>
        </View>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  grow: { flex: 1 },
  step: { alignItems: "center", gap: 8 },
  book: { width: ART, height: ART, borderRadius: 3, alignItems: "center", justifyContent: "center", backgroundColor: color.ink },
  tick: { position: "absolute", top: -8, right: -8, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.paper, backgroundColor: color.ok, alignItems: "center", justifyContent: "center" },
  words: { alignItems: "center" },
  label: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: color.ink },
  state: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted },
  all: { flexDirection: "row", alignItems: "center", gap: 14 },
});
