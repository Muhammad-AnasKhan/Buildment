import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-server", () => ({ serverApiFetch: load }));
import History from "@/app/(learn)/(main)/interviews/history/page";

it("links zero scores to reports and keeps cancelled attempts visible", async () => {
  const item = { id: "one", trackId: "backend", kind: "track" as const, date: "2026-12-30T00:00:00Z", track: "Backend" };
  load.mockResolvedValueOnce({ more: true, items: [
    { ...item, report: "READY", status: "Submitted", score: 0 },
    { ...item, id: "two", report: null, status: "Cancelled", reason: "Cancelled by learner", score: null },
  ] });
  const html = renderToStaticMarkup(await History({ searchParams: Promise.resolve({ page: "2" }) }));
  expect(load).toHaveBeenCalledWith("/api/v1/interviews/history?page=2");
  for (const text of ["0/100", "/one/report", "Cancelled by learner", "?page=3", "?page=1"]) expect(html).toContain(text);
  expect(html).not.toContain("/two/report");
});

it("tags mentor-assigned and custom-topic interviews and omits track progress link when trackId is null", async () => {
  load.mockResolvedValueOnce({
    more: false,
    items: [
      { id: "a1", trackId: null, kind: "assigned", date: "2026-12-30T00:00:00Z", track: "Hiring Manager Check", status: "Submitted", reason: null, score: 86, report: "READY" },
      { id: "c1", trackId: null, kind: "custom", date: "2026-12-30T00:00:00Z", track: "Junior Python Developer", status: "Submitted", reason: null, score: 74, report: "READY" },
    ],
  });
  const html = renderToStaticMarkup(await History({ searchParams: Promise.resolve({}) }));
  expect(html).toContain("Mentor assigned");
  expect(html).toContain("Custom topic");
  expect(html).toContain("/a1/report");
  expect(html).toContain("/c1/report");
  expect(html).not.toContain("Track progress");
});

it("links earlier voice interview sessions to /interviews/past/:id", async () => {
  load.mockResolvedValueOnce({
    more: false,
    items: [
      { id: "old-1", trackId: null, kind: "legacy", date: "2026-12-20T00:00:00Z", track: "Backend system design", status: "Submitted", reason: null, score: null, report: "READY" },
      { id: "old-2", trackId: null, kind: "legacy", date: "2026-12-19T00:00:00Z", track: "Frontend React", status: "Left early", reason: "Ended before report", score: null, report: "NOT_REQUESTED" },
    ],
  });
  const html = renderToStaticMarkup(await History({ searchParams: Promise.resolve({}) }));
  expect(html).toContain("Earlier interview");
  expect(html).toContain("/interviews/past/old-1");
  expect(html).toContain("/interviews/past/old-2");
  expect(html).toContain("Get my report");
});
