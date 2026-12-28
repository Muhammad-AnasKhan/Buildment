import { NARRATION_URL } from "@/lib/config";
import { ApiError } from "@/lib/api";
import { openCourses } from "@/lib/courses";
import { orSaved } from "@/lib/downloads";
import { tracksFor } from "@/lib/listening";
import type { Book } from "@/lib/player-store";
import type { CourseOverview, DashboardCourse } from "@/lib/api-types";
import { downloads } from "./downloads";
import { player } from "./player";
import { api, session } from "./session";

// A course's recordings are listed in a public file next to them. A course without one has no audio.

const lists = new Map<string, Promise<unknown>>();

function audioList(course: string): Promise<unknown> {
  const known = lists.get(course);
  if (known) return known;
  const list = fetch(`${NARRATION_URL}/${encodeURIComponent(course)}/manifest.json`).then((response) => (response.ok ? (response.json() as Promise<unknown>) : null));
  lists.set(course, list);
  // A failed download is tried again next time; "no audio" is remembered until the app restarts.
  list.catch(() => lists.delete(course));
  return list;
}

/** The server says this learner no longer has the course, so its copy leaves the phone. */
function lost(slug: string) {
  if (!downloads.overview(slug)) return;
  if (player.get().book?.course === slug) player.close();
  void downloads.remove(slug).catch(() => undefined);
}

/** A course page: the server's, or the one saved with a download when there is no internet. */
export function courseFor(slug: string): Promise<{ data: CourseOverview; offline: boolean }> {
  const asked = api.course(slug).then(
    (overview) => {
      if (overview.access !== "active") lost(slug);
      else void downloads.heard(overview).catch(() => undefined);
      return overview;
    },
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 403) lost(slug);
      throw error;
    },
  );
  return orSaved(asked, () => downloads.overview(slug));
}

/** Asks again about each saved course that is missing from the learner's list. Asking takes away what is not theirs any more. */
export function checkSaved(courses: readonly DashboardCourse[]) {
  const theirs = new Set(openCourses(courses).map((course) => course.slug));
  for (const slug of Object.keys(downloads.get().courses)) if (!theirs.has(slug)) void courseFor(slug).catch(() => undefined);
}

export async function hasAudio(course: string): Promise<boolean> {
  if (downloads.tracks(course)?.length) return true;
  const list = (await audioList(course).catch(() => null)) as { chapters?: object } | null;
  return Object.keys(list?.chapters ?? {}).length > 0;
}

export async function bookFor(overview: CourseOverview): Promise<Book> {
  const { slug, title, coverUrl } = overview.course;
  const listed = audioList(slug).then((manifest) => tracksFor({ manifest, baseUrl: NARRATION_URL, course: slug, modules: overview.syllabus?.modules ?? [], variant: overview.track?.variantSlug }));
  const { data: tracks } = await orSaved(listed, () => downloads.tracks(slug));
  return { course: slug, title, coverUrl, tracks };
}

/** Plays a course from where the learner stopped. False when there is nothing to play. */
export async function playCourse(slug: string): Promise<boolean> {
  const now = session.get();
  if (now.status !== "signed-in") return false;
  const book = await bookFor((await courseFor(slug)).data);
  if (book.tracks.length === 0) return false;
  await player.open(now.user.id, book);
  return true;
}
