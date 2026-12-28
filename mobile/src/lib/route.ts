import type { SyllabusChapter, SyllabusModule } from "./api-types";

// A course drawn as one cable: every module is a station, every chapter a stop. The cable is live (cobalt) as
// far as the learner has come without a gap, up to the stop they are on.

export type StopState = "done" | "here" | "started" | "todo" | "locked";
type Wire = {
  /** Whether the cable above and below is live. Null at the two ends, where there is none. */
  above: boolean | null;
  below: boolean | null;
};
export type Stop = Wire & { state: StopState } & ({ kind: "module"; module: SyllabusModule; open: boolean } | { kind: "chapter"; chapter: SyllabusChapter });

function chapterState(chapter: SyllabusChapter, here: string | null): StopState {
  if (chapter.slug === here) return "here";
  if (chapter.status === "COMPLETED") return "done";
  if (chapter.locked) return "locked";
  return chapter.status === "IN_PROGRESS" ? "started" : "todo";
}

function moduleState(module: SyllabusModule, here: string | null): StopState {
  if (module.chapters.some((chapter) => chapter.slug === here)) return "started";
  if (module.chapters.length > 0 && module.completedCount >= module.chapters.length) return "done";
  if (module.chapters.length > 0 && module.chapters.every((chapter) => chapter.locked)) return "locked";
  return module.completedCount > 0 ? "started" : "todo";
}

/** The stops on screen, in order. A folded module shows only its station. */
export function routeOf(modules: readonly SyllabusModule[], here: string | null, isOpen: (module: SyllabusModule) => boolean): Stop[] {
  const stops: Stop[] = modules.flatMap((module): Stop[] => {
    const open = isOpen(module);
    const station: Stop = { kind: "module", module, open, state: moduleState(module, here), above: null, below: null };
    if (!open) return [station];
    return [station, ...module.chapters.map((chapter): Stop => ({ kind: "chapter", chapter, state: chapterState(chapter, here), above: null, below: null }))];
  });
  const reached = (stop: Stop) => stop.state === "done" || stop.state === "here" || stop.state === "started";
  // An open station has been passed as soon as the learner is inside it. A folded one must be finished.
  const passed = (stop: Stop) => stop.state === "done" || (stop.kind === "module" && stop.open && stop.state === "started");
  for (let index = 1; index < stops.length; index++) {
    const live = passed(stops[index - 1]!) && reached(stops[index]!);
    stops[index - 1]!.below = live;
    stops[index]!.above = live;
  }
  return stops;
}

/** Chapters whose title, or module title, holds every word typed. */
export function findChapters(modules: readonly SyllabusModule[], typed: string): { module: string; chapter: SyllabusChapter }[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return modules.flatMap((module) =>
    module.chapters.filter((chapter) => words.every((word) => `${chapter.title} ${module.title}`.toLowerCase().includes(word))).map((chapter) => ({ module: module.title, chapter })),
  );
}
