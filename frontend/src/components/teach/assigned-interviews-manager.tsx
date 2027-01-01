"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Clock3,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  ReducedMotionConfig,
  blur,
  scale,
  useMotionTokens,
  useShouldReduceMotion,
} from "@animate-ui/react/utils/motion";
import { ApiError, apiFetch } from "@/lib/api-client";
import { copyToClipboard } from "@/lib/clipboard";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  ASSIGNED_INTERVIEW_ROLE_PRESETS,
  type AssignedInterviewMode,
  type MentorAssignedInterviewView,
} from "@/shared/api/assigned-interviews";

type CourseOption = { id: string; title: string };
type ClassOption = { id: string; name: string };

const FORMAT_OPTIONS: Array<{ value: AssignedInterviewMode; label: string }> = [
  { value: "interview", label: "Mock interview" },
  { value: "scenario", label: "Roleplay" },
  { value: "exercise", label: "Exercise" },
];

function CopyLinkButton({
  copied,
  onClick,
}: {
  copied: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      className={cn("min-w-[6.75rem]", copied && "border-ok text-ok")}
    >
      {copied ? (
        <>
          <Check className="size-3.5" aria-hidden />
          Copied
        </>
      ) : (
        <>
          <Copy className="size-3.5" aria-hidden />
          Copy link
        </>
      )}
    </Button>
  );
}

