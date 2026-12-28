import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { color } from "./theme";

/** True when the phone is set to reduce motion. Then things change at once instead of moving. */
export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let here = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => here && setStill(on), () => undefined);
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => {
      here = false;
      listener.remove();
    };
  }, []);
  return still;
}

/** Something to touch. It gives a little under the finger, so the touch is felt before anything opens. */
export function Press({ children, style, outer, ...props }: Omit<PressableProps, "children" | "style"> & { children: ReactNode; style?: StyleProp<ViewStyle>; outer?: StyleProp<ViewStyle> }) {
  const size = useRef(new Animated.Value(1)).current;
  const still = useStill();
  const to = (toValue: number) => {
    if (!still) Animated.spring(size, { toValue, useNativeDriver: true, speed: 40, bounciness: toValue === 1 ? 8 : 0 }).start();
  };
  return (
    <Pressable {...props} onPressIn={() => to(0.965)} onPressOut={() => to(1)} style={outer}>
      <Animated.View style={[style, { transform: [{ scale: size }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** A bar that grows from where it was. It never runs from zero just because a page opened. */
export function Fill({ percent, ground, fill, height = 6 }: { percent: number; ground: string; fill: string; height?: number }) {
  const value = Math.max(0, Math.min(100, percent));
  const width = useRef(new Animated.Value(value)).current;
  const still = useStill();
  useEffect(() => {
    const move = Animated.timing(width, { toValue: value, duration: still ? 0 : 500, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [value, still, width]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: ground, overflow: "hidden" }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: fill, width: width.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }) }} />
    </View>
  );
}

/** The shape of a page while its first answer is on the way. Shown only if that takes a moment. */
export function Ghosts({ label, children }: { label: string; children: ReactNode }) {
  const shade = useRef(new Animated.Value(0)).current;
  const still = useStill();
  useEffect(() => {
    const step = (toValue: number, duration: number) => Animated.timing(shade, { toValue, duration, useNativeDriver: true });
    const move = Animated.sequence([
      Animated.delay(200),
      step(1, 200),
      ...(still ? [] : [Animated.loop(Animated.sequence([step(0.5, 800), step(1, 800)]))]),
    ]);
    move.start();
    return () => move.stop();
  }, [shade, still]);
  return (
    <Animated.View role="status" aria-label={label} style={[styles.ghosts, { opacity: shade }]}>
      {children}
    </Animated.View>
  );
}

export function Ghost({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.ghost, style]} />;
}

const styles = StyleSheet.create({
  ghosts: { gap: 20 },
  ghost: { height: 16, borderRadius: 3, backgroundColor: color.line },
});
