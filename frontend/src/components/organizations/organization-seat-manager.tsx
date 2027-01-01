"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Field, Panel, selectClass } from "@/components/organizations/organization-ui";
import type { OrganizationDetail } from "@/shared/api/organizations";

type Pool = { course: { id: string; title: string; assignable: boolean; freeForOrganization: boolean; pricingType: "FREE" | "PAID"; priceCents: number; currency: string }; purchased: number; assigned: number; remaining: number; holders: Array<{ userId: string; name: string }> };

export function OrganizationSeatManager({ detail }: { detail: OrganizationDetail }) {
  const [pools, setPools] = useState<Pool[]>([]);
  const [targetType, setTargetType] = useState<"member" | "class">("member");
  const [courseId, setCourseId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The `courseId:userId` waiting for the admin to confirm. */
  const [takingBack, setTakingBack] = useState<string | null>(null);
  const base = `/api/v1/organizations/${encodeURIComponent(detail.id)}`;
  const refresh = useCallback(async () => {
    const next = await apiFetch<Pool[]>(`${base}/seats`);
    setPools(next);
    setCourseId((prev) => prev || next[0]?.course.id || "");
  }, [base]);
  useEffect(() => {
    let active = true;
    apiFetch<Pool[]>(`${base}/seats`)
      .then((next) => {
        if (!active) return;
        setPools(next);
        setCourseId((prev) => prev || next[0]?.course.id || "");
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load seats.");
      });
    return () => { active = false; };
  }, [base]);
  const targets = targetType === "member" ? detail.members.map((member) => ({ id: member.userId, name: member.name })) : detail.classes.map((item) => ({ id: item.id, name: item.name }));
  async function assign() {
    setBusy(true); setError(null);
    try {
      await apiFetch(`${base}/seats/${targetType === "member" ? "members" : "classes"}`, { method: "POST", json: targetType === "member" ? { courseId, userId: targetId } : { courseId, classId: targetId } });
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not assign seat."); }
    finally { setBusy(false); }
  }
  async function takeBack(poolCourseId: string, userId: string) {
    setBusy(true); setError(null);
    try {
      await apiFetch(`${base}/seats/members/${encodeURIComponent(userId)}?courseId=${encodeURIComponent(poolCourseId)}`, { method: "DELETE" });
      setTakingBack(null);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not take the seat back."); }
    finally { setBusy(false); }
  }
  const assignable = pools.filter((pool) => pool.course.assignable);
  return <Panel title="Seats for external courses" description="Seats you bought or were given for courses outside your own. Assign them to a member or a class.">
    {pools.length ? <>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border">{pools.map((pool) => <li key={pool.course.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0"><p className="font-medium">{pool.course.title}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge variant={pool.course.freeForOrganization ? "default" : "secondary"}>{pool.course.freeForOrganization ? "Free for your organization" : pool.course.pricingType === "PAID" ? `Paid · ${pool.course.currency} ${(pool.course.priceCents / 100).toFixed(2)}` : "Free"}</Badge>
            {pool.course.assignable ? null : <Badge variant="destructive">Not assignable</Badge>}
          </div></div>
        <p className="text-sm tabular-nums text-muted-foreground"><span className="font-bold text-foreground">{pool.remaining}</span> of {pool.purchased} seats left · {pool.assigned} assigned</p>
        {pool.holders?.length ? <details className="group w-full pt-1">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-4 shrink-0 transition-transform duration-150 group-open:rotate-180" aria-hidden />
            <span>Who has a seat ({pool.holders.length})</span>
          </summary>
          <ul className="mt-2 divide-y divide-border/70">{pool.holders.map((holder) => {
            const key = `${pool.course.id}:${holder.userId}`;
            return <li key={holder.userId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 break-words">{holder.name}</span>
              {takingBack === key ? <div role="alertdialog" aria-label={`Take back ${holder.name}'s seat`} className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-2.5 py-1.5">
                <span className="text-muted-foreground">They lose access to this course.</span>
                <Button size="xs" variant="destructive" disabled={busy} loading={busy} onClick={() => takeBack(pool.course.id, holder.userId)}>Take back</Button>
                <Button size="xs" variant="ghost" disabled={busy} onClick={() => setTakingBack(null)}>Cancel</Button>
              </div> : <Button size="xs" variant="outline" disabled={busy} aria-label={`Take back ${holder.name}'s seat`} onClick={() => setTakingBack(key)}>Take back seat</Button>}
            </li>;
          })}</ul>
        </details> : null}
      </li>)}</ul>
      {assignable.length ? <div className="grid gap-3 rounded-xl bg-muted/40 p-4 sm:grid-cols-2 lg:grid-cols-[8rem_1fr_1fr_auto] lg:items-end">
        <Field label="Assign to"><select aria-label="Seat target type" className={`${selectClass} w-full`} value={targetType} onChange={(e) => { setTargetType(e.target.value as "member" | "class"); setTargetId(""); }}><option value="member">Member</option><option value="class">Class</option></select></Field>
        <Field label="Course"><select aria-label="Course" className={`${selectClass} w-full`} value={courseId} onChange={(e) => setCourseId(e.target.value)}>{assignable.map((pool) => <option key={pool.course.id} value={pool.course.id}>{pool.course.title}</option>)}</select></Field>
        <Field label={targetType === "member" ? "Member" : "Class"}><select aria-label="Member or class" className={`${selectClass} w-full`} value={targetId} onChange={(e) => setTargetId(e.target.value)}><option value="">Choose {targetType}</option>{targets.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}</select></Field>
        <Button disabled={busy || !targetId || !courseId} loading={busy} onClick={assign}>Assign seat</Button>
      </div> : <p className="text-sm text-muted-foreground">The platform has turned off assignment for these courses.</p>}
    </> : <EmptyState>No seats yet. Buy seats in Billing, or accept a course another organization shares with you.</EmptyState>}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </Panel>;
}
