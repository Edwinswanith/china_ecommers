import { expect, test } from "@playwright/test";

test("the theme toggle switches the look and remembers it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.addInitScript(() => window.localStorage.setItem("curio.consent.v1", JSON.stringify({ analytics: false, at: Date.now() })));
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  const pageBackground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const lightBackground = await pageBackground();

  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(), "the page background should change in dark mode").not.toBe(lightBackground);

  await page.reload();
  await expect(html, "the choice should survive a reload").toHaveAttribute("data-theme", "dark");
  await page.goto("/products");
  await expect(html, "and carry over to other pages").toHaveAttribute("data-theme", "dark");

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("without a saved choice the device setting decides", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
