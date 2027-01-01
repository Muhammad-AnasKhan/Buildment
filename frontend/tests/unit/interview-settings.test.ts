import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TimingEditor } from "@/app/(learn)/(main)/interviews/settings/timing-editor";

it("shows inherited timing and explicit track overrides", () => {
  const initial = { defaultDurationSeconds: 1500, inactivityTimeoutSeconds: 60, tracks: [
    { id: "a", name: "Frontend", durationSeconds: null },
    { id: "b", name: "Backend", durationSeconds: 900 },
  ] };
  const html = renderToStaticMarkup(createElement(TimingEditor, { initial }));
  for (const text of ["1500s (default)", "900s", "60s", "min=\"1\""]) expect(html).toContain(text);
});
