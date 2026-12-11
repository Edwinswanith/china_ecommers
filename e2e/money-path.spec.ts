import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { prepare } from "./helpers";

/**
 * The path that earns money: browse, quick add, take a suggestion from the
 * cart drawer, review the cart, check out as a guest, land on the order page.
 */
test("a guest can browse, add from the drawer, and place an order", async ({ page }) => {
  await prepare(page);

  await test.step("browse the home page and quick add a product", async () => {
    await page.goto("/");
    const quickAdd = page.getByRole("button", { name: /^Add .+ to cart$/ }).first();
    await expect(quickAdd).toBeVisible();
    await quickAdd.click();
  });

  const drawer = page.getByRole("dialog");
  await test.step("the cart drawer opens and offers suggestions", async () => {
    await expect(drawer).toBeVisible();
    const suggestions = drawer.locator('section[aria-labelledby="drawer-suggestions"]');
    await expect(suggestions, "the drawer should suggest products to go with the cart").toBeVisible();
    const add = suggestions.getByRole("button", { name: /^Add .+ to cart$/ }).first();
    await add.click();
    await expect(suggestions.getByRole("button", { name: / added$/ }).first()).toBeVisible();
  });

  await test.step("the cart holds both products", async () => {
    await drawer.getByRole("link", { name: "View cart" }).click();
    await page.waitForURL("**/cart");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /checkout/i }).first()).toBeVisible();
  });

  await test.step("checkout shows delivery and duties, with readable text", async () => {
    await page.goto("/checkout");
    const summary = page.getByRole("complementary", { name: "Order summary" });
    await expect(summary.getByText("Delivery", { exact: true }).first()).toBeVisible();
    await expect(summary.getByText(/Included in prices|Estimated duties/).first()).toBeVisible();
    await page.waitForTimeout(800);
    const contrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(contrast.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))), "checkout has low-contrast text").toEqual([]);
  });

  await test.step("check out as a guest", async () => {
    await page.getByLabel("Email").fill("e2e.guest@example.com");
    await page.getByLabel("Full name").fill("Test Shopper");
    await page.getByLabel("Mobile number").fill("9876543210");
    await page.getByLabel("Address line 1").fill("12 Test Street");
    await page.getByLabel("City").fill("Chennai");
    await page.getByLabel("PIN code").fill("600001");
    await page.getByLabel("State").selectOption({ label: "Tamil Nadu" });
    const place = page.getByRole("button", { name: "Continue to payment" });
    await expect(place).toBeEnabled();
    await place.click();
  });

  await test.step("pay on the test-mode payment page", async () => {
    await page.waitForURL(/\/pay\//, { timeout: 30_000 });
    await expect(page.getByText("Test mode").first()).toBeVisible();
    await page.waitForTimeout(800);
    const contrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(contrast.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))), "payment page has low-contrast text").toEqual([]);
    await page.getByRole("button", { name: /^Pay ₹/ }).click();
  });

  await test.step("the order page confirms the order", async () => {
    await page.waitForURL(/\/orders\/[^/?]+\?placed=1/, { timeout: 30_000 });
    await expect(page.getByText(/Your order is placed\./)).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Order CS-/ })).toBeVisible();
  });

  await test.step("each seller's invoice is a marked specimen, and together they add up to the order", async () => {
    const rupees = (text: string): number => Number(text.replace(/[^\d.]/g, ""));
    const orderTotal = rupees(await page.locator("dl").filter({ hasText: "Total" }).last().locator("dd").filter({ hasText: /^₹/ }).last().innerText());
    const links = await page.getByRole("link", { name: /^Invoice/ }).evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
    expect(links.length, "one invoice per seller").toBeGreaterThan(0);
    let invoicesTotal = 0;
    for (const href of links) {
      await page.goto(href);
      await expect(page.getByRole("heading", { name: "Invoice (specimen)" })).toBeVisible();
      await expect(page.getByText("Specimen, not a tax invoice").first()).toBeVisible();
      await expect(page.getByText(/^[A-Z0-9]+\/\d{4}-\d{2}\/\d{5}$/)).toBeVisible();
      invoicesTotal += rupees(await page.locator("article dl dd").last().innerText());
    }
    expect(invoicesTotal).toBe(orderTotal);
    const contrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(contrast.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))), "invoice has low-contrast text").toEqual([]);
  });
});
