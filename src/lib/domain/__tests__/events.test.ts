import { describe, expect, it } from "vitest";
import { summarizePlacements, type SummaryEvent } from "../events";

const t = (minute: number): Date => new Date(Date.UTC(2026, 0, 1, 10, minute));

describe("summarizePlacements", () => {
  it("counts impressions, clicks and adds per placement, with rates", () => {
    const events: SummaryEvent[] = [
      ...Array.from({ length: 10 }, (_, i): SummaryEvent => ({ name: "rec_impression", at: t(0), sessionId: `s${i}`, productId: "p1", placement: "drawer" })),
      { name: "rec_click", at: t(1), sessionId: "s1", productId: "p1", placement: "drawer" },
      { name: "rec_click", at: t(1), sessionId: "s2", productId: "p1", placement: "drawer" },
      { name: "add_to_cart", at: t(2), sessionId: "s1", productId: "p1", placement: "drawer", quantity: 1 },
    ];
    const [row] = summarizePlacements(events);
    expect(row).toMatchObject({ placement: "drawer", impressions: 10, clicks: 2, adds: 1, clickRate: 0.2, addRate: 0.1 });
  });

  it("credits a purchased item to the placement it was last added from in that session", () => {
    const events: SummaryEvent[] = [
      { name: "add_to_cart", at: t(1), sessionId: "s1", productId: "p1", placement: "home-trending", quantity: 1 },
      { name: "add_to_cart", at: t(2), sessionId: "s1", productId: "p1", placement: "drawer", quantity: 1 },
      { name: "add_to_cart", at: t(2), sessionId: "s1", productId: "p2", placement: "pdp-main", quantity: 1 },
      { name: "purchase", at: t(5), sessionId: "s1", items: [{ productId: "p1", quantity: 2 }, { productId: "p2", quantity: 1 }] },
      // Another session's add never earns credit for this purchase.
      { name: "add_to_cart", at: t(3), sessionId: "s9", productId: "p2", placement: "cart-suggestions", quantity: 1 },
    ];
    const rows = new Map(summarizePlacements(events).map((r) => [r.placement, r]));
    expect(rows.get("drawer")?.purchasedUnits).toBe(2);
    expect(rows.get("home-trending")?.purchasedUnits).toBe(0);
    expect(rows.get("pdp-main")?.purchasedUnits).toBe(1);
    expect(rows.get("cart-suggestions")?.purchasedUnits).toBe(0);
  });

  it("ignores adds that happen after the purchase", () => {
    const events: SummaryEvent[] = [
      { name: "purchase", at: t(1), sessionId: "s1", items: [{ productId: "p1", quantity: 1 }] },
      { name: "add_to_cart", at: t(2), sessionId: "s1", productId: "p1", placement: "drawer", quantity: 1 },
    ];
    expect(summarizePlacements(events).find((r) => r.placement === "drawer")?.purchasedUnits).toBe(0);
  });

  it("reports no rate, rather than zero, when nothing was shown", () => {
    const [row] = summarizePlacements([{ name: "add_to_cart", at: t(0), sessionId: "s1", productId: "p1", placement: "pdp-main", quantity: 1 }]);
    expect(row.clickRate).toBeNull();
    expect(row.addRate).toBeNull();
  });
});
