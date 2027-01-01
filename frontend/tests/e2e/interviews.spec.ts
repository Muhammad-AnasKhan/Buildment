import { expect, test, type Page } from "@playwright/test";

async function openInterviews(page: Page) {
  const result = await page.goto("/api/v1/auth/dev-login?email=mentee1%40buildment.dev&redirectTo=%2Finterviews");
  expect(result?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: "Choose your interview track" })).toBeVisible();
}

for (const width of [360, 1280]) {
  test("keyboard track selection and history at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openInterviews(page);
    await expect(page.getByRole("link", { name: "Interview settings" })).toHaveCount(0);
    for (const name of ["Full Stack", "AI Engineering", "Founder", "Frontend", "Backend"]) {
      const card = page.getByRole("button").filter({ hasText: name }).filter({ hasText: "topics" });
      await expect(card).toHaveCount(1);
      await card.press("Enter");
      await expect(page.getByRole("heading", { name: name + " interview", exact: true })).toBeFocused();
      await expect(page.getByRole("button", { name: "Start interview" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.getByRole("button", { name: "Change track" }).press("Enter");
      await expect(card).toBeFocused();
    }
    await page.getByRole("link", { name: "View interview history" }).click();
    await expect(page.getByRole("heading", { name: "Interview history" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "History is unavailable" })).toHaveCount(0);
  });
}

test("learner cannot read timing settings and Escape dismisses cancellation without a mutation", async ({ page }) => {
  let mutations = 0;
  await page.route("**/api/v1/interviews/attempts/active", route => route.fulfill({ json: {
    success: true, data: { attempt: {
      id: "offline-session", trackId: "test", status: "ACTIVE", transcript: [], reason: null,
      serverTime: 0, expiresAt: 1500000, durationSeconds: 1500, inactivitySeconds: 60,
    } },
  } }));
  await page.route("**/api/v1/interviews/attempts/offline-session/cancel", route => {
    mutations++;
    return route.abort();
  });
  await openInterviews(page);
  const response = await page.request.get("/api/v1/interviews/settings");
  expect(response.status()).toBe(403);
  const cancel = page.getByRole("button", { name: "Cancel interview", exact: true });
  await cancel.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog").filter({ hasText: "Cancel this interview?" })).toBeHidden();
  await expect(cancel).toBeFocused();
  expect(mutations).toBe(0);
});
