"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Link2, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LocalDate } from "@/components/classes/local-date";
import { apiFetch } from "@/lib/api-client";
import { copyToClipboard } from "@/lib/clipboard";
import { APPROVAL_SENT_MESSAGE, isHeldForApproval, organizationErrorText } from "@/lib/organizations";
import type { ApprovalPendingResult } from "@/shared/api/approvals";
import type { OrganizationClassOnlyStudentRow, OrganizationDetail, OrganizationInviteRow } from "@/shared/api/organizations";

/** Same search and class filter as the members table above it. */
export function filterClassOnlyStudents(rows: OrganizationClassOnlyStudentRow[], search: string, classFilter: string) {
  const needle = search.trim().toLowerCase();
  return rows.filter((row) => {
    const matchesSearch = !needle || row.name.toLowerCase().includes(needle) || Boolean(row.email?.toLowerCase().includes(needle));
    const matchesClass = classFilter === "ALL" ? true : classFilter === "UNASSIGNED" ? false : row.classIds.includes(classFilter);
    return matchesSearch && matchesClass;
  });
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function CopyInviteLink({ url, name }: { url: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const ok = await copyToClipboard(url);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button type="button" variant="ghost" size="xs" onClick={() => void copy()} aria-label={`Copy invite link for ${name}`}>
      {copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}

/**
 * Students who joined one of the organisation's classes with its code but are not members. They are listed so
 * the people running those classes can see them; an admin can invite them, and they join when they accept.
 */
export function ClassOnlyStudents({ detail, rows }: { detail: OrganizationDetail; rows: OrganizationClassOnlyStudentRow[] }) {
  const router = useRouter();
  const isAdmin = detail.viewerRole === "ADMIN";
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Invites created here, so the link shows at once; after a refresh they come from detail.invites.
  const [created, setCreated] = useState<Record<string, string>>({});

  if (rows.length === 0) return null;

  const classNames = new Map(detail.classes.map((item) => [item.id, item.name]));
  const memberWord = detail.type === "COMPANY" ? "employees" : "students";
  const groupWord = detail.type === "COMPANY" ? "team" : "class";
  const openInviteFor = (email: string | null) => {
    if (!email) return null;
    const lower = email.toLowerCase();
    return created[lower] ?? detail.invites.find((invite) => invite.role === "LEARNER" && invite.email?.toLowerCase() === lower)?.url ?? null;
  };

  const invite = async (row: OrganizationClassOnlyStudentRow) => {
    if (!row.email) return;
    setBusyId(row.userId);
    setError(null);
    setNotice(null);
    try {
      const result = await apiFetch<OrganizationInviteRow | ApprovalPendingResult>(`/api/v1/organizations/${encodeURIComponent(detail.id)}/invites`, {
        method: "POST",
        json: { role: "LEARNER", email: row.email },
      });
      if (isHeldForApproval(result)) setNotice(APPROVAL_SENT_MESSAGE);
      else {
        setCreated((current) => ({ ...current, [row.email!.toLowerCase()]: result.url }));
        setNotice(`Invite created for ${row.name}. Copy the link and send it to them; they join when they accept.`);
      }
      router.refresh();
    } catch (err) {
      setError(organizationErrorText(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="class-only-heading" className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(10_15_44/4%)]">
      <div className="border-b border-border/70 px-4 py-3">
        <h3 id="class-only-heading" className="text-sm font-semibold text-foreground">
          In a {groupWord}, not in the organisation ({rows.length})
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          These {memberWord} joined with a {groupWord} code. They can use their {groupWord}&apos;s courses, but members-only courses and member pricing don&apos;t apply to them
          {isAdmin ? " until they accept an invite." : ". An organisation admin can invite them."}
        </p>
      </div>

      {error ? <p role="alert" className="px-4 pt-3 text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="px-4 pt-3 text-sm text-muted-foreground">{notice}</p> : null}

      <ul className="divide-y divide-border/70">
        {rows.map((row) => {
          const link = openInviteFor(row.email);
          const classes = row.classIds
            .map((id) => ({ id, name: classNames.get(id) }))
            .filter((entry): entry is { id: string; name: string } => Boolean(entry.name));
          return (
            <li key={row.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar size="default">
                  {row.image ? <AvatarImage src={row.image} alt="" /> : null}
                  <AvatarFallback className="bg-muted text-xs font-medium text-foreground">{initialsFor(row.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-medium text-foreground">
                    {row.name}
                    <Badge variant="outline">Class only</Badge>
                  </p>
                  {row.email ? <p className="truncate text-xs text-muted-foreground">{row.email}</p> : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {classes.map(({ id, name }) => (
                  <span key={id} className="inline-flex max-w-44 truncate rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs text-foreground">{name}</span>
                ))}
              </div>
              <p className="w-28 text-xs text-muted-foreground">
                Joined <LocalDate iso={row.joinedAt} />
              </p>
              {isAdmin ? (
                <div className="flex w-full justify-end gap-2 sm:w-auto">
                  {link ? (
                    <>
                      <Badge variant="secondary">Invited</Badge>
                      <CopyInviteLink url={link} name={row.name} />
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={!row.email || busyId !== null}
                      loading={busyId === row.userId}
                      onClick={() => void invite(row)}
                      aria-label={`Invite ${row.name} to the organisation`}
                    >
                      <UserPlus className="size-3.5" />
                      Invite to organisation
                    </Button>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
