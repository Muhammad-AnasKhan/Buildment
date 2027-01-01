"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api-client";
import type { LearnerAssignedInterviewView } from "@/shared/api/assigned-interviews";
import { interviewCatalog, type AttemptView, type InterviewAccessView } from "@/shared/api/interviews";
import { VoiceRoom } from "../../voice-room";

export function AssignedTokenRoom({ token }: { token: string }) {
  const router = useRouter();
  const [assigned, setAssigned] = useState<LearnerAssignedInterviewView | null>(null);
  const [resumed, setResumed] = useState<AttemptView | null>(null);
  const [access, setAccess] = useState<InterviewAccessView | null>(null);
  const [inactivitySeconds, setInactivitySeconds] = useState(60);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" } as const;
    Promise.all([
      apiFetch<{ interview: LearnerAssignedInterviewView }>(`/api/v1/voice/assigned/${encodeURIComponent(token)}`, options),
      apiFetch<{ attempt: AttemptView | null }>("/api/v1/interviews/attempts/active", options).catch(() => ({ attempt: null })),
      apiFetch<unknown>("/api/v1/interviews/tracks", options).catch(() => null),
      apiFetch<InterviewAccessView>("/api/v1/interviews/access", options).catch(() => null),
    ])
      .then(([assignedRes, activeRes, catalogRaw, accessRes]) => {
        if (controller.signal.aborted) return;
        const item = assignedRes.interview;
        setAssigned(item);
        setAccess(accessRes);
        const active = activeRes.attempt;
        if (active && active.assignedInterviewId === item.id) {
          setResumed(active);
        }
        if (catalogRaw) {
          const parsed = interviewCatalog.safeParse(catalogRaw);
          if (parsed.success && parsed.data.tracks[0]) {
            setInactivitySeconds(parsed.data.tracks[0].inactivityTimeoutSeconds);
          }
        }
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load this assigned interview.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  if (loading) {
    return (
      <div role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Loading your interview...
      </div>
    );
  }

  if (error || !assigned) {
    return (
      <div role="alert" className="space-y-4 rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">{error ?? "Interview not found."}</p>
        <Link
          href="/interviews"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to interviews
        </Link>
      </div>
    );
  }

  return (
    <VoiceRoom
      key={`assigned:${assigned.id}`}
      target={{
        kind: "assigned",
        assigned,
        inactivityTimeoutSeconds: resumed?.inactivitySeconds ?? inactivitySeconds,
      }}
      resumed={resumed}
      access={access}
      leave={() => router.push("/interviews")}
    />
  );
}
