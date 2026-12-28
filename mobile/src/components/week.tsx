import { StyleSheet, View } from "react-native";
import { studied, weekday } from "@/lib/progress";
import { Dot } from "./dot";
import { color, font } from "./theme";
import { T } from "./ui";

/** The last seven days. Dot shows up on every day with study time in it. */
export function Week({ days, streak, seconds }: { days: readonly { day: string; seconds: number }[]; streak: number; seconds: number }) {
  return (
    <View style={styles.box}>
      <View style={styles.words}>
        <T tone="title">{streak === 0 ? "Your week" : streak === 1 ? "1 day in a row" : `${streak} days in a row`}</T>
        <T tone="small">{studied(seconds)} in 7 days</T>
      </View>
      <View style={styles.days}>
        {days.map(({ day, seconds: spent }, index) => {
          const { letter, name } = weekday(day);
          const today = index === days.length - 1;
          return (
            <View key={day} role="img" aria-label={`${today ? "Today" : name}: ${spent > 0 ? "studied" : "no study yet"}`} style={styles.day}>
              <View style={[styles.spot, spent <= 0 && styles.rest, spent <= 0 && today && styles.today]}>{spent > 0 ? <Dot size={40} mood={today ? "wave" : "happy"} /> : null}</View>
              <T tone="small" aria-hidden style={today ? styles.now : undefined}>
                {letter}
              </T>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  words: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  days: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 4 },
  spot: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 },
  rest: { width: 28, height: 28, margin: 6, backgroundColor: color.line },
  today: { backgroundColor: color.card, borderWidth: 2, borderColor: color.cobalt },
  now: { color: color.ink, fontFamily: font.bold },
});
