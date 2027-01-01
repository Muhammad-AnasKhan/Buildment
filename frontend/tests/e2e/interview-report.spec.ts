import { expect, test, type Page, type Route } from "@playwright/test";

const endpoint = "**/api/v1/interviews/attempts/sample/report";
const report = "/interviews/sample/report";

async function signIn(page: Page, destination = report) {
  const redirect = encodeURIComponent(destination);
  const response = await page.goto("/api/v1/auth/dev-login?email=mentee1%40buildment.dev&redirectTo=" + redirect);
  expect(response?.ok()).toBeTruthy();
}

function reply(route: Route, data: unknown) {
  return route.fulfill({ json: { success: true, data } });
}

test("reopens the latest report from the track picker", async ({ page }) => {
  await page.route("**/api/v1/interviews/attempts/active", route =>
    reply(route, { attempt: null, latestReportId: "sample" }));
  await page.route(endpoint, route => reply(route, { status: "NOT_REQUESTED" }));
  await signIn(page, "/interviews");
  await page.getByRole("link", { name: "View latest scoring report" }).click();
  await expect(page).toHaveURL(new RegExp(report + "$"));
  await expect(page.getByRole("button", { name: "Generate report" })).toBeVisible();
});

test("polls queued and evaluating reports, then stops on failure", async ({ page }) => {
  let data: { status: string; error?: string } = { status: "PENDING" };
  let reads = 0;
  await page.clock.install();
  await page.route(endpoint, route => { reads++; return reply(route, data); });
  await signIn(page);
  await expect(page.getByText(/Evaluation is queued/)).toBeVisible();
  data = { status: "EVALUATING" };
  await page.clock.fastForward(3000);
  await expect(page.getByText(/Evaluating your answers/)).toBeVisible();
  data = { status: "FAILED", error: "RUBRIC" };
  await page.clock.fastForward(3000);
  await expect(page.getByText(/rubric for this interview is unavailable/)).toBeVisible();
  const stopped = reads;
  await page.clock.fastForward(6000);
  expect(reads).toBe(stopped);
});

test("shows a delay after repeated polls and lets the learner check again", async ({ page }) => {
  let status = "PENDING";
  await page.clock.install();
  await page.route(endpoint, route => reply(route, { status }));
  await signIn(page);
  await expect(page.getByText(/Evaluation is queued/)).toBeVisible();
  const delayed = page.getByText(/taking longer than usual/);
  await expect.poll(async () => {
    await page.clock.fastForward(3000);
    return delayed.isVisible();
  }, { intervals: [50], timeout: 15000 }).toBe(true);
  status = "EVALUATING";
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByText(/Evaluating your answers/)).toBeVisible();
});

test("only retries evaluation after an explicit click, then resumes reading", async ({ page }) => {
  let writes = 0;
  await page.route(endpoint, route => {
    if (route.request().method() === "POST") writes++;
    return reply(route, writes ? { status: "PENDING" } : { status: "FAILED", error: "KEY" });
  });
  await signIn(page);
  const retry = page.getByRole("button", { name: "Retry evaluation" });
  await expect(retry).toBeVisible();
  expect(writes).toBe(0);
  await retry.click();
  await expect(page.getByText(/Evaluation is queued/)).toBeVisible();
  expect(writes).toBe(1);
});

test("allows a network retry but hides retry for unavailable reports", async ({ page }) => {
  let status = 503;
  await page.route(endpoint, route => route.fulfill({
    status, json: { success: false, code: "ERROR", message: "Request failed" },
  }));
  await signIn(page);
  await expect(page.getByText(/could not load your report/)).toBeVisible();
  status = 404;
  const check = page.getByRole("button", { name: "Check again" });
  await check.click();
  await expect(page.getByText(/unavailable for your account/)).toBeVisible();
  await expect(check).toHaveCount(0);
});
