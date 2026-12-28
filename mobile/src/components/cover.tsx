import { useState } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { WEB_URL } from "@/lib/config";
import { Dot } from "./dot";
import { color } from "./theme";

const GROUNDS = [color.cobalt, color.ink, color.cobaltSoft] as const;

/** A course's picture. Decorative: the title is always written next to it. */
export function Cover({ url, slug, ratio = 16 / 9, style }: { url: string | null; slug: string; ratio?: number; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const ground = GROUNDS[[...slug].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % GROUNDS.length];
  return (
    <View aria-hidden onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.frame, { aspectRatio: ratio, backgroundColor: ground }, style]}>
      {url && failed !== url ? (
        <Image source={{ uri: url.startsWith("/") ? `${WEB_URL}${url}` : url }} resizeMode="cover" onError={() => setFailed(url)} style={StyleSheet.absoluteFill} />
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
  dot: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
});
