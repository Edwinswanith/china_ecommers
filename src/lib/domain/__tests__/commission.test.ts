import { describe, expect, it } from "vitest";
import { buildOrderDraft, type PricedProduct } from "../cart";
import { earningsOf, withCommission } from "../commission";
import { DEMO_MONEY_SETTINGS, pricingRulesOf } from "../store-settings";

const product = (id: string, vendorId: string, priceMinor: number): PricedProduct => ({ id, vendorId, name: id, image: null, priceMinor, currency: "INR", stock: 10, purchasable: true });
const catalog = [product("lamp", "china", 50_000), product("speaker", "korea", 30_000), product("cable", "china", 10_000)];
const categoryOf = new Map([["lamp", "lighting"], ["speaker", "audio"], ["cable", "desk"]]);
const settings = { ...DEMO_MONEY_SETTINGS, categoryCommissionBps: { audio: 1_500 }, vendorCommissionBps: { china: 1_000 } };

function draft() {
  const result = buildOrderDraft([{ productId: "lamp", quantity: 1 }, { productId: "speaker", quantity: 2 }, { productId: "cable", quantity: 1 }], catalog, pricingRulesOf(settings));
  if (!result.ok) throw new Error("draft failed");
  return result.draft;
}

describe("withCommission", () => {
  it("stores each line's rate, amount and where the rate came from", () => {
    const lines = withCommission(draft(), categoryOf, settings).shipments.flatMap((s) => s.items.map((i) => [i.productId, i.commission]));
    expect(lines).toEqual([
      ["lamp", { bps: 1_000, amountMinor: 5_000, source: "vendor" }],
      ["cable", { bps: 1_000, amountMinor: 1_000, source: "vendor" }],
      ["speaker", { bps: 1_500, amountMinor: 9_000, source: "category" }],
    ]);
  });

  it("leaves prices and totals untouched", () => {
    const before = draft();
    const after = withCommission(before, categoryOf, settings);
    expect(after.totalMinor).toBe(before.totalMinor);
    expect(after.shipments.map((s) => s.subtotalMinor)).toEqual(before.shipments.map((s) => s.subtotalMinor));
  });

  it("falls back to the default rate for an unknown collection", () => {
    const result = withCommission(draft(), new Map(), { ...settings, vendorCommissionBps: {} });
    expect(result.shipments[0].items[0].commission).toMatchObject({ bps: 1_200, source: "default" });
  });
});

describe("earningsOf", () => {
  it("pays the seller items less commission plus delivery", () => {
    expect(earningsOf({ itemsMinor: 100_000, commissionMinor: 12_000, deliveryMinor: 9_900 })).toEqual({ itemsMinor: 100_000, commissionMinor: 12_000, deliveryMinor: 9_900, sellerMinor: 97_900, effectiveRate: 0.12 });
  });

  it("seller earnings plus commission equal what shoppers paid", () => {
    const e = earningsOf({ itemsMinor: 55_000, commissionMinor: 6_600, deliveryMinor: 19_800 });
    expect(e.sellerMinor + e.commissionMinor).toBe(e.itemsMinor + e.deliveryMinor);
  });

  it("has no rate without sales", () => {
    expect(earningsOf({ itemsMinor: 0, commissionMinor: 0, deliveryMinor: 0 }).effectiveRate).toBeNull();
  });
});
