import type { IntegrityOverview } from "@/shared/api/integrity";
import { requireTeachSurface } from "@/server/auth/guards";
import { serverApiFetchCourse } from "@/lib/course-fetch";
import { IntegrityOverviewBoard } from "@/components/teach/integrity/integrity-overview";
import { CourseNav } from "@/components/teach/course-nav";
import { CourseInsightsTabs } from "@/components/teach/course-insights-tabs";

export default async function CourseIntegrityPage({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  await requireTeachSurface();
  const overview = await serverApiFetchCourse<IntegrityOverview>(
    `/api/v1/teach/courses/${encodeURIComponent(courseSlug)}/integrity/overview`
  );

  return (
    <div className="space-y-6 pb-12">
      <CourseNav courseSlug={courseSlug} active="learners" current="integrity" />
      <header>
        <p className="mt-3 text-sm font-medium text-muted-foreground">{overview.course.title}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Quiz integrity</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Real-time view of quiz sittings, flagged attempts and answer similarity for this course.</p>
      </header>
      <CourseInsightsTabs courseSlug={courseSlug} active="integrity" />
      <IntegrityOverviewBoard initial={overview} courseSlug={courseSlug} />
    </div>
  );
}
