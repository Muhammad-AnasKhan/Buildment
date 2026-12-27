import Link from "next/link";
import { cn } from "@/lib/utils";

export type CourseNavSection = "teach" | "learners" | "insights" | "settings";

/**
 * One course navigation, same place on every course page.
 * Groups follow the instructor's questions, not internal feature names:
 * Teach (curriculum, announcements), Learners (roster, quiz integrity),
 * Insights (overview, where learners struggle), Settings.
 */
export function CourseNav({
  courseSlug,
  active,
  current,
}: {
  courseSlug: string;
  active: CourseNavSection;
  /** Route suffix of the current page, e.g. "reports" or "mentees". */
  current?: string;
}) {
  const base = `/courses/${encodeURIComponent(courseSlug)}`;
  const groups: {
    key: CourseNavSection;
    label: string;
    links: { label: string; href: string }[];
  }[] = [
    {
      key: "teach",
      label: "Teach",
      links: [
        { label: "Curriculum", href: `${base}/edit` },
        { label: "Announcements", href: `${base}/announce` },
        { label: "Preview", href: `${base}/preview` },
      ],
    },
    {
      key: "learners",
      label: "Learners",
      links: [
        { label: "All learners", href: `${base}/mentees` },
        { label: "Quiz integrity", href: `${base}/integrity` },
      ],
    },
    {
      key: "insights",
      label: "Insights",
      links: [
        { label: "Overview", href: `${base}/reports` },
        { label: "Where learners struggle", href: `${base}/diagnostics` },
      ],
    },
    {
      key: "settings",
      label: "Settings",
      links: [{ label: "Course settings", href: `${base}/settings` }],
    },
  ];

  return (
    <nav
      aria-label="Course"
      className="-mx-1 flex gap-5 overflow-x-auto border-b px-1 pb-px"
    >
      {groups.map((group) => {
        const selected = active === group.key;
        return (
          <div key={group.key} className="flex shrink-0 items-center gap-1">
            <span
              aria-hidden
              className={cn(
                "pr-1 text-xs font-semibold uppercase tracking-wide",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {group.label}
            </span>
            {group.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={
                  current && link.href.endsWith(`/${current}`)
                    ? "page"
                    : undefined
                }
                className={cn(
                  "-mb-px inline-flex min-h-10 items-center whitespace-nowrap border-b-2 px-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
