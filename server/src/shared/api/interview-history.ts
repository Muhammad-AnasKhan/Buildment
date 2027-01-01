export type HistoryPage = {
  more: boolean;
  items: {
    id: string;
    trackId: string;
    track: string;
    date: string;
    status: string;
    reason: string | null;
    score: number | null;
    report: "READY" | "PENDING" | "EVALUATING" | "FAILED" | "NOT_REQUESTED" | null;
  }[];
};
