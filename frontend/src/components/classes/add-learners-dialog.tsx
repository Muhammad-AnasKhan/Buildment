"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, UserPlus, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { errorText } from "@/lib/classes";
import type { AddClassLearnersResult, ClassLearnerCandidate, ClassLearnerCandidatesView } from "@/shared/api/classes";

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Every distinct email in pasted text (a list, a CSV column, an email signature block...). */
export function emailsIn(raw: string): string[] {
  return [...new Set((raw.match(EMAIL_RE) ?? []).map((value) => value.toLowerCase()))].slice(0, 200);
}

/** One line per outcome, for the result shown after adding. */
export function describeAddResult(result: AddClassLearnersResult): string[] {
  const names = (rows: ClassLearnerCandidate[]) => rows.map((row) => row.name).join(", ");
  const lines: string[] = [];
  if (result.added.length) lines.push(`Added ${result.added.length} ${result.added.length === 1 ? "learner" : "learners"}: ${names(result.added)}.`);
  if (result.alreadyInClass.length) lines.push(`Already in this class: ${names(result.alreadyInClass)}.`);
  if (result.noSeat.length) lines.push(`Not added, no organisation seat left: ${names(result.noSeat)}.`);
  if (result.notFound.length) {
    lines.push(`Not one of the organisation's learners: ${result.notFound.join(", ")}. Invite them to the organisation first, or share the join link.`);
  }
  if (result.skippedIds.length) lines.push(`${result.skippedIds.length} selected ${result.skippedIds.length === 1 ? "person is" : "people are"} no longer a learner in the organisation.`);
  return lines.length ? lines : ["No one was added."];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/** Opens the "Add learners" dialog. The dialog itself is rendered once by the page, see `AddLearnersDialog`. */
export function AddLearnersButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" size="sm" onClick={onClick}>
      <UserPlus className="size-4" aria-hidden />
      Add learners
    </Button>
  );
}

/**
 * "Add learners" for an organisation class: pick from the organisation's learners or paste their emails.
 * People outside the organisation are not offered; they join with the class link or an organisation invite.
 * The parent owns `open` and keeps this mounted in one place, so the result of an add stays on screen when
 * the page refreshes and the roster swaps its empty state for the student table.
 */
