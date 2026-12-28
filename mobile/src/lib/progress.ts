/** 1 becomes "1st", 12 becomes "12th". */
export function place(rank: number): string {
  const last = rank % 100;
  const end = last >= 11 && last <= 13 ? "th" : (["th", "st", "nd", "rd"][rank % 10] ?? "th");
  return `${rank}${end}`;
}

/** "SILVER" becomes "Silver". */
export const tierName = (tier: string) => tier.charAt(0) + tier.slice(1).toLowerCase();

const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The letter and name for a day such as "2026-12-28". The day is already the learner's own. */
export function weekday(day: string): { letter: string; name: string } {
  const at = new Date(`${day}T00:00:00Z`).getUTCDay();
  return { letter: LETTERS[at] ?? "", name: NAMES[at] ?? day };
}

/** Time studied, in the largest unit that reads well. */
export function studied(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${Math.floor(minutes / 60)} h`;
}
