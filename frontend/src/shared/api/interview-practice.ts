// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
export type PracticeArea = {
  topic: string;
  score: number;
  suggestion: string;
  courses: { title: string; slug: string; match: string }[];
};
