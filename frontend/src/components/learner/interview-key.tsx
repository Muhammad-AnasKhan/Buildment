"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AiCredentialStatus } from "@/shared/api/ai";

const path = "/api/v1/interviews/credential";

export function InterviewKey() {
  const [status, setStatus] = useState<AiCredentialStatus>();
  const [revision, retry] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch<AiCredentialStatus>(path, { cache: "no-store" })
      .then((data) => { if (active) setStatus(data); })
      .catch(() => { if (active) setMessage("Could not load Gemini settings. Check your connection."); });
    return () => { active = false; };
  }, [revision]);

  async function change(method: "PUT" | "DELETE" | "POST", apiKey?: string) {
    setBusy(true);
    setMessage("");
    try {
      const data = await apiFetch<AiCredentialStatus>(path + (method === "POST" ? "/test" : ""), {
        method, json: apiKey ? { apiKey } : undefined,
      });
      setStatus(data);
      setMessage(method === "DELETE" ? "Key removed." : method === "PUT" ? "Gemini key saved." : "Gemini accepted your key.");
    } catch {
      setMessage("Could not complete that request. Check your Gemini key and connection, then try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section id="interview-gemini-key" className="scroll-mt-24 space-y-3 rounded-xl border bg-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">Gemini for interview tracks</h2>
      {status?.hasKey && (
        <span className="inline-flex items-center rounded-md border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
          Saved · ends in {status.lastFour}
        </span>
      )}
    </div>
    <p id="interview-key-help" className="text-sm leading-6 text-muted-foreground">This key is separate from your course AI key. Voice calls use your Gemini quota and may incur charges.</p>
    {status && !status.configured && <p>Credential storage is disabled on this server.</p>}
    {status?.configured && <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const key = String(new FormData(form).get("apiKey")).trim();
      form.reset();
      void change("PUT", key);
    }}>
      <label htmlFor="interview-key" className="block text-sm font-medium">
        {status.hasKey ? "Replace saved Gemini API key" : "Gemini API key"}
      </label>
      <Input
        aria-describedby="interview-key-help"
        disabled={busy}
        id="interview-key"
        name="apiKey"
        type="password"
        autoComplete="off"
        placeholder={status.hasKey && status.lastFour ? `••••••••••••${status.lastFour}` : "AIza..."}
        minLength={20}
        maxLength={300}
        required
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>Validate and save</Button>
        {status.hasKey && <>
          <Button type="button" variant="outline" disabled={busy} onClick={() => change("POST")}>Test key</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => change("DELETE")}>Remove key</Button>
        </>}
      </div>
    </form>}
    <p role="status">{busy ? "Updating Gemini settings…" : message || (!status && "Loading Gemini settings…")}</p>
    {!status && message && <Button onClick={() => { setMessage(""); retry(n => n + 1); }}>Try again</Button>}
  </section>;
}
