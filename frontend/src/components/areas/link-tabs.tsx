import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Tabs that are links, used by Courses and Labs. Each tab has its own address, so Back and
 * sharing work, and so do the tabs without JavaScript. On a phone the row scrolls sideways.
 */
export function LinkTabs({ label, tabs, className }: { label: string; tabs: { href: string; label: string; count?: number; active: boolean }[]; className?: string }) {
  return (
    <nav aria-label={label} className={cn("-mx-4 overflow-x-auto overflow-y-hidden border-b-2 border-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0", className)}>
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              scroll={false}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-12 items-center gap-2 border-b-[3px] px-3 text-base font-bold outline-none transition-colors focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus sm:px-4",
                tab.active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:border-input hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.count !== undefined ? <span className="text-sm tabular-nums opacity-75">{tab.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
