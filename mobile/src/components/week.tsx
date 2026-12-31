import { StyleSheet, View } from "react-native";
import { studied, weekday } from "@/lib/progress";
import { Level } from "./cable";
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
          const live = (other: number) => (days[other] ? spent > 0 && days[other].seconds > 0 : null);
          return (
            <View key={day} role="img" aria-label={`${today ? "Today" : name}: ${spent > 0 ? "studied" : "no study yet"}`} style={styles.day}>
              <Level before={live(index - 1)} after={live(index + 1)} height={40}>
                {spent > 0 ? <Dot size={40} mood={today ? "wave" : "happy"} /> : <View style={[styles.rest, today && styles.today]} />}
              </Level>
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
  words: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  days: { flexDirection: "row", marginHorizontal: -6 },
  day: { flex: 1, alignItems: "center", gap: 4 },
  rest: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: color.wire, backgroundColor: color.paper },
  today: { width: 24, height: 24, borderRadius: 12, borderColor: color.cobalt },
  now: { color: color.ink, fontFamily: font.bold },
});