export function AddLearnersDialog({
  classId,
  organizationName,
  open,
  onOpenChange,
}: {
  classId: string;
  organizationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const searchId = useId();
  const pasteId = useId();
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<ClassLearnerCandidate[]>([]);
  const [canAddByEmail, setCanAddByEmail] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selected, setSelected] = useState<Map<string, ClassLearnerCandidate>>(new Map());
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string[] | null>(null);
  // Bumped after an add so the list drops the people just added.
  const [reloadKey, setReloadKey] = useState(0);
  // Guards against stale "Load more" responses after search/reload changes.
  const requestIdRef = useRef(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Search the organisation's learners as the mentor types (debounced).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const reqId = ++requestIdRef.current;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const q = query.trim();
        const view = await apiFetch<ClassLearnerCandidatesView>(
          `/api/v1/teach/classes/${encodeURIComponent(classId)}/learner-candidates${q ? `?q=${encodeURIComponent(q)}` : ""}`,
        );
        if (!cancelled && requestIdRef.current === reqId) {
          setCandidates(view.candidates);
          setCanAddByEmail(view.canAddByEmail);
          setHasMore(view.hasMore);
          setNextOffset(view.nextOffset);
        }
      } catch (err) {
        if (!cancelled && requestIdRef.current === reqId) setError(errorText(err));
      } finally {
        if (!cancelled && requestIdRef.current === reqId) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, classId, reloadKey]);

  const loadMore = async () => {
    if (!hasMore || nextOffset === null || loading || loadingMore) return;
    const reqId = requestIdRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const params = new URLSearchParams({ offset: String(nextOffset) });
      const q = query.trim();
      if (q) params.set("q", q);
      const view = await apiFetch<ClassLearnerCandidatesView>(
        `/api/v1/teach/classes/${encodeURIComponent(classId)}/learner-candidates?${params.toString()}`,
      );
      if (requestIdRef.current !== reqId) return;
      setCandidates((current) => {
        const seen = new Set(current.map((row) => row.userId));
        return [...current, ...view.candidates.filter((row) => !seen.has(row.userId))];
      });
      setCanAddByEmail(view.canAddByEmail);
      setHasMore(view.hasMore);
      setNextOffset(view.nextOffset);
    } catch (err) {
      if (requestIdRef.current === reqId) setError(errorText(err));
    } finally {
      if (requestIdRef.current === reqId) setLoadingMore(false);
    }
  };

  const reset = () => {
    requestIdRef.current++;
    setQuery("");
    setHasMore(false);
    setNextOffset(null);
    setLoadingMore(false);
    setSelected(new Map());
    setPasted("");
    setError(null);
    setResult(null);
  };
  const close = () => {
    onOpenChange(false);
    reset();
  };
  const toggle = (row: ClassLearnerCandidate) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(row.userId)) next.delete(row.userId);
      else next.set(row.userId, row);
      return next;
    });

  const emails = emailsIn(pasted);
  const effectiveEmails = canAddByEmail ? emails : [];
  const total = selected.size + effectiveEmails.length;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!total) {
      setError(canAddByEmail ? "Pick at least one learner or paste an email." : "Pick at least one learner.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const added = await apiFetch<AddClassLearnersResult>(`/api/v1/teach/classes/${encodeURIComponent(classId)}/members`, {
        method: "POST",
        json: { userIds: [...selected.keys()], emails: effectiveEmails },
      });
      setResult(describeAddResult(added));
      setSelected(new Map());
      setPasted("");
      setQuery("");
      setReloadKey((key) => key + 1);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-foreground/40 backdrop:backdrop-blur-[2px] open:flex open:items-end open:justify-center sm:open:items-center sm:open:p-4"
    >
      <form
        onSubmit={(event) => void submit(event)}
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-card text-card-foreground shadow-2xl sm:max-h-[min(40rem,90dvh)] sm:max-w-lg sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold">Add learners</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              From {organizationName}&apos;s learners. Someone outside the organisation joins with the class link or an organisation invite.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Close" onClick={close}>
            <X className="size-4" aria-hidden />
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {result ? (
            <div role="status" className="space-y-1 rounded-xl border border-border bg-muted/30 p-3 text-sm">
              {result.map((line) => <p key={line}>{line}</p>)}
            </div>
          ) : null}

          <div className="space-y-2">
            <label htmlFor={searchId} className="text-sm font-medium">Find learners</label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={canAddByEmail ? "Search by name or email" : "Search by name"}
                className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-8 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
            </div>
            <fieldset aria-busy={loading} className="max-h-60 overflow-y-auto rounded-xl border border-border">
              <legend className="sr-only">Learners not in this class</legend>
              {candidates.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  {loading ? "Searching..." : query.trim() ? "No learner matches that search." : "Every learner in the organisation is already in this class."}
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-border/70">
                    {candidates.map((row) => (
                      <li key={row.userId}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/30">
                          <input type="checkbox" checked={selected.has(row.userId)} onChange={() => toggle(row)} className="size-4 accent-primary" />
                          <Avatar size="sm">
                            {row.image ? <AvatarImage src={row.image} alt="" /> : null}
                            <AvatarFallback className="bg-muted text-[10px] font-medium">{initialsFor(row.name)}</AvatarFallback>
                          </Avatar>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{row.name}</span>
                            {row.email ? <span className="block truncate text-xs text-muted-foreground">{row.email}</span> : null}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {hasMore ? (
                    <div className="border-t border-border/70 p-2 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        loading={loadingMore}
                        disabled={loadingMore || loading}
                        onClick={() => void loadMore()}
                      >
                        Load more learners
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </fieldset>
          </div>

          {canAddByEmail ? (
            <div className="space-y-2">
              <label htmlFor={pasteId} className="text-sm font-medium">Or paste emails</label>
              <textarea
                id={pasteId}
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
                rows={3}
                placeholder="ada@school.edu, ben@school.edu"
                aria-describedby={`${pasteId}-hint`}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
              <p id={`${pasteId}-hint`} className="text-xs text-muted-foreground">
                {emails.length ? `${emails.length} ${emails.length === 1 ? "email" : "emails"} found. ` : ""}Only the organisation&apos;s learners are added.
              </p>
            </div>
          ) : null}

          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border/70 px-5 py-3">
          <Button type="button" variant="ghost" size="sm" onClick={close}>
            {result ? "Done" : "Cancel"}
          </Button>
          <Button type="submit" size="sm" loading={busy} disabled={busy || total === 0}>
            {total ? `Add ${total} ${total === 1 ? "learner" : "learners"}` : "Add learners"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