function AssignedInterviewsManagerInner({
  initialInterviews,
  courses,
  classes,
}: {
  initialInterviews: MentorAssignedInterviewView[];
  courses: CourseOption[];
  classes: ClassOption[];
}) {
  const { spring, transition } = useMotionTokens();
  const reduce = useShouldReduceMotion();

  const [interviews, setInterviews] = useState<MentorAssignedInterviewView[]>(initialInterviews);
  const [formOpen, setFormOpen] = useState(initialInterviews.length === 0);
  const [moreOpen, setMoreOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [interviewerRole, setInterviewerRole] = useState("Engineering Manager");
  const [interviewerName, setInterviewerName] = useState("");
  const [mode, setMode] = useState<AssignedInterviewMode>("interview");
  const [mentorInstructions, setMentorInstructions] = useState("");
  const [learnerBrief, setLearnerBrief] = useState("");
  const [privateRubric, setPrivateRubric] = useState("");
  const [opening, setOpening] = useState("");
  const [learnerEmail, setLearnerEmail] = useState("");
  const [courseId, setCourseId] = useState("");
  const [classId, setClassId] = useState("");
  const [maxTurns, setMaxTurns] = useState(12);
  const [maxMinutes, setMaxMinutes] = useState(20);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setLiveStatus("");
    try {
      const data = await apiFetch<{ interview: MentorAssignedInterviewView }>("/api/v1/teach/interviews", {
        method: "POST",
        json: {
          title,
          interviewerRole,
          interviewerName: interviewerName.trim() || undefined,
          mode,
          mentorInstructions,
          learnerBrief: learnerBrief.trim() || undefined,
          privateRubric: privateRubric.trim() || undefined,
          opening: opening.trim() || undefined,
          learnerEmail: learnerEmail.trim() || undefined,
          courseId: courseId || undefined,
          classId: classId || undefined,
          maxTurns,
          maxMinutes,
        },
      });
      setInterviews((prev) => [data.interview, ...prev]);
      setTitle("");
      setInterviewerName("");
      setMentorInstructions("");
      setLearnerBrief("");
      setPrivateRubric("");
      setOpening("");
      setLearnerEmail("");
      setMoreOpen(false);
      setFormOpen(false);
      setLiveStatus(`Created "${data.interview.title}". Share the link whenever you are ready.`);
    } catch (caught: unknown) {
      setError(caught instanceof ApiError ? caught.message : "Could not create interview.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: MentorAssignedInterviewView) {
    setError(null);
    try {
      const data = await apiFetch<{ interview: MentorAssignedInterviewView }>(
        `/api/v1/teach/interviews/${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          json: { isActive: !item.isActive },
        }
      );
      setInterviews((prev) => prev.map((row) => (row.id === item.id ? data.interview : row)));
      setLiveStatus(data.interview.isActive ? `Activated "${item.title}".` : `Paused "${item.title}".`);
    } catch (caught: unknown) {
      setError(caught instanceof ApiError ? caught.message : "Could not update interview.");
    }
  }

  async function copyLaunchUrl(item: MentorAssignedInterviewView) {
    const url =
      typeof window !== "undefined" ? `${window.location.origin}${item.launchPath}` : item.launchUrl;
    const ok = await copyToClipboard(url);
    if (!ok) {
      setError("Could not copy link.");
      return;
    }
    setCopiedId(item.id);
    setLiveStatus(`Copied link for "${item.title}".`);
    window.setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 2000);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Mock interviews</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Set the interviewer role and instructions, share one direct link, and review learner attempts in one place.
          </p>
        </div>

        {!formOpen ? (
          <motion.div
            whileTap={reduce ? undefined : { transform: `scale(${scale.press})` }}
            transition={spring.press}
          >
            <Button type="button" onClick={() => setFormOpen(true)}>
              <Plus className="size-4" aria-hidden />
              New interview
            </Button>
          </motion.div>
        ) : null}
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {liveStatus}
      </div>

      <AnimatePresence initial={false}>
        {formOpen ? (
          <motion.form
            key="new-interview-form"
            onSubmit={handleCreate}
            initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
            transition={transition.disclosure}
            className="overflow-hidden rounded-lg border border-border bg-card"
          >
            <div className="space-y-5 p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">New interview</h2>
                {interviews.length > 0 ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
                    Cancel
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="assigned-title">Title</Label>
                  <Input
                    id="assigned-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="For example, Backend Ownership Review"
                    required
                    minLength={2}
                    maxLength={160}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="assigned-email">Assign to learner (optional)</Label>
                  <Input
                    id="assigned-email"
                    type="email"
                    value={learnerEmail}
                    onChange={(e) => setLearnerEmail(e.target.value)}
                    placeholder="Leave blank for a shareable link"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="assigned-role">Interviewer role</Label>
                <div className="grid gap-3 md:grid-cols-2">
                  <Input
                    id="assigned-role"
                    value={interviewerRole}
                    onChange={(e) => setInterviewerRole(e.target.value)}
                    placeholder="Engineering Manager"
                    required
                    minLength={2}
                    maxLength={120}
                  />
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Role presets">
                    {ASSIGNED_INTERVIEW_ROLE_PRESETS.map((preset) => {
                      const active = interviewerRole === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setInterviewerRole(preset)}
                          aria-pressed={active}
                          className={cn(
                            "relative rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                            active
                              ? "border-primary text-primary-foreground"
                              : "border-border bg-background text-muted-foreground hover:border-foreground hover:text-foreground"
                          )}
                        >
                          {active ? (
                            <motion.span
                              layoutId="role-preset-active"
                              transition={spring.selection}
                              className="absolute inset-0 rounded-[3px] bg-primary"
                              aria-hidden
                            />
                          ) : null}
                          <span className="relative z-10">{preset}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="assigned-instructions">Instructions for the interviewer</Label>
                <textarea
                  id="assigned-instructions"
                  value={mentorInstructions}
                  onChange={(e) => setMentorInstructions(e.target.value)}
                  rows={3}
                  required
                  minLength={10}
                  maxLength={6000}
                  placeholder="Describe how this person should conduct the interview, what to probe, and what tone to keep. Hidden from the learner."
                  className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMoreOpen((open) => !open)}
                  aria-expanded={moreOpen}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <SlidersHorizontal className="size-3.5" aria-hidden />
                  More options (brief, rubric, timing, course)
                  <motion.span
                    animate={{ rotate: moreOpen ? 180 : 0 }}
                    transition={spring.highlight}
                    aria-hidden
                  >
                    <ChevronDown className="size-4" />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {moreOpen ? (
                    <motion.div
                      key="more-options"
                      initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
                      animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
                      exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
                      transition={transition.disclosure}
                      className="overflow-hidden"
                    >
                      <div className="mt-4 space-y-4 border-t border-border pt-4">
                        <div className="grid gap-4 md:grid-cols-3">
                          <div className="space-y-1.5">
                            <Label htmlFor="assigned-name">Interviewer name</Label>
                            <Input
                              id="assigned-name"
                              value={interviewerName}
                              onChange={(e) => setInterviewerName(e.target.value)}
                              placeholder="For example, Morgan"
                              maxLength={120}
                            />
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-sm font-medium text-foreground">Format</span>
                            <div
                              role="radiogroup"
                              aria-label="Interview format"
                              className="grid h-10 grid-cols-3 rounded-sm border border-border bg-background p-1"
                            >
                              {FORMAT_OPTIONS.map((option) => {
                                const active = mode === option.value;
                                return (
                                  <button
                                    key={option.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => setMode(option.value)}
                                    className={cn(
                                      "relative text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                                      active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                    )}
                                  >
                                    {active ? (
                                      <motion.span
                                        layoutId="format-segment-active"
                                        transition={spring.selection}
                                        className="absolute inset-0 rounded-[2px] bg-primary"
                                        aria-hidden
                                      />
                                    ) : null}
                                    <span className="relative z-10">{option.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label htmlFor="assigned-minutes">Minutes</Label>
                              <Input
                                id="assigned-minutes"
                                type="number"
                                min={2}
                                max={30}
                                value={maxMinutes}
                                onChange={(e) => setMaxMinutes(Number(e.target.value))}
                                className="tabular-nums"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="assigned-turns">Max turns</Label>
                              <Input
                                id="assigned-turns"
                                type="number"
                                min={2}
                                max={20}
                                value={maxTurns}
                                onChange={(e) => setMaxTurns(Number(e.target.value))}
                                className="tabular-nums"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="assigned-brief">Brief shown to learner</Label>
                            <textarea
                              id="assigned-brief"
                              value={learnerBrief}
                              onChange={(e) => setLearnerBrief(e.target.value)}
                              rows={2}
                              maxLength={2000}
                              placeholder="Short note the learner sees before clicking Start."
                              className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label htmlFor="assigned-rubric">Private grading rubric (hidden)</Label>
                            <textarea
                              id="assigned-rubric"
                              value={privateRubric}
                              onChange={(e) => setPrivateRubric(e.target.value)}
                              rows={2}
                              maxLength={4000}
                              placeholder="What makes a strong answer. Never shown to the learner."
                              className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-3">
                          <div className="space-y-1.5">
                            <Label htmlFor="assigned-opening">Opening line</Label>
                            <Input
                              id="assigned-opening"
                              value={opening}
                              onChange={(e) => setOpening(e.target.value)}
                              placeholder="Optional first question in character"
                              maxLength={600}
                            />
                          </div>

                          {courses.length > 0 ? (
                            <div className="space-y-1.5">
                              <Label htmlFor="assigned-course">Attach to course</Label>
                              <select
                                id="assigned-course"
                                value={courseId}
                                onChange={(e) => setCourseId(e.target.value)}
                                className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm"
                              >
                                <option value="">Standalone</option>
                                {courses.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : null}

                          {classes.length > 0 ? (
                            <div className="space-y-1.5">
                              <Label htmlFor="assigned-class">Assign to class</Label>
                              <select
                                id="assigned-class"
                                value={classId}
                                onChange={(e) => setClassId(e.target.value)}
                                className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm"
                              >
                                <option value="">None</option>
                                {classes.map((cls) => (
                                  <option key={cls.id} value={cls.id}>
                                    {cls.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <motion.div
                  whileTap={reduce ? undefined : { transform: `scale(${scale.press})` }}
                  transition={spring.press}
                >
                  <Button type="submit" disabled={saving}>
                    {saving ? "Creating..." : "Create interview"}
                  </Button>
                </motion.div>
                {interviews.length > 0 ? (
                  <Button type="button" variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                    Cancel
                  </Button>
                ) : null}
              </div>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {liveStatus && !formOpen ? (
        <p className="text-sm font-medium text-ok">{liveStatus}</p>
      ) : null}

      {interviews.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border bg-background">
            <Mic className="size-5 text-muted-foreground" aria-hidden />
          </span>
          <h2 className="mt-4 text-base font-semibold">No mock interviews yet</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            Create your first interview above. You get a direct link to share with a learner right away.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {interviews.map((item) => {
              const expanded = expandedId === item.id;
              const roleDisplay = item.interviewerName
                ? `${item.interviewerName}, ${item.interviewerRole}`
                : item.interviewerRole;
              return (
                <motion.li
                  key={item.id}
                  layout="position"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, filter: blur.surface, transform: "translateY(6px)" }}
                  animate={{ opacity: 1, filter: "blur(0px)", transform: "translateY(0px)" }}
                  exit={{ opacity: 0, filter: blur.surface }}
                  transition={spring.reflow}
                  className={cn(
                    "flex flex-col gap-4 rounded-lg border border-border bg-card p-5",
                    !item.isActive && "opacity-75"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 text-lg font-semibold leading-snug tracking-tight text-foreground">
                      {item.title}
                    </h2>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!item.isActive ? <Badge variant="outline">Paused</Badge> : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void toggleActive(item)}
                        title={item.isActive ? "Pause interview" : "Activate interview"}
                        aria-label={item.isActive ? `Pause ${item.title}` : `Activate ${item.title}`}
                        className="size-8 p-0 text-muted-foreground hover:text-foreground"
                      >
                        {item.isActive ? (
                          <Pause className="size-4" aria-hidden />
                        ) : (
                          <Play className="size-4" aria-hidden />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      <UserRound className="size-4 shrink-0 text-primary" aria-hidden />
                      <span className="truncate">{roleDisplay}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      {item.learnerEmail ? (
                        <Mail className="size-4 shrink-0" aria-hidden />
                      ) : (
                        <Link2 className="size-4 shrink-0" aria-hidden />
                      )}
                      <span className="truncate">{item.learnerEmail ?? "Anyone with the link"}</span>
                    </p>
                    <p className="flex items-center gap-4 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="size-4 shrink-0" aria-hidden />
                        {item.maxMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="size-4 shrink-0" aria-hidden />
                        {item.completedCount}/{item.attemptCount} done
                      </span>
                    </p>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={item.launchPath}
                      target="_blank"
                      className={buttonVariants({ size: "sm" })}
                    >
                      Open
                      <ExternalLink className="size-3.5" aria-hidden />
                    </Link>
                    <CopyLinkButton
                      copied={copiedId === item.id}
                      onClick={() => void copyLaunchUrl(item)}
                    />
                  </div>

                  {item.recentSessions.length > 0 ? (
                    <div className="border-t border-border pt-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : item.id)}
                        aria-expanded={expanded}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {item.recentSessions.length}{" "}
                        {item.recentSessions.length === 1 ? "attempt" : "attempts"}
                        <motion.span
                          animate={{ rotate: expanded ? 180 : 0 }}
                          transition={spring.highlight}
                          aria-hidden
                        >
                          <ChevronDown className="size-3.5" />
                        </motion.span>
                      </button>

                      <AnimatePresence initial={false}>
                        {expanded ? (
                          <motion.div
                            key="attempts"
                            initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
                            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
                            exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
                            transition={transition.disclosure}
                            className="overflow-hidden"
                          >
                            <div className="mt-2.5 space-y-2">
                              {item.recentSessions.map((session) => (
                                <div
                                  key={session.id}
                                  className="rounded-sm border border-border bg-background p-2.5 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate font-medium text-foreground">
                                      {session.learnerName ?? session.learnerEmail}
                                    </span>
                                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                                      {typeof session.score === "number" ? (
                                        <span className="rounded bg-secondary px-1.5 py-0.5 font-semibold text-primary">
                                          {session.score}/100
                                        </span>
                                      ) : null}
                                      <span className="text-muted-foreground">
                                        {session.turnCount} turns
                                      </span>
                                    </div>
                                  </div>
                                  {session.summary?.headline ? (
                                    <p className="mt-1 text-muted-foreground">{session.summary.headline}</p>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  ) : null}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

export function AssignedInterviewsManager(props: {
  initialInterviews: MentorAssignedInterviewView[];
  courses: CourseOption[];
  classes: ClassOption[];
}) {
  return (
    <ReducedMotionConfig>
      <AssignedInterviewsManagerInner {...props} />
    </ReducedMotionConfig>
  );
}
