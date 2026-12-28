import type { GameId } from "@/shared/games/catalog";
import { cn } from "@/lib/utils";

// A small picture per game, drawn from its own pieces. It never shows a real puzzle.

const INK = "#0a0f2c";

function TwoDozenArt() {
  return (
    <>
      {[
        [8, 8],
        [52, 8],
        [8, 52],
        [52, 52],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="40" height="40" rx="6" className="fill-primary" />
      ))}
      <circle cx="72" cy="72" r="15" className="fill-brand-yellow" />
      <text x="72" y="77.5" textAnchor="middle" className="font-heading" fontSize="15" fontWeight="700" fill={INK}>
        24
      </text>
    </>
  );
}

const ART: Record<GameId, () => React.ReactNode> = {
  "two-dozen": TwoDozenArt,
};

export function GameArt({ gameId, className }: { gameId: GameId; className?: string }) {
  const Art = ART[gameId];
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("size-28 shrink-0", className)}>
      <Art />
    </svg>
  );
}
