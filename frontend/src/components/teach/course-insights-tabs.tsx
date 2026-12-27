import Link from "next/link";
import { Activity, AlertTriangle, BarChart3, Gauge, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export function CourseInsightsTabs({
  courseSlug,
  active,
}: {
  courseSlug: string;
  active: "reports" | "scores" | "activity" | "diagnostics" | "mentees" | "integrity";
}) {
  const items = [
    { key: "reports" as const, label: "Overview", href: `/courses/${courseSlug}/reports`, icon: BarChart3 },
    { key: "diagnostics" as const, label: "Where learners struggle", href: `/courses/${courseSlug}/diagnostics`, icon: AlertTriangle },
    { key: "scores" as const, label: "Learner scores", href: `/courses/${courseSlug}/scores`, icon: Gauge },
    { key: "activity" as const, label: "Daily activity", href: `/courses/${courseSlug}/activity`, icon: Activity },
    { key: "mentees" as const, label: "Learners", href: `/courses/${courseSlug}/mentees`, icon: Users },
    { key: "integrity" as const, label: "Quiz integrity", href: `/courses/${courseSlug}/integrity`, icon: ShieldCheck },
  ];

  return (
    <nav aria-label="Insights views" className="flex gap-1 overflow-x-auto border-b">
      {items.map((item) => {
        const Icon = item.icon;
        const selected = active === item.key;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            <Icon className="size-4" /> {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
