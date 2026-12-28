import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import type { Frame } from "@/lib/links";
import { Icon } from "./icon";
import { color, gutter, touch } from "./theme";

const LINES = ["96%", "88%", "93%", "61%", "0%", "91%", "97%", "72%"] as const;

/** Stands where a page will be while it opens, so the screen is never blank. */
export function PageSkeleton({ frame }: { frame: Frame }) {
  return (
    <View role="status" aria-label="Opening" style={styles.page}>
      {frame === "lesson" ? (
        <View style={styles.bar}>
          <Pressable role="button" aria-label="Back" onPress={() => router.back()} style={styles.back}>
            <Icon name="arrow-back" size={22} color={color.ink} />
          </Pressable>
          <View style={[styles.line, { width: "48%" }]} />
        </View>
      ) : null}
      <View style={styles.words}>
        <View style={[styles.line, styles.title]} />
        <View style={[styles.line, styles.title, { width: "52%", marginBottom: 20 }]} />
        {LINES.map((width, index) => (
          <View key={index} style={[styles.line, { width }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFill, backgroundColor: color.paper },
  bar: { flexDirection: "row", alignItems: "center", gap: 6, height: 57, backgroundColor: color.card, borderBottomWidth: 1, borderBottomColor: color.line },
  back: { width: touch, height: touch, alignItems: "center", justifyContent: "center" },
  words: { padding: gutter, paddingTop: 36, gap: 14 },
  line: { height: 14, borderRadius: 3, backgroundColor: color.line },
  title: { height: 28, width: "84%" },
});
