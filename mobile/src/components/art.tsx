import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect, Text as Letter } from "react-native-svg";
import type { Game } from "@/lib/api-types";
import type { INTERVIEWS } from "@/lib/practice";
import { color, font } from "./theme";

// Small pictures for puzzles and interviews. The drawings match the website's
// (frontend/src/components/games/game-art.tsx and voice/topic-art.tsx).

const digit = { textAnchor: "middle" as const, fontFamily: font.heading };
const PIECES: [number, number, number][] = [[0, 0, 5], [2, 0, 1], [1, 1, 3], [0, 2, 6], [2, 3, 2]];

const GAME_ART: Record<Game["gameId"], ReactNode> = {
  "two-dozen": (
    <>
      {[[8, 8], [52, 8], [8, 52], [52, 52]].map(([x, y]) => (
        <Rect key={`${x}-${y}`} x={x} y={y} width={40} height={40} rx={6} fill={color.cobalt} />
      ))}
      <Circle cx={72} cy={72} r={15} fill={color.marker} />
      <Letter x={72} y={77.5} fontSize={14} fill={color.ink} {...digit}>
        24
      </Letter>
    </>
  ),
  "sudoku-six": (
    <>
      <Rect x={8} y={8} width={84} height={84} fill={color.cobalt} />
      <Rect x={36} y={50} width={28} height={21} fill={color.marker} />
      {PIECES.map(([column, row, n]) => (
        <Letter key={`${column}-${row}`} x={22 + column * 28} y={24 + row * 21} fontSize={14} fill="#FFFFFF" {...digit}>
          {n}
        </Letter>
      ))}
      <Path d="M36 8V92M64 8V92M8 29H92M8 71H92" strokeWidth={1.5} stroke="#FFFFFF" strokeOpacity={0.5} />
      <Path d="M8 50H92" strokeWidth={4} stroke="#FFFFFF" />
    </>
  ),
  "cable-run": (
    <>
      <Rect x={8} y={8} width={84} height={84} fill={color.cobaltSoft} />
      <Path d="M36 8V92M64 8V92M8 36H92M8 64H92" strokeWidth={1.5} stroke={color.cobalt} strokeOpacity={0.3} />
      <Path d="M22 22H78V50H22V78H78" fill="none" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" stroke={color.cobalt} />
      {[22, 50, 78].map((at, index) => (
        <G key={at}>
          <Circle cx={at} cy={at} r={11} fill={color.ink} />
          <Letter x={at} y={at + 4.5} fontSize={11} fill="#FFFFFF" {...digit}>
            {index + 1}
          </Letter>
        </G>
      ))}
    </>
  ),
};

export function GameArt({ id, size }: { id: Game["gameId"]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="6 6 88 88" aria-hidden>
      {GAME_ART[id]}
    </Svg>
  );
}

type Interview = (typeof INTERVIEWS)[number];
const TONES: Record<Interview["tone"], { ground: string; line: string; accent: string }> = {
  cobalt: { ground: color.cobalt, line: "#FFFFFF", accent: color.marker },
  marker: { ground: color.marker, line: color.ink, accent: color.cobalt },
  ink: { ground: color.ink, line: "#FFFFFF", accent: color.marker },
};

export function InterviewArt({ art, tone, width }: Pick<Interview, "art" | "tone"> & { width: number }) {
  const { ground, line: stroke, accent } = TONES[tone];
  const line = { stroke, strokeWidth: 4, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const drawings: Record<Interview["art"], ReactNode> = {
    diagram: (
      <>
        <Path d="M72 92H92M150 92H170M228 92H248" {...line} />
        <Rect x={92} y={68} width={58} height={48} fill={accent} />
        {[14, 170, 248].map((x) => (
          <Rect key={x} x={x} y={68} width={58} height={48} {...line} />
        ))}
      </>
    ),
    chat: (
      <>
        <Path d="M40 40H180V100H92L66 124V100H40Z" {...line} />
        <Path d="M60 62H160M60 78H128" {...line} opacity={0.6} />
        <Path d="M140 92H280V144H254V160L228 144H140Z" fill={accent} />
      </>
    ),
    layout: (
      <>
        <Rect x={40} y={32} width={240} height={30} fill={accent} />
        <Rect x={40} y={74} width={72} height={76} {...line} />
        <Rect x={124} y={74} width={156} height={34} {...line} />
        <Rect x={124} y={116} width={156} height={34} fill={stroke} opacity={0.85} />
      </>
    ),
    database: (
      <>
        <Path d="M100 48V128A60 16 0 0 0 220 128V48M100 76A60 16 0 0 0 220 76M100 102A60 16 0 0 0 220 102" {...line} />
        <Ellipse cx={160} cy={48} rx={60} ry={16} fill={accent} stroke={stroke} strokeWidth={4} />
      </>
    ),
    terminal: (
      <>
        <Rect x={40} y={28} width={240} height={124} {...line} />
        <Path d="M40 54H280M92 90H170" {...line} />
        <Path d="M62 78L78 90L62 102" {...line} stroke={accent} />
        <Path d="M62 126H220" {...line} opacity={0.55} />
      </>
    ),
  };
  return (
    <Svg width={width} height={(width * 180) / 320} viewBox="0 0 320 180" aria-hidden>
      <Rect width={320} height={180} fill={ground} />
      {drawings[art]}
    </Svg>
  );
}
