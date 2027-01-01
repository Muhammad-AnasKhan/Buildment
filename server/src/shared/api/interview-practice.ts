export type PracticeArea = {
  topic: string;
  score: number;
  suggestion: string;
  courses: { title: string; slug: string; match: string }[];
};
