import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LabMachinesFull, labMachinesFull } from "@/components/shell-labs/lab-machines-full";
import { ApiError } from "@/lib/api-client";
import { hostedLabRuntime } from "@/lib/hosted-lab/runtime";

const downloads = [{ id: "win", platform: "win32" as const, label: "Windows", url: "https://example.com/app.exe", version: "0.1.3" }];
const lab = (vm?: boolean) => ({ title: "Terraform 1", machine: { name: "main", vm } });
const html = (vm?: boolean) => renderToStaticMarkup(createElement(LabMachinesFull, { lab: lab(vm), downloads, onRetry: () => undefined }));

describe("labMachinesFull", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("knows the server's answer to a start with no room, as the lab page receives it", async () => {
    const answer = { success: false, message: "no lab machine has room for it right now", code: "LABS_NO_CAPACITY" };
    vi.stubGlobal("fetch", async () => Response.json(answer, { status: 503 }));
    vi.stubGlobal("WebSocket", class {});
    const problem = await hostedLabRuntime("terraform-1").start(() => undefined).catch((error: unknown) => error);
    expect(labMachinesFull(problem)).toBe(true);
  });

  it("is true only when the lab machines have no room", () => {
    expect(labMachinesFull(new ApiError("no lab machine has room", 503, "LABS_NO_CAPACITY"))).toBe(true);
    expect(labMachinesFull(new ApiError("not set up", 503, "HOSTED_LABS_OFF"))).toBe(false);
    expect(labMachinesFull(new ApiError("too many sessions", 429, "LABS_RATE_LIMITED"))).toBe(false);
    expect(labMachinesFull(new Error("The lab was stopped."))).toBe(false);
  });
});

describe("LabMachinesFull", () => {
  it("offers the desktop app and a retry", () => {
    const page = html();
    expect(page).toContain("No lab machine is free right now");
    expect(page).toContain("https://example.com/app.exe");
    expect(page).toContain("Docker Desktop");
    expect(page).toContain("Terraform 1");
    expect(page).toContain("Try again");
  });

  // The desktop app cannot get the image these labs run on, so the app would be a dead end.
  it("offers only a retry for a lab that needs a full virtual machine", () => {
    const page = html(true);
    expect(page).toContain("No lab machine is free right now");
    expect(page).toContain("Try again");
    expect(page).not.toContain("https://example.com/app.exe");
    expect(page).not.toContain("desktop app");
  });
});
