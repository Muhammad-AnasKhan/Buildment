import { useState } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { WEB_URL } from "@/lib/config";
import { Dot } from "./dot";
import { color } from "./theme";

const GROUNDS = [color.cobalt, color.ink, color.cobaltSoft] as const;

/** A course's picture. Decorative: the title is always written next to it. `wide` runs to the edges of the phone. */
export function Cover({ url, slug, ratio = 16 / 9, wide, style }: { url: string | null; slug: string; ratio?: number; wide?: boolean; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const ground = GROUNDS[[...slug].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % GROUNDS.length];
  const picture = url && failed !== url ? url : null;
  return (
    <View aria-hidden onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.frame, { aspectRatio: ratio, backgroundColor: picture ? color.cobaltSoft : ground }, !wide && styles.edge, style]}>
      {picture ? (
        <Image source={{ uri: picture.startsWith("/") ? `${WEB_URL}${picture}` : picture }} resizeMode="cover" onError={() => setFailed(picture)} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.dot}>
          <Dot size={Math.round((width / ratio) * 0.8)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden" },
  // Many covers have a paper ground, so a small one needs an edge to be seen as a picture.
  edge: { borderWidth: 1, borderColor: color.line },
  dot: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
});
