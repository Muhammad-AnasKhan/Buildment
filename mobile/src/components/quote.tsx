import { StyleSheet } from "react-native";
import type { Highlight } from "@/lib/api-types";
import { font } from "./theme";
import { T } from "./ui";

const PENS: Record<Highlight["color"], string> = { YELLOW: "#FFE9A8", GREEN: "#CDEFD9", BLUE: "#D3DAFF", PINK: "#FFD9E4" };

/** Words a learner marked, in the pen they used. */
export function Quote({ highlight, lines }: { highlight: Pick<Highlight, "color" | "quote">; lines?: number }) {
  return (
    <T numberOfLines={lines} style={styles.quote}>
      <T style={[styles.quote, { backgroundColor: PENS[highlight.color] }]}>{highlight.quote}</T>
    </T>
  );
}

const styles = StyleSheet.create({ quote: { fontFamily: font.medium, fontSize: 17, lineHeight: 27 } });
