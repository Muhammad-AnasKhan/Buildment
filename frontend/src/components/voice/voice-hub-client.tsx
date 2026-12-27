"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Brain, Code2, Flame, type LucideIcon } from "lucide-react";
import { VoiceAiWidget } from "@/components/voice/VoiceAiWidget";
import { PastSessions } from "@/components/voice/past-sessions";
import { TopicArt } from "@/components/voice/topic-art";
import { topicsFor } from "@/components/voice/voice-topics";
import { useUrlStep } from "@/lib/use-url-step";
import { VOICE_MODE_META, type VoiceMode } from "@/shared/voice/modes";
import { cn } from "@/lib/utils";

// Every step is in the address (/voice?mode=recall&topic=css-layout), so the browser's Back closes one step at a time.

type TutorMode = Exclude<VoiceMode, "interview">;

/** Mock interviews have a page of their own: /mock-interviews. */
const TUTOR_MODES: readonly { id: TutorMode; title: string; blurb: string; icon: LucideIcon; tile: string }[] = [
  {
    id: "learn-new",
    title: "Learn something new",
    blurb: "A tutor checks what you know, explains one idea at a time, and draws it on a board.",
    icon: BookOpen,
    tile: "bg-primary text-primary-foreground",
  },
  {
    id: "scenario",
    title: "Handle a scenario",
    blurb: "A real problem unfolds. Say what you would check and do, and the situation changes as you go.",
    icon: Flame,
    tile: "bg-brand-yellow text-foreground",
  },
  {
    id: "exercise",
    title: "Talk through an exercise",
    blurb: "Explain your approach out loud. Get hints that guide you without giving the answer away.",
    icon: Code2,
    tile: "bg-primary text-primary-foreground",
  },
  {
    id: "recall",
    title: "Recall check",
    blurb: "Answer short questions from memory with no notes, then see what stuck.",
    icon: Brain,
    tile: "bg-brand-yellow text-foreground",
  },
];

const CUSTOM_PLACEHOLDER: Record<VoiceMode, string> = {
  "learn-new": "For example: how Kubernetes networking works",
  scenario: "For example: the database ran out of connections",
  interview: "For example: junior Python developer",
  exercise: "For example: reverse a linked list",
  recall: "For example: the HTTP status codes",
};

/** ?topic= for a topic the learner typed. The text itself stays out of the address. */
const OWN_TOPIC = "own";

/** Goes from the address together with the mode. */
const MODE_DETAILS = ["topic"] as const;

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 items-center gap-2 border border-border bg-card px-3 text-sm font-bold text-foreground outline-none transition-colors hover:border-foreground focus-visible:outline-3 focus-visible:outline-focus"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {label}
    </button>
  );
}

