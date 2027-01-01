export type TimingSettings = {
  defaultDurationSeconds: number;
  inactivityTimeoutSeconds: number;
  tracks: { id: string; name: string; durationSeconds: number | null }[];
};
