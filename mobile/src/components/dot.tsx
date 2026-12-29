import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { feel } from "@/state/feel";
import { useStill } from "./motion";

// Dot, the Edorax mascot. The drawings match frontend/public/brand/dot.
const INK = "#0A0F2C";
const line = { stroke: INK, strokeWidth: 3.5, strokeLinecap: "round" as const, fill: "none" };
type Mood = "happy" | "wave" | "sleep";

export function Dot({ mood = "happy", size = 96, blink = false }: { mood?: Mood; size?: number; blink?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Path d={mood === "wave" ? "M17 58 L8 72 M83 58 L92 34" : "M17 58 L8 72 M83 58 L92 72"} stroke="#FFC933" strokeWidth={7} strokeLinecap="round" fill="none" />
      <Circle cx={38} cy={92} r={6} fill="#2434E0" />
      <Circle cx={62} cy={92} r={6} fill="#2434E0" />
      <Circle cx={50} cy={56} r={34} fill="#FFC933" />
      {mood === "sleep" || blink ? (
        <Path d="M33 51 Q40 56 47 51 M53 51 Q60 56 67 51" {...line} />
      ) : (
        [40, 60].map((x) => (
          <Circle key={x} cx={x} cy={50} r={5.25} fill={INK} stroke="#FFFFFF" strokeWidth={3.5} />
        ))
      )}
      <Path d="M42 66 Q50 75 58 66" {...line} />
    </Svg>
  );
}

/** Dot, awake: blinks now and then, and jumps when touched or when `cheer` changes. One to a page. */
export function LiveDot({ mood = "happy", size = 96, cheer }: { mood?: Mood; size?: number; cheer?: string | number }) {
  const still = useStill();
  const [blink, setBlink] = useState(false);
  const up = useRef(new Animated.Value(0)).current;
  const before = useRef(cheer);

  useEffect(() => {
    if (still || mood === "sleep") return;
    let timer: ReturnType<typeof setTimeout>;
    const open = () => {
      setBlink(false);
      timer = setTimeout(shut, 3000 + Math.random() * 3500);
    };
    const shut = () => {
      setBlink(true);
      timer = setTimeout(open, 130);
    };
    open();
    return () => clearTimeout(timer);
  }, [still, mood]);

  const jump = () => {
    if (still) return;
    up.setValue(0);
    Animated.sequence([
      Animated.timing(up, { toValue: 1, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(up, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(up, { toValue: 0.4, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(up, { toValue: 0, duration: 110, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
  };
  const jumpNow = useRef(jump);
  jumpNow.current = jump;
  useEffect(() => {
    if (before.current === cheer) return;
    before.current = cheer;
    jumpNow.current();
  }, [cheer]);

  return (
    <Pressable
      aria-hidden
      onPress={() => {
        feel.tick();
        jump();
      }}
    >
      <Animated.View style={{ transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.28] }) }] }}>
        <Dot mood={mood} size={size} blink={blink} />
      </Animated.View>
    </Pressable>
  );
}
