// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
export type HistoryPage = {
  more: boolean;
  items: {
    id: string;
    trackId: string | null;
    kind?: "track" | "assigned" | "custom" | "legacy";
    track: string;
    date: string;
    status: string;
    reason: string | null;
    score: number | null;
    report: "READY" | "PENDING" | "EVALUATING" | "FAILED" | "NOT_REQUESTED" | null;
  }[];
};
