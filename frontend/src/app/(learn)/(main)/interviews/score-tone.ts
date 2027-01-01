export type ScoreTone = {
  label: "Strong" | "On track" | "Needs practice";
  fill: string;
  text: string;
  badge: string;
};

/**
 * Maps a 0-100 interview score onto Edorax's semantic tokens
 * (matching /progress: >= 80 ok green, 60-79 Cobalt primary, < 60 or weak destructive).
 */
export function scoreTone(score: number, weak?: boolean): ScoreTone {
  if (weak || score < 60) {
    return {
      label: "Needs practice",
      fill: "bg-destructive",
      text: "text-destructive",
      badge: "border-destructive/30 bg-destructive/10 text-destructive",
    };
  }
  if (score >= 80) {
    return {
      label: "Strong",
      fill: "bg-ok",
      text: "text-ok",
      badge: "border-ok/30 bg-ok-soft text-ok",
    };
  }
  return {
    label: "On track",
    fill: "bg-primary",
    text: "text-primary",
    badge: "border-primary/25 bg-secondary text-primary",
  };
}

export function attemptStatusBadge(status: string): string {
  switch (status) {
    case "Submitted":
      return "border-ok/30 bg-ok-soft text-ok";
    case "In progress":
      return "border-primary/25 bg-secondary text-primary";
    case "Abandoned":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

export function deltaTone(change: number): string {
  if (change > 0) return "text-ok";
  if (change < 0) return "text-destructive";
  return "text-muted-foreground";
}
