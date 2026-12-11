import { expect, type Page } from "@playwright/test";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Seed accounts from scripts/seed.ts. The password comes from .env.local and is never written into the tests. */
export const ADMIN_EMAIL = "admin@curio.example";

export function seedPassword(): string {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("SEED_PASSWORD is not set. Add it to .env.local (the same value used to seed the test database).");
  return password;
}

/** Start every page with a fixed theme and the cookie banner already answered, unless told otherwise. */
export async function prepare(page: Page, options: { theme?: Theme; consent?: boolean | null } = {}): Promise<void> {
  const { theme = "light", consent = false } = options;
  await page.addInitScript(
    ({ theme, consent }) => {
      window.localStorage.setItem("curio.theme", theme);
      if (consent !== null) window.localStorage.setItem("curio.consent.v1", JSON.stringify({ analytics: consent, at: Date.now() }));
    },
    { theme, consent },
  );
}

/**
 * Open a page and wait for its layout to settle: the DOM and web fonts, not
 * every product image (images have fixed boxes, so they cannot change widths).
 */
export async function openForLayout(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** How far the page scrolls sideways. 0 means everything fits the screen width. */
export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

export async function expectNoHorizontalScroll(page: Page, where: string): Promise<void> {
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${where} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
}

/** The first live product page linked from the catalogue. */
export async function firstProductPath(page: Page): Promise<string> {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  const href = await page.locator('a[href^="/products/"]').first().getAttribute("href");
  if (!href) throw new Error("The catalogue shows no products. Run `npm run db:test:reset` to seed the test database.");
  return href;
}
