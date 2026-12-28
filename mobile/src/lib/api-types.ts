// The parts of the API's answers that the app reads. The full contract lives in server/src/shared/api.
// tests/contract.test-d.ts fails the type check when the two drift apart.

export type SessionUser = { id: string; email: string; name: string | null };

export type AuthSession = { user: SessionUser; session: { token: string; expiresAt: string } };

export type CourseState =
  | "PAYMENT_REQUIRED"
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "NEEDS_REVISION"
  | "AWAITING_REVIEW"
  | "COMPLETED"
  | "DROPPED";

export type DashboardCourse = {
  id: string;
  slug: string;
  title: string;
  state: CourseState;
  percentComplete: number;
  chaptersCompleted: number;
  chaptersTotal: number;
  currentModule: string | null;
  targetChapter: { title: string; slug: string } | null;
  href: string;
  actionLabel: string;
};

export type Dashboard = {
  learner: { name: string };
  courses: DashboardCourse[];
  habit: { streakCount: number };
};

export type SyllabusChapter = {
  id: string;
  slug: string;
  title: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  locked?: boolean;
  unlocksAfter?: string | null;
};

export type SyllabusModule = {
  id: string;
  order: number;
  title: string;
  chapters: SyllabusChapter[];
  completedCount: number;
};

export type CourseOverview = {
  course: { slug: string; title: string; description: string | null };
  access: "active" | "payment_required" | "none";
  enrollment: { percentComplete: number; chaptersCompleted: number } | null;
  track: { variantSlug: string } | null;
  syllabus: { modules: SyllabusModule[]; chapterCount: number; continueHref: string | null } | null;
};
