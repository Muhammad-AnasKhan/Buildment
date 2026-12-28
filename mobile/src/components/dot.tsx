import Svg, { Circle, Path } from "react-native-svg";

// Dot, the Edorax mascot. The drawings match frontend/public/brand/dot.
const INK = "#0A0F2C";
const line = { stroke: INK, strokeWidth: 3.5, strokeLinecap: "round" as const, fill: "none" };

export function Dot({ mood = "happy", size = 96 }: { mood?: "happy" | "wave" | "sleep"; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Path d={mood === "wave" ? "M17 58 L8 72 M83 58 L92 34" : "M17 58 L8 72 M83 58 L92 72"} stroke="#FFC933" strokeWidth={7} strokeLinecap="round" fill="none" />
      <Circle cx={38} cy={92} r={6} fill="#2434E0" />
      <Circle cx={62} cy={92} r={6} fill="#2434E0" />
      <Circle cx={50} cy={56} r={34} fill="#FFC933" />
      {mood === "sleep" ? (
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
