// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
export type TimingSettings = {
  defaultDurationSeconds: number;
  inactivityTimeoutSeconds: number;
  tracks: { id: string; name: string; durationSeconds: number | null }[];
};
