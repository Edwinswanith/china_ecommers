import { expect, test as setup } from "@playwright/test";
import { ADMIN_EMAIL, seedPassword } from "./helpers";

const ADMIN_STATE = "e2e/.auth/admin.json";

setup("sign in as the admin", async ({ page }) => {
  await page.goto("/login?next=%2Fadmin");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/admin/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.context().storageState({ path: ADMIN_STATE });
});
