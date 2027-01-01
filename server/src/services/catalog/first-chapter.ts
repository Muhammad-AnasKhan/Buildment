import type { FirstChapterView, ModulePreview, ModulePreviewView } from "../../types/first-chapter.js";
import { applyTokens, contentTokenValues } from "../../shared/lib/content-tokens.js";
import { resolveCourseFamily } from "../../shared/lib/course-tracks.js";
import { prisma } from "../../db/prisma.js";
import { publicChapterSource } from "./public-source.js";
import { modulesForEnrollment, readReleaseContent } from "../courses/releases.js";

type CourseSource = { id: string; familySlug: string | null; variantFamily: unknown; activeReleaseId: string | null };

const chapterSelect = { id: true, slug: true, title: true, order: true, estimatedMinutes: true, readerMode: true } as const;
const publishedChapter = { archivedAt: null, publishedAt: { not: null } } as const;
const publicCourse = { status: "PUBLISHED", visibility: "PUBLIC" } as const;
const courseSelect = {
  id: true,
  slug: true,
  title: true,
  pricingType: true,
  priceCents: true,
  currency: true,
  familySlug: true,
  variantFamily: true,
  activeReleaseId: true,
} as const;

async function firstModuleOf(course: CourseSource) {
  const release = course.activeReleaseId
    ? await prisma.courseRelease.findFirst({
        where: { id: course.activeReleaseId, courseId: course.id },
        select: { content: true },
      })
    : null;
  if (course.activeReleaseId) {
    if (!release) return null;
    const content = readReleaseContent(release.content);
    if (!Object.keys(content.variants).length) return null;

    const family = resolveCourseFamily(course.familySlug, course.variantFamily);
    const { modules } = modulesForEnrollment(content, family, { variantSlug: null, moduleVersions: {} });
    const [first] = modules;
    if (!first) return null;
    const published = await prisma.chapter.findMany({
      where: { ...publishedChapter, courseId: course.id, id: { in: first.chapters.map(({ id }) => id) } },
      select: { id: true },
    });
    const ids = new Set(published.map(({ id }) => id));
    return { ...first, chapters: first.chapters.filter(({ id }) => ids.has(id)) };
  }

  return prisma.module.findFirst({
    where: { courseId: course.id, archivedAt: null },
    orderBy: { order: "asc" },
    select: {
      id: true,
      title: true,
      order: true,
      chapters: { where: publishedChapter, orderBy: { order: "asc" }, select: chapterSelect },
    },
  });
}

type PreviewModule = NonNullable<Awaited<ReturnType<typeof firstModuleOf>>>;

function previewOutline(module: PreviewModule): ModulePreview {
  return {
    id: module.id,
    title: module.title,
    chapters: module.chapters.map(({ id, slug, title, estimatedMinutes }) => ({ id, slug, title, estimatedMinutes })),
  };
}

export async function firstModulePreview(course: CourseSource): Promise<ModulePreview | null> {
  const module = await firstModuleOf(course);
  return module?.chapters.length ? previewOutline(module) : null;
}

/** Inline practice is public. Graded quiz chapters still use the enrolled reader for assessment. */
export async function isPreviewPracticeChapter(courseId: string, chapterId: string): Promise<boolean> {
  const course = await prisma.course.findFirst({ where: { id: courseId, ...publicCourse }, select: courseSelect });
  const module = course ? await firstModuleOf(course) : null;
  return Boolean(module?.chapters.some(({ id, readerMode }) => id === chapterId && readerMode !== "QUIZ"));
}

async function findPreviewCourse(courseSlug: string) {
  return prisma.course.findFirst({
    where: { slug: courseSlug, ...publicCourse },
    select: courseSelect,
  });
}

type PreviewCourse = NonNullable<Awaited<ReturnType<typeof findPreviewCourse>>>;

function previewSource(course: PreviewCourse, content: { compiled: string | null; source: string }): string | null {
  const source = publicChapterSource(content.compiled ?? content.source);
  if (source === null) return null;
  return applyTokens(source, contentTokenValues(resolveCourseFamily(course.familySlug, course.variantFamily), null));
}

const pad = (n: number) => String(n).padStart(2, "0");

export async function loadModulePreview(courseSlug: string, chapterSlug?: string): Promise<ModulePreviewView | null> {
  const course = await findPreviewCourse(courseSlug);
  const module = course ? await firstModuleOf(course) : null;
  if (!course || !module) return null;
  const chapter = chapterSlug === undefined ? module.chapters[0] : module.chapters.find(({ slug }) => slug === chapterSlug);
  if (!chapter) return null;
  const content = await prisma.chapter.findFirst({
    where: { id: chapter.id, courseId: course.id, ...publishedChapter },
    select: { compiled: true, source: true },
  });
  const source = content ? previewSource(course, content) : null;
  if (source === null) return null;
  return {
    course: { slug: course.slug, title: course.title, pricingType: course.pricingType, priceCents: course.priceCents, currency: course.currency },
    module: previewOutline(module),
    chapter: { slug: chapter.slug, title: chapter.title, lessonLabel: `${pad(module.order)}.${pad(chapter.order)}`, estimatedMinutes: chapter.estimatedMinutes },
    source,
    gradedAssessment: chapter.readerMode === "QUIZ",
  };
}

export async function loadFirstChapter(courseSlug: string): Promise<FirstChapterView | null> {
  const view = await loadModulePreview(courseSlug);
  if (!view) return null;
  const { course, chapter, source } = view;
  return { course, chapter, source };
}

/** Only assets referenced by public preview content are available to visitors. */
export async function openChapterShows(courseId: string, filename: string): Promise<boolean> {
  const course = await prisma.course.findFirst({ where: { id: courseId, ...publicCourse }, select: courseSelect });
  const module = course ? await firstModuleOf(course) : null;
  if (!course || !module?.chapters.length) return false;
  const content = await prisma.chapter.findMany({
    where: { ...publishedChapter, courseId, id: { in: module.chapters.map(({ id }) => id) } },
    select: { compiled: true, source: true },
  });
  return content.some((chapter) => previewSource(course, chapter)?.includes(`/media/courses/${courseId}/content/${filename}`));
}
