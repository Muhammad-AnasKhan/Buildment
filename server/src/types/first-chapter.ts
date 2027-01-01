import type { CatalogCourseDetail } from "../shared/api/catalog.js";

export type FirstChapterLink = { id: string; slug: string; title: string; estimatedMinutes: number | null };

export type ModulePreview = {
  id: string;
  title: string;
  chapters: FirstChapterLink[];
};

export type CatalogCourseWithPreview = CatalogCourseDetail & {
  firstChapter: FirstChapterLink | null;
  previewModule: ModulePreview | null;
};

export type FirstChapterView = {
  course: Pick<CatalogCourseDetail, "slug" | "title" | "pricingType" | "priceCents" | "currency">;
  chapter: { slug: string; title: string; lessonLabel: string; estimatedMinutes: number | null };
  source: string;
};

export type ModulePreviewView = FirstChapterView & {
  module: ModulePreview;
  gradedAssessment: boolean;
};
