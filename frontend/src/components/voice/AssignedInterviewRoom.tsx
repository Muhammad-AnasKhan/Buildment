"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  ReducedMotionConfig,
  blur,
  scale,
  useMotionTokens,
  useShouldReduceMotion,
} from "@animate-ui/react/utils/motion";
import { ApiError, apiFetch } from "@/lib/api-client";
import { VoiceAiWidget } from "@/components/voice/VoiceAiWidget";
import type { LearnerAssignedInterviewView } from "@/shared/api/assigned-interviews";
import type { VoiceSessionView } from "@/shared/voice/api";

const MODE_LABELS: Record<LearnerAssignedInterviewView["mode"], string> = {
  interview: "Mock interview",
  scenario: "Roleplay scenario",
  exercise: "Guided exercise",
  "learn-new": "Voice session",
  recall: "Recall check",
};

function initialsFor(name: string | null, role: string): string {
  const source = (name?.trim() || role.trim()).split(/\s+/).filter(Boolean);
  if (source.length >= 2) return `${source[0][0]}${source[1][0]}`.toUpperCase();
  return (source[0]?.slice(0, 2) ?? "IN").toUpperCase();
}

function AssignedInterviewRoomInner({
  token,
  embedded = false,
}: {
  token: string;
  embedded?: boolean;
}) {
  const { spring, transition } = useMotionTokens();
  const reduce = useShouldReduceMotion();

  const [interview, setInterview] = useState<LearnerAssignedInterviewView | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ interview: LearnerAssignedInterviewView }>(
      `/api/v1/voice/assigned/${encodeURIComponent(token)}`,
      { cache: "no-store" }
    )
      .then((data) => {
        if (!active) return;
        setInterview(data.interview);
        setAuthRequired(false);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          setAuthRequired(true);
          setError(null);
        } else if (caught instanceof ApiError) {
          setError(caught.message);
        } else {
          setError("Could not load this assigned interview. Try refreshing the page.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleComplete = useCallback((completed: VoiceSessionView) => {
    setInterview((prev) =>
      prev
        ? {
            ...prev,
            latestSession: completed,
            attemptCount: Math.max(prev.attemptCount, 1),
          }
        : prev
    );
    setFeedbackOpen(true);
  }, []);

  if (loading) {
    return (
      <div role="status" className="border border-border bg-card p-6 text-sm text-muted-foreground">
        Loading your interview...
      </div>
    );
  }

  if (authRequired) {
    const next = encodeURIComponent(`/mock-interviews/a/${token}`);
    return (
      <motion.section
        initial={{ opacity: 0, filter: blur.surface }}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        transition={transition.reveal}
        className="space-y-4 border border-border bg-card p-6 sm:p-8"
      >
        <h1 className="text-2xl tracking-[-0.03em] text-foreground">Sign in to open your interview</h1>
        <p className="max-w-[60ch] text-base text-muted-foreground">
          Sign in with the learner account this interview was assigned to. You will return straight to this room.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <motion.div
            whileTap={reduce ? undefined : { transform: `scale(${scale.press})` }}
            transition={spring.press}
          >
            <Link
              href={`/login?next=${next}`}
              className="inline-flex min-h-11 items-center bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Sign in to start
            </Link>
          </motion.div>
          <motion.div
            whileTap={reduce ? undefined : { transform: `scale(${scale.press})` }}
            transition={spring.press}
          >
            <Link
              href={`/signup?next=${next}`}
              className="inline-flex min-h-11 items-center border border-border bg-background px-5 py-2 text-sm font-bold text-foreground transition-colors hover:border-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Create account
            </Link>
          </motion.div>
        </div>
      </motion.section>
    );
  }

  if (error || !interview) {
    return (
      <section role="alert" className="space-y-4 border border-border bg-card p-6">
        <h1 className="text-xl tracking-[-0.02em] text-foreground">Interview unavailable</h1>
        <p className="max-w-[60ch] text-sm text-muted-foreground">
          {error ?? "We could not find this assigned interview."}
        </p>
        {!embedded ? (
          <Link
            href="/mock-interviews"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to mock interviews
          </Link>
        ) : null}
      </section>
    );
  }

  const assignedBy = interview.organizationName
    ? `${interview.organizationName}${interview.assignedByName ? ` (${interview.assignedByName})` : ""}`
    : interview.assignedByName;

  const interviewerDisplay = interview.interviewerName
    ? `${interview.interviewerName}, ${interview.interviewerRole}`
    : interview.interviewerRole;

  return (
    <div className="space-y-6">
      {!embedded ? (
        <Link
          href="/mock-interviews"
          className="group inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft
            className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5 motion-reduce:transform-none"
            aria-hidden
          />
          All mock interviews
        </Link>
      ) : null}

      <section className="border border-border bg-card">
        <header className="space-y-5 border-b border-border p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center bg-primary font-mono text-xs font-bold text-primary-foreground"
              >
                {initialsFor(interview.interviewerName, interview.interviewerRole)}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{interviewerDisplay}</p>
                <p className="text-xs text-muted-foreground">
                  {MODE_LABELS[interview.mode]}
                  {assignedBy ? ` assigned by ${assignedBy}` : ""}
                </p>
              </div>
            </div>

            <dl className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs tabular-nums text-muted-foreground">
              <div>
                <dt className="sr-only">Duration</dt>
                <dd className="font-medium text-foreground">{interview.maxMinutes} min max</dd>
              </div>
              <div>
                <dt className="sr-only">Turns</dt>
                <dd className="font-medium text-foreground">{interview.maxTurns} turns</dd>
              </div>
              {interview.dueAt ? (
                <div>
                  <dt className="sr-only">Due date</dt>
                  <dd>Due {new Date(interview.dueAt).toLocaleDateString()}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="space-y-2">
            <h1 className="text-balance text-2xl leading-tight tracking-[-0.03em] text-foreground sm:text-3xl">
              {interview.title}
            </h1>
            {interview.learnerBrief ? (
              <p className="max-w-[68ch] text-base leading-7 text-muted-foreground">{interview.learnerBrief}</p>
            ) : null}
          </div>
        </header>

        <div className="p-6 sm:p-8">
          <VoiceAiWidget
            mode={interview.mode}
            variant="inline"
            startStyle="button"
            assignedInterviewId={interview.id}
            title={interview.title}
            topic={interview.interviewerRole}
            opening={interview.opening ?? undefined}
            maxTurns={interview.maxTurns}
            returnTo={interview.launchPath}
            onComplete={handleComplete}
          />
        </div>
      </section>

      {interview.latestSession?.summary ? (
        <section className="border border-border bg-card">
          <button
            type="button"
            onClick={() => setFeedbackOpen((open) => !open)}
            aria-expanded={feedbackOpen}
            className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
          >
            <div>
              <h2 className="text-base font-semibold text-foreground">Latest completed feedback</h2>
              {interview.latestSession.finishedAt ? (
                <p className="text-xs tabular-nums text-muted-foreground">
                  Finished {new Date(interview.latestSession.finishedAt).toLocaleString()}
                </p>
              ) : null}
            </div>
            <motion.span
              animate={{ rotate: feedbackOpen ? 180 : 0 }}
              transition={spring.highlight}
              className="shrink-0 text-muted-foreground"
              aria-hidden
            >
              <ChevronDown className="size-4" />
            </motion.span>
          </button>

          <AnimatePresence initial={false}>
            {feedbackOpen ? (
              <motion.div
                key="feedback-body"
                initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
                animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
                exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
                transition={transition.disclosure}
                className="overflow-hidden border-t border-border"
              >
                <div className="space-y-4 p-6">
                  <p className="max-w-[68ch] text-sm font-semibold text-foreground">
                    {interview.latestSession.summary.headline}
                  </p>
                  <div className="grid gap-6 sm:grid-cols-2">
                    {interview.latestSession.summary.strengths.length > 0 ? (
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold text-foreground">What worked well</h3>
                        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-muted-foreground">
                          {interview.latestSession.summary.strengths.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {interview.latestSession.summary.improvements.length > 0 ? (
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold text-foreground">Areas to tighten</h3>
                        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-muted-foreground">
                          {interview.latestSession.summary.improvements.map((item, idx) => (
                            <li key={idx}>
                              <span className="font-medium text-foreground">{item.point}:</span> {item.fix}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </section>
      ) : null}
    </div>
  );
}

export function AssignedInterviewRoom(props: { token: string; embedded?: boolean }) {
  return (
    <ReducedMotionConfig>
      <AssignedInterviewRoomInner {...props} />
    </ReducedMotionConfig>
  );
}
