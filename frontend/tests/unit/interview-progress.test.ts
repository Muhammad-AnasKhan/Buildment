import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-server", () => ({ serverApiFetch: load }));
import Progress from "@/app/(learn)/(main)/interviews/history/[trackId]/page";

it("explains incompatible results without a point delta", async () => {
  load.mockResolvedValueOnce({ progress: {
    track: "Frontend", comparison: "version", change: null, topics: [],
    recent: [{ id: "abc", date: "2026-12-30T00:00:00Z", score: 30 }],
  } });
  const html = renderToStaticMarkup(await Progress({ params: Promise.resolve({ trackId: "a" }) }));
  expect(html).toContain("rubric changed");
  expect(html).not.toContain("points");
});
