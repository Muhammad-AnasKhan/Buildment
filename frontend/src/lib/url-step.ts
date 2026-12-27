export type UrlStepPlan = { kind: "push" | "replace"; url: string } | { kind: "back" } | { kind: "none" };

/**
 * How the address changes when a page opens, switches or closes a step kept in `?name=value`.
 * `opened` says that this page added the browser step itself, so closing it can go back.
 * `drop` names what belongs to the step and goes with it.
 */
export function planUrlStep(
  href: string,
  name: string,
  next: string | null,
  opened: boolean,
  drop: readonly string[] = []
): UrlStepPlan {
  const url = new URL(href);
  const current = url.searchParams.get(name);
  if (current === next) return { kind: "none" };
  if (next === null && opened) return { kind: "back" };
  for (const key of drop) url.searchParams.delete(key);
  if (next === null) url.searchParams.delete(name);
  else url.searchParams.set(name, next);
  return { kind: current === null ? "push" : "replace", url: `${url.pathname}${url.search}${url.hash}` };
}
