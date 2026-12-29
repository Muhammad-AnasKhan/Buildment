import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import type { StopState } from "@/lib/route";
import { Icon } from "./icon";
import { color, font } from "./theme";
import { T } from "./ui";

// The cable from the course covers, used wherever something is done one after another: the chapters of a
// course, today's steps, the days of a week. Cobalt is live, grey is still to come.

/** Holds a stop with the cable above and below it. Rows that touch make one line. */
export function Upright({ above, below, children }: { above: boolean | null; below: boolean | null; children: ReactNode }) {
  return (
    <View style={styles.upright} aria-hidden>
      {above === null ? null : <View style={[styles.up, styles.top, above && styles.live]} />}
      {below === null ? null : <View style={[styles.up, styles.bottom, below && styles.live]} />}
      <View style={styles.front}>{children}</View>
    </View>
  );
}

/** The same, lying down. `before` and `after` are the halves towards the neighbours. */
export function Level({ before, after, height, children }: { before: boolean | null; after: boolean | null; height: number; children: ReactNode }) {
  const top = height / 2 - 2;
  return (
    <View style={[styles.level, { height }]}>
      {before === null ? null : <View style={[styles.flat, styles.left, { top }, before && styles.live]} />}
      {after === null ? null : <View style={[styles.flat, styles.right, { top }, after && styles.live]} />}
      <View style={styles.front}>{children}</View>
    </View>
  );
}

/** A module: a socket on the cable, with its number until it is finished. */
export function Station({ state, number }: { state: StopState; number: number }) {
  const done = state === "done";
  const begun = state === "started" || state === "here";
  return (
    <View style={[styles.station, begun && styles.begun, done && styles.done]}>
      {done ? (
        <Icon name="checkmark" size={19} color="#FFFFFF" />
      ) : state === "locked" ? (
        <Icon name="lock-closed" size={14} color={color.muted} />
      ) : (
        <T maxFontSizeMultiplier={1.2} style={[styles.number, begun && { color: color.cobalt }]}>
          {number}
        </T>
      )}
    </View>
  );
}

/** A chapter: a plug on the cable. */
export function Plug({ state }: { state: StopState }) {
  if (state === "done")
    return (
      <View style={[styles.plug, styles.done]}>
        <Icon name="checkmark" size={13} color="#FFFFFF" />
      </View>
    );
  if (state === "locked")
    return (
      <View style={styles.plug}>
        <Icon name="lock-closed" size={11} color={color.muted} />
      </View>
    );
  return <View style={[styles.plug, state === "started" && styles.begun]}>{state === "started" ? <View style={styles.half} /> : null}</View>;
}

const styles = StyleSheet.create({
  upright: { width: 40, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  up: { position: "absolute", left: 18, width: 4, height: "50%", backgroundColor: color.wire },
  top: { top: 0 },
  bottom: { bottom: 0 },
  level: { alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  flat: { position: "absolute", width: "50%", height: 4, backgroundColor: color.wire },
  left: { left: 0 },
  right: { right: 0 },
  front: { zIndex: 1 },
  live: { backgroundColor: color.cobalt },
  station: { width: 34, height: 34, borderRadius: 4, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: color.wire, backgroundColor: color.card },
  number: { fontFamily: font.bold, fontSize: 14, lineHeight: 18, color: color.muted },
  plug: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: color.wire, backgroundColor: color.card },
  half: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.cobalt },
  begun: { borderColor: color.cobalt },
  done: { backgroundColor: color.cobalt, borderColor: color.cobalt },
});
