import { StyleSheet, View } from "react-native";
import { Ghost, Ghosts } from "./motion";
import { gutter } from "./theme";

// The shapes of pages that are still on their way.

const Lines = ({ count }: { count: number }) =>
  Array.from({ length: count }, (_, index) => (
    <View key={index} style={styles.row}>
      <Ghost style={styles.thumb} />
      <View style={styles.words}>
        <Ghost style={{ width: index % 2 ? "72%" : "86%" }} />
        <Ghost style={styles.short} />
      </View>
    </View>
  ));

/** A picture, a title and rows: the Learn tab and a course. */
export function CourseGhost({ label }: { label: string }) {
  return (
    <Ghosts label={label}>
      <Ghost style={styles.cover} />
      <Ghost style={styles.title} />
      <Ghost style={[styles.title, { width: "56%", marginTop: -8 }]} />
      <Ghost style={{ height: 6 }} />
      <Lines count={3} />
    </Ghosts>
  );
}

export function ListGhost({ label, count = 5 }: { label: string; count?: number }) {
  return (
    <Ghosts label={label}>
      <Lines count={count} />
    </Ghosts>
  );
}

/** Covers side by side: the Listen tab. */
export function GridGhost({ label }: { label: string }) {
  return (
    <Ghosts label={label}>
      <View style={styles.grid}>
        {[0, 1, 2, 3].map((index) => (
          <View key={index} style={styles.tile}>
            <Ghost style={styles.square} />
            <Ghost style={{ width: "80%" }} />
          </View>
        ))}
      </View>
    </Ghosts>
  );
}

const styles = StyleSheet.create({
  cover: { height: undefined, aspectRatio: 16 / 9, marginHorizontal: -gutter, borderRadius: 0 },
  title: { height: 28, width: "84%" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56 },
  thumb: { width: 56, height: 56 },
  words: { flex: 1, gap: 10 },
  short: { width: "40%", height: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 24 },
  tile: { width: "47.5%", gap: 10 },
  square: { height: undefined, aspectRatio: 1 },
});
