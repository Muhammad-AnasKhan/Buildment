export type TrackProgress = {
  track: string;
  recent: { id: string; date: string; score: number }[];
  comparison: "first" | "version" | "coverage" | "comparable";
  change: number | null;
  topics: { name: string; previous: number; latest: number; change: number }[];
};
