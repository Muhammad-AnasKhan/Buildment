"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import type { TimingSettings } from "@/shared/api/interview-settings";

function Seconds({ label, value, fallback }: { label: string; value: number | null; fallback?: number }) {
  return <label className="grid gap-1 font-medium">
    {label}
    <input type="number" name="seconds" className="rounded-md border bg-background px-3 py-2"
      defaultValue={value ?? ""} placeholder={fallback ? "Default · " + fallback : undefined}
      required={fallback === undefined} min={1} max={2147483647} step={1} />
  </label>;
}

export function TimingEditor({ initial }: { initial: TimingSettings }) {
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function save(event: FormEvent<HTMLFormElement>, label: string, field: string, trackId?: string) {
    event.preventDefault();
    if (busy) return;
    const input = new FormData(event.currentTarget).get("seconds");
    const json = trackId ? { scope: "track", trackId, durationSeconds: input === "" ? null : Number(input) }
      : { scope: "global", [field]: Number(input) };
    setBusy(true);
    setNotice("Saving " + label + "…");
    try {
      const updated = await apiFetch<TimingSettings>("/api/v1/interviews/settings", { method: "PATCH", json });
      setSettings(updated);
      setNotice(label + " saved.");
    } catch {
      setNotice("Could not confirm the change. Refresh to check the saved value.");
    } finally {
      setBusy(false);
    }
  }

  function editor(label: string, field: string, value: number | null, trackId?: string) {
    return <form key={(trackId ?? field) + ":" + value} onSubmit={e => save(e, label, field, trackId)}
      className="flex flex-wrap items-end gap-3 border-b py-4">
      <Seconds label={label} value={value} fallback={trackId ? settings.defaultDurationSeconds : undefined} />
      <Button type="submit" disabled={busy} aria-label={"Save " + label}>Save</Button>
      <span className="pb-2 text-sm text-muted-foreground">Saved · {value ?? settings.defaultDurationSeconds}s{value === null && " (default)"}</span>
    </form>;
  }
  return <div className="space-y-5">
    <p className="sticky top-2 rounded-md bg-card px-3 py-2" role="status">{notice || "Enter whole seconds. 1,500 seconds equals 25 minutes."}</p>
    <h2 className="text-xl font-semibold">Platform defaults</h2>
    {editor("Duration (seconds)", "defaultDurationSeconds", settings.defaultDurationSeconds)}
    {editor("Inactivity timeout (seconds)", "inactivityTimeoutSeconds", settings.inactivityTimeoutSeconds)}
    <h2 className="text-xl font-semibold">Track durations</h2>
    <p>Clear a track’s duration and save to restore the platform default.</p>
    {settings.tracks.map(t => editor(t.name + " (seconds)", "durationSeconds", t.durationSeconds, t.id))}
  </div>;
}
