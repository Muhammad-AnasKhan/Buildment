import { useState } from "react";
import { Image, PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { WEB_URL } from "@/lib/config";
import { pictureFor, pixelsFor } from "@/lib/pictures";
import { Dot } from "./dot";
import { color } from "./theme";

const GROUNDS = [color.cobalt, color.ink, color.cobaltSoft] as const;

/** A course's picture. Decorative: the title is always written next to it. `wide` runs to the edges of the phone. */
export function Cover({ url, slug, ratio = 16 / 9, wide, style }: { url: string | null; slug: string; ratio?: number; wide?: boolean; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  // Without its small copy a picture is tried once more at full size, and then Dot takes its place.
  const [failed, setFailed] = useState<{ url: string; times: number } | null>(null);
  const ground = GROUNDS[[...slug].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % GROUNDS.length];
  const times = url && failed?.url === url ? failed.times : 0;
  const picture = url && times < 2 ? url : null;
  return (
    <View aria-hidden onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.frame, { aspectRatio: ratio, backgroundColor: picture ? color.cobaltSoft : ground }, !wide && styles.edge, style]}>
      {picture ? (
        width > 0 ? (
          <Image
            source={{ uri: pictureFor(picture, times === 0 ? pixelsFor(width, ratio, PixelRatio.get()) : Infinity, WEB_URL) }}
            resizeMode="cover"
            onError={() => setFailed({ url: picture, times: times + 1 })}
            style={StyleSheet.absoluteFill}
          />
        ) : null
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
