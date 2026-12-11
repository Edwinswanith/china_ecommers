import { test } from "@playwright/test";
import { expectNoHorizontalScroll, firstProductPath, openForLayout, prepare, THEMES } from "./helpers";

/** From a small phone to a large desktop monitor. */
const WIDTHS = [320, 375, 414, 768, 1024, 1366, 1920, 2560] as const;
const STATIC_PAGES = ["/", "/products", "/cart", "/checkout"] as const;

/** One test per theme and width, so a failure names the exact screen size. */
for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test(`store pages fit ${width}px (${theme})`, async ({ page }) => {
      await prepare(page, { theme });
      await page.setViewportSize({ width, height: width < 768 ? 812 : 900 });
      const pages = [...STATIC_PAGES, await firstProductPath(page)];
      for (const path of pages) {
        await openForLayout(page, path);
        await expectNoHorizontalScroll(page, `${path} at ${width}px (${theme})`);
      }
    });
  }
}
