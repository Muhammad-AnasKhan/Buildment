import type { Game, VoiceSession } from "./api-types";
import { clock } from "./listening";

// The lists on the Practice tab. The pages behind them are the website's, so the ids must match it:
// tests/practice.test.ts compares them with the website's own files.

export const GAMES: Record<Game["gameId"], { name: string; tagline: string }> = {
  "two-dozen": { name: "Two Dozen", tagline: "Four numbers. Use each one once and make 24." },
  "sudoku-six": { name: "Sudoku Six", tagline: "A small sudoku: 1 to 6, once in every row, column and box." },
  "cable-run": { name: "Cable Run", tagline: "One cable, every tile, every plug in order." },
};

export const INTERVIEWS = [
  { id: "backend-system-design", label: "Backend and system design", art: "diagram", tone: "cobalt" },
  { id: "behavioral-ownership", label: "Behavioural and ownership", art: "chat", tone: "marker" },
  { id: "frontend-react", label: "Frontend and React", art: "layout", tone: "ink" },
  { id: "sql-data", label: "SQL and data", art: "database", tone: "cobalt" },
  { id: "devops-cloud", label: "DevOps and cloud", art: "terminal", tone: "marker" },
] as const;

export const TUTOR_MODES = [
  { id: "learn-new", title: "Learn something new", text: "One idea at a time, drawn on a board." },
  { id: "scenario", title: "Handle a scenario", text: "A real problem that changes as you act." },
  { id: "exercise", title: "Talk through an exercise", text: "Hints that never give the answer away." },
  { id: "recall", title: "Recall check", text: "Short questions, no notes." },
] as const;

export const puzzlePath = (id: Game["gameId"]) => `/puzzles/${id}`;
export const interviewPath = (topic?: string) => (topic ? `/mock-interviews?topic=${topic}` : "/mock-interviews");
export const tutorPath = (mode: string) => `/voice?mode=${mode}`;
export const reportPath = (session: Pick<VoiceSession, "id" | "mode">) => `${session.mode === "interview" ? "/mock-interviews" : "/voice"}?report=${encodeURIComponent(session.id)}`;

export type GameState = { solved: boolean; words: string };

/** Where the learner stands with today's puzzle. */
export function gameState(game: Pick<Game, "you">): GameState {
  const attempt = game.you?.attempt;
  if (attempt?.seconds != null) return { solved: true, words: `Solved in ${clock(attempt.seconds)}` };
  return { solved: false, words: attempt ? "The clock is running" : "New today" };
}

/** Finished calls, and ones left early after the learner said something. The same rule as the website. */
export function pastCalls(sessions: readonly VoiceSession[]): VoiceSession[] {
  return sessions.filter((call) => (call.status === "FINISHED" && call.summary !== null) || (call.status === "ACTIVE" && call.turnCount > 0));
}
