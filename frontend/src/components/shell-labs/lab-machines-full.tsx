import { MonitorDown, RotateCcw } from "lucide-react";
import { DesktopDownloadButtons, DesktopRequirements, useVisitorPlatform, type DesktopDownloadOption } from "@/components/areas/desktop-download";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import type { BrowserLab } from "@/lib/browser-lab/types";

/** True when a hosted lab did not start because no lab machine has room for it (server/src/services/shell-labs-hosted.ts). */
export function labMachinesFull(problem: unknown): boolean {
  return problem instanceof ApiError && problem.code === "LABS_NO_CAPACITY";
}

/**
 * Shown in place of the terminal when no lab machine has room: the same lab in the desktop app,
 * on the learner's own computer, or another try. Only the retry shows on a phone, where the app
 * cannot run, and for a lab that needs a full virtual machine: its image is not published, so the
 * desktop app cannot start it yet.
 */
export function LabMachinesFull({ lab, downloads, onRetry }: { lab: Pick<BrowserLab, "title" | "machine">; downloads: DesktopDownloadOption[]; onRetry: () => void }) {
  const platform = useVisitorPlatform();
  const inApp = !lab.machine.vm && platform !== "phone" && downloads.length > 0;
  return (
    <div role="alert" className="max-h-full w-full max-w-lg overflow-y-auto rounded-md border-2 border-primary bg-card p-5 text-left text-foreground">
      <h3 className="text-xl font-bold">No lab machine is free right now</h3>
      <p className="mt-1 text-base text-muted-foreground">
        {inApp ? (
          <>
            You don&apos;t have to wait. Open <strong className="text-foreground">{lab.title}</strong> in the free Edorax desktop app and it runs on your own
            computer. Sign in with this account to keep your progress.
          </>
        ) : (
          "Try again in a few minutes. Your passed steps stay saved."
        )}
      </p>
      {inApp && (
        <>
          <DesktopDownloadButtons className="mt-4" options={downloads} />
          <details className="mt-3 text-base">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold text-primary outline-none focus-visible:outline-3 focus-visible:outline-focus">
              <MonitorDown className="size-4" aria-hidden />
              What your computer needs
            </summary>
            <DesktopRequirements />
          </details>
        </>
      )}
      <Button className="mt-4" size="lg" variant={inApp ? "outline" : "default"} onClick={onRetry}>
        <RotateCcw className="size-4" aria-hidden />
        Try again
      </Button>
    </div>
  );
}
