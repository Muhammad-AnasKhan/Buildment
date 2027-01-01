import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-server", () => ({ serverApiFetch: load }));
import History from "@/app/(learn)/(main)/interviews/history/page";

it("links zero scores to reports and keeps cancelled attempts visible", async () => {
  const item = { id: "one", trackId: "backend", date: "2026-12-30T00:00:00Z", track: "Backend" };
  load.mockResolvedValueOnce({ more: true, items: [
    { ...item, report: "READY", status: "Submitted", score: 0 },
    { ...item, id: "two", report: null, status: "Cancelled", reason: "Cancelled by learner", score: null },
  ] });
  const html = renderToStaticMarkup(await History({ searchParams: Promise.resolve({ page: "2" }) }));
  expect(load).toHaveBeenCalledWith("/api/v1/interviews/history?page=2");
  for (const text of ["0/100", "/one/report", "Cancelled by learner", "?page=3", "?page=1"]) expect(html).toContain(text);
  expect(html).not.toContain("/two/report");
});
