import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { firstProductPath, openForLayout, prepare, THEMES } from "./helpers";

const PAGES = ["/", "/products", "/cart", "/checkout", "product page"] as const;

/** Text contrast in both themes, one test per page. Results name each failing element. */
for (const theme of THEMES) {
  for (const target of PAGES) {
    test(`text has enough contrast on ${target} (${theme})`, async ({ page }) => {
      // The cookie banner stays up so its text is checked too.
      await prepare(page, { theme, consent: null });
      const path = target === "product page" ? await firstProductPath(page) : target;
      await openForLayout(page, path);
      // Let entrance animations finish so colours are measured at rest.
      await page.waitForTimeout(800);
      const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      const failures = results.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary?.split("\n")[1]?.trim() ?? v.help}`));
      expect(failures, `${path} (${theme}) has low-contrast text`).toEqual([]);
    });
  }
}
