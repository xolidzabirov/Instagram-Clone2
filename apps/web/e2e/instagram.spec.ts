import { expect, test } from "@playwright/test";

test.describe("Instagram Clone E2E", () => {
  test("redirects guest to /login and displays login form", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('input[name="username"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeDisabled();
  });

  test("signs in as seeded demo user and navigates across key Instagram routes", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/login");
    await page.locator('input[name="username"]').fill("demo");
    await page.locator('input[name="password"]').fill("Demo1234");
    await page.locator('button[type="submit"]').click();

    // Redirects to main feed
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("main").first()).toBeVisible();

    // Navigate to Profile & Reposts tab
    await page.goto("/demo");
    await expect(page).toHaveURL(/\/demo/);
    await expect(page.locator("main").first().getByRole("heading", { name: "demo" })).toBeVisible();

    await page.goto("/demo/reposts");
    await expect(page).toHaveURL(/\/demo\/reposts/);

    // Navigate to Explore, Reels, Direct, Archive, Map, Settings, Verify Email
    for (const path of ["/explore", "/reels", "/direct", "/archive", "/map", "/accounts/settings", "/verify-email"]) {
      await page.goto(path);
      await expect(page.locator("main").first()).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });
});
