"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import {
  ReducedMotionConfig,
  scale,
  useMotionTokens,
  useShouldReduceMotion,
} from "@animate-ui/react/utils/motion";
import { apiFetch } from "@/lib/api-client";
import type { LearnerAssignedInterviewView } from "@/shared/api/assigned-interviews";

function initialsFor(name: string | null, role: string): string {
  const source = (name?.trim() || role.trim()).split(/\s+/).filter(Boolean);
  if (source.length >= 2) return `${source[0][0]}${source[1][0]}`.toUpperCase();
  return (source[0]?.slice(0, 2) ?? "IN").toUpperCase();
}

function AssignedInterviewsListInner({
  courseId,
  chapterId,
  blockId,
  heading = "Assigned by your mentor",
}: {
  courseId?: string;
  chapterId?: string;
  blockId?: string;
  heading?: string;
}) {
  const { spring } = useMotionTokens();
  const reduce = useShouldReduceMotion();

  const [items, setItems] = useState<LearnerAssignedInterviewView[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (courseId) params.set("courseId", courseId);
    if (chapterId) params.set("chapterId", chapterId);
    if (blockId) params.set("blockId", blockId);
    const suffix = params.toString() ? `?${params.toString()}` : "";
    apiFetch<{ interviews: LearnerAssignedInterviewView[] }>(`/api/v1/voice/assigned${suffix}`, {
      cache: "no-store",
    })
      .then((data) => {
        if (active) setItems(data.interviews);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [blockId, chapterId, courseId]);

  if (!loaded || items.length === 0) return null;

  return (
    <section aria-labelledby="assigned-interviews-heading" className="mb-10 space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="assigned-interviews-heading" className="text-2xl tracking-[-0.02em] text-foreground">
          {heading}
        </h2>
        <span className="text-sm tabular-nums text-muted-foreground">
          {items.length} {items.length === 1 ? "interview" : "interviews"}
        </span>
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const completed = Boolean(item.latestReportId) || item.latestSession?.status === "FINISHED";
          const interviewer = item.interviewerName
            ? `${item.interviewerName}, ${item.interviewerRole}`
            : item.interviewerRole;
          const assignedBy = item.organizationName ?? item.assignedByName;

          return (
            <li key={item.id} className="h-full">
              <motion.div
                className="h-full"
                whileHover={reduce ? undefined : { transform: "translateY(-2px)" }}
                whileTap={reduce ? undefined : { transform: `scale(${scale.choice})` }}
                transition={spring.highlight}
              >
                <Link
                  href={item.launchPath}
                  className="group flex h-full flex-col justify-between gap-5 border border-border bg-card p-5 transition-colors hover:border-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className="grid size-8 shrink-0 place-items-center bg-secondary font-mono text-xs font-bold text-primary"
                        >
                          {initialsFor(item.interviewerName, item.interviewerRole)}
                        </span>
                        <span className="truncate text-sm font-semibold text-foreground">{interviewer}</span>
                      </div>
                      {completed ? (
                        <span className="shrink-0 bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">
                          Completed
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {item.maxMinutes} min
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-semibold leading-snug tracking-[-0.02em] text-foreground">
                        {item.title}
                      </h3>
                      {item.learnerBrief ? (
                        <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">{item.learnerBrief}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                    <span className="truncate text-xs text-muted-foreground">
                      {assignedBy ? `Assigned by ${assignedBy}` : "Direct interview"}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-primary">
                      {completed ? "Review or retry" : "Open interview"}
                      <ArrowRight
                        className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                        aria-hidden
                      />
                    </span>
                  </div>
                </Link>
              </motion.div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AssignedInterviewsList(props: {
  courseId?: string;
  chapterId?: string;
  blockId?: string;
  heading?: string;
}) {
  return (
    <ReducedMotionConfig>
      <AssignedInterviewsListInner {...props} />
    </ReducedMotionConfig>
  );
}
