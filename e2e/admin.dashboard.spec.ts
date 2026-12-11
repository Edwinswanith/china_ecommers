import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { expectNoHorizontalScroll, openForLayout } from "./helpers";

const ADMIN_PAGES = ["/admin", "/admin/orders", "/admin/vendors", "/admin/products", "/admin/reviews", "/admin/activity"] as const;

for (const width of [320, 375, 768, 1366, 2560]) {
  test(`admin pages fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ADMIN_PAGES) {
      await openForLayout(page, path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page, `${path} at ${width}px`);
    }
  });
}

test("orders are paged 25 at a time and the export matches the tab", async ({ page }) => {
  await page.goto("/admin/orders");
  const allTab = page.getByRole("link", { name: /^All · \d+$/ });
  const total = Number((await allTab.innerText()).split("·")[1].trim());
  await expect(page.locator("table.data-table tbody tr")).toHaveCount(Math.min(25, total));
  if (total > 25) await expect(page.getByText(`Showing 1–25 of ${total} orders`)).toBeVisible();

  const response = await page.request.get("/admin/orders/export");
  expect(response.headers()["content-type"]).toContain("text/csv");
  const lines = (await response.text()).trim().split(/\r\n(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  expect(lines.length - 1, "one CSV row per order in the All tab").toBe(total);
});

test("admin text has enough contrast", async ({ page }) => {
  for (const path of ["/admin", "/admin/orders"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(800);
    const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(results.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))), `${path} has low-contrast text`).toEqual([]);
  }
});
