import { NARRATION_URL } from "@/lib/config";
import { orSaved } from "@/lib/downloads";
import { tracksFor } from "@/lib/listening";
import type { Book } from "@/lib/player-store";
import type { CourseOverview } from "@/lib/api-types";
import { downloads } from "./downloads";
import { api } from "./session";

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

/** A course page: the server's, or the one saved with a download when there is no internet. */
export function courseFor(slug: string): Promise<{ data: CourseOverview; offline: boolean }> {
  const asked = api.course(slug).then((overview) => {
    void downloads.heard(overview).catch(() => undefined);
    return overview;
  });
  return orSaved(asked, () => downloads.overview(slug));
}

export async function hasAudio(course: string): Promise<boolean> {
  if (downloads.tracks(course)?.length) return true;
  const list = (await audioList(course).catch(() => null)) as { chapters?: object } | null;
  return Object.keys(list?.chapters ?? {}).length > 0;
}

export async function bookFor(overview: CourseOverview): Promise<Book> {
  const { slug, title } = overview.course;
  const listed = audioList(slug).then((manifest) => tracksFor({ manifest, baseUrl: NARRATION_URL, course: slug, modules: overview.syllabus?.modules ?? [], variant: overview.track?.variantSlug }));
  const { data: tracks } = await orSaved(listed, () => downloads.tracks(slug));
  return { course: slug, title, tracks };
}