/** One mode: every topic at once, then the call. */
function ModeTopics({ mode, title, path, initialTopic, back, backLabel, saved }: {
  mode: VoiceMode;
  /** Heading above the topics. */
  title: string;
  /** This page's address without the topic, for the way back after signing in. */
  path: string;
  initialTopic?: string;
  /** Shown above the topics: the way back to the modes. */
  back?: ReactNode;
  /** The way back from a call to the topics. */
  backLabel: string;
  /** Where a finished call's report can be read again. */
  saved: string;
}) {
  const [topicInUrl, setTopicInUrl] = useUrlStep("topic", initialTopic ?? null);
  const [ownTopic, setOwnTopic] = useState("");
  const [done, setDone] = useState(false);
  const topics = topicsFor(mode);
  const own = topicInUrl === OWN_TOPIC ? ownTopic.trim() : "";
  const topic = topics.find((t) => t.id === topicInUrl) ?? null;

  const open = (id: string) => {
    setDone(false);
    setTopicInUrl(id);
  };

  if (topic || own) {
    const { label } = VOICE_MODE_META[mode];
    return (
      <div className="space-y-6">
        <BackButton label={backLabel} onClick={() => setTopicInUrl(null)} />
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-heading text-2xl font-bold text-foreground">{topic?.label ?? own}</h2>
          {topic ? <p className="mt-2 text-base text-muted-foreground">{topic.topic}</p> : null}
        </div>
        <VoiceAiWidget
          mode={mode}
          variant="split"
          startStyle="button"
          returnTo={topic ? `${path}${path.includes("?") ? "&" : "?"}topic=${topic.id}` : path}
          title={topic?.title ?? `${label}: ${own.slice(0, 60)}`}
          topic={topic?.topic ?? own}
          opening={topic?.opening}
          initialBoard={topic?.initialBoard ?? null}
          onComplete={() => setDone(true)}
        />
        {done ? <p className="text-center text-base text-muted-foreground">Your report is saved. Find it any time under {saved}.</p> : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {back}
      <h2 className="font-heading text-2xl font-bold text-foreground">{title}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {topics.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => open(t.id)}
              className="group flex h-full w-full items-stretch border border-border bg-card text-left outline-none transition-colors hover:border-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus sm:flex-col"
            >
              <TopicArt id={t.id} mode={mode} className="w-28 shrink-0 self-stretch object-cover sm:aspect-video sm:w-full" />
              <span className="min-w-0 flex-1 p-4">
                <span className="block text-lg font-bold leading-snug text-foreground">{t.label}</span>
                <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.topic}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="border border-border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ownTopic.trim()) open(OWN_TOPIC);
        }}
      >
        <label htmlFor="voice-own-topic" className="block text-lg font-bold text-foreground">
          Your own topic
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="voice-own-topic"
            type="text"
            value={ownTopic}
            onChange={(event) => setOwnTopic(event.target.value)}
            placeholder={CUSTOM_PLACEHOLDER[mode]}
            maxLength={140}
            className="min-h-11 w-full flex-1 border border-border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-focus"
          />
          <button
            type="submit"
            disabled={!ownTopic.trim()}
            className="min-h-11 shrink-0 bg-primary px-5 text-base font-bold text-primary-foreground outline-none transition-opacity focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-40"
          >
            Use this topic
          </button>
        </div>
      </form>
    </div>
  );
}

/** The on-call tutors: pick a mode, pick a topic, call. */
export function VoiceHubClient({ initialMode = null, initialTopic }: { initialMode?: VoiceMode | null; initialTopic?: string }) {
  const [modeInUrl, setModeInUrl] = useUrlStep("mode", initialMode, MODE_DETAILS);
  const mode = TUTOR_MODES.find((m) => m.id === modeInUrl) ?? null;
  const topRef = useRef<HTMLDivElement>(null);
  const move = (next: TutorMode | null) => {
    setModeInUrl(next);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  return (
    <div ref={topRef} className="scroll-mt-6">
      {mode ? (
        <ModeTopics
          key={mode.id}
          mode={mode.id}
          title={mode.title}
          path={`/voice?mode=${mode.id}`}
          initialTopic={initialTopic}
          back={<BackButton label="All modes" onClick={() => move(null)} />}
          backLabel="All topics"
          saved="Past calls"
        />
      ) : (
        <PastSessions kind="tutors" title="Past calls" backLabel="Back">
          <h2 className="font-heading text-2xl font-bold text-foreground">What do you want to do?</h2>
          <ul className="mt-5 divide-y divide-border border border-border bg-card">
            {TUTOR_MODES.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => move(m.id)}
                  className="group flex w-full items-center gap-4 p-4 text-left outline-none transition-colors hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus"
                >
                  <span className={cn("flex size-12 shrink-0 items-center justify-center", m.tile)}>
                    <m.icon className="size-6" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold text-foreground">{m.title}</span>
                    <span className="block text-sm text-muted-foreground">{m.blurb}</span>
                  </span>
                  <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </PastSessions>
      )}
    </div>
  );
}

/** Mock interviews: pick one, answer out loud, and read every past report again. */
export function MockInterviewClient({ initialTopic }: { initialTopic?: string }) {
  return (
    <PastSessions kind="interviews" title="Past interviews" backLabel="All interviews">
      <ModeTopics
        mode="interview"
        title="Pick an interview"
        path="/mock-interviews"
        initialTopic={initialTopic}
        backLabel="All interviews"
        saved="Past interviews"
      />
    </PastSessions>
  );
}
