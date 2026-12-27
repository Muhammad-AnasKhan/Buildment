"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { planUrlStep } from "@/lib/url-step";

const NOTHING: readonly string[] = [];

/**
 * A step inside a page (a chosen mode, an open question) kept in the address as `?name=value`, so the browser's
 * Back closes the step instead of leaving the page. Nothing is loaded again when it changes.
 * `initial` is what the server read from the address. Pass `drop` as a constant.
 */
export function useUrlStep(name: string, initial: string | null = null, drop: readonly string[] = NOTHING) {
  const params = useSearchParams() as URLSearchParams | null;
  const value = params ? params.get(name) : initial;
  const opened = useRef(false);
  const closing = useRef(false);

  useEffect(() => {
    closing.current = false;
    if (value === null) opened.current = false;
  }, [value]);

  const setValue = useCallback(
    (next: string | null) => {
      if (closing.current) return; // the browser is already on its way back
      const plan = planUrlStep(window.location.href, name, next, opened.current, drop);
      if (plan.kind === "push") {
        opened.current = true;
        window.history.pushState(null, "", plan.url);
      } else if (plan.kind === "replace") {
        window.history.replaceState(null, "", plan.url);
      } else if (plan.kind === "back") {
        closing.current = true;
        window.history.back();
      }
    },
    [name, drop]
  );

  return [value, setValue] as const;
}
