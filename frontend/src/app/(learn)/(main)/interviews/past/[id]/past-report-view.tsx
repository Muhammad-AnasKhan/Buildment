"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { PastReport } from "@/components/voice/past-sessions";
import { ApiError } from "@/lib/api-client";
import { getVoiceSession } from "@/lib/voice-client";
import type { VoiceSessionView } from "@/shared/voice/api";

export function PastReportView({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<VoiceSessionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getVoiceSession(sessionId)
      .then((loaded) => {
        if (!active) return;
        setSession(loaded);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load this interview report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <div role="status" className="border border-border bg-card p-6 text-sm text-muted-foreground">
        Loading your interview report...
      </div>
    );
  }

  if (error || !session) {
    return (
      <div role="alert" className="space-y-4 border border-border bg-card p-6">
        <p className="text-sm text-destructive">{error ?? "Interview report not found."}</p>
        <Link
          href="/interviews/history"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-primary underline underline-offset-4"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to interview history
        </Link>
      </div>
    );
  }

  return (
    <PastReport
      session={session}
      backLabel="Back to interview history"
      onBack={() => router.push("/interviews/history")}
      onFinished={setSession}
    />
  );
}
