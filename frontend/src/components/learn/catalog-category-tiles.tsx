import type { CourseCategory } from "@/shared/domain/enums";
import { LinkTabs } from "@/components/areas/link-tabs";
import { catalogCategoryAddress } from "@/lib/catalog-filters";
import { COURSE_CATEGORY_INFO } from "@/lib/course-categories";

/** The category tabs of the catalog. The other filters stay in the address, and the counts are the courses that match them. */
export function CatalogCategoryTiles({
  counts,
  total,
  active,
  query = {},
}: {
  counts: Record<CourseCategory, number>;
  total: number;
  active: CourseCategory | null;
  /** The other filters in use, kept when the category changes. */
  query?: Record<string, string | undefined>;
}) {
  return (
    <LinkTabs
      label="Course categories"
      className="mt-5"
      tabs={[
        { href: catalogCategoryAddress(undefined, query), label: "All", count: total, active: active === null },
        ...COURSE_CATEGORY_INFO.map((category) => ({
          href: catalogCategoryAddress(category.param, query),
          label: category.label,
          count: counts[category.value],
          active: active === category.value,
        })),
      ]}
    />
  );
}
