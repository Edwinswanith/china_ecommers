import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { firstProductPath, prepare, THEMES } from "./helpers";

/** Text contrast in both themes. Results name each failing element so a regression is easy to find. */
for (const theme of THEMES) {
  test(`text has enough contrast (${theme})`, async ({ page }) => {
    await prepare(page, { theme, consent: null });
    const pages = ["/", "/products", "/cart", "/checkout", await firstProductPath(page)];
    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState("load");
      // Let entrance animations finish so colours are measured at rest.
      await page.waitForTimeout(800);
      const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      const failures = results.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary?.split("\n")[1]?.trim() ?? v.help}`));
      expect(failures, `${path} (${theme}) has low-contrast text`).toEqual([]);
    }
  });
}
