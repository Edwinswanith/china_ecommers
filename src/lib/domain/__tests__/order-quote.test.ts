import { describe, expect, it } from "vitest";
import { quoteOrder } from "../order-quote";
import { DEMO_MONEY_SETTINGS, NO_CHARGES, pricingRulesOf } from "../store-settings";

const rules = pricingRulesOf(DEMO_MONEY_SETTINGS);

describe("quoteOrder", () => {
  it("charges delivery once per seller and adds it to the total", () => {
    const quote = quoteOrder(
      [
        { vendorId: "a", lineTotalMinor: 30_000 },
        { vendorId: "b", lineTotalMinor: 20_000 },
        { vendorId: "a", lineTotalMinor: 5_000 },
      ],
      rules,
    );
    expect(quote).toEqual({
      itemsMinor: 55_000,
      sellers: [
        { vendorId: "a", itemsMinor: 35_000, shippingMinor: 9_900 },
        { vendorId: "b", itemsMinor: 20_000, shippingMinor: 9_900 },
      ],
      shippingMinor: 19_800,
      dutiesMinor: 0,
      totalMinor: 74_800,
      freeShipping: false,
      amountToFreeMinor: 44_900,
    });
  });

  it("makes delivery free for every seller once the items reach the threshold", () => {
    const quote = quoteOrder([{ vendorId: "a", lineTotalMinor: 60_000 }, { vendorId: "b", lineTotalMinor: 40_000 }], rules);
    expect(quote).toMatchObject({ shippingMinor: 0, totalMinor: 100_000, freeShipping: true });
    expect(quote.sellers.every((s) => s.shippingMinor === 0)).toBe(true);
  });

  it("adds estimated duties as their own line", () => {
    const quote = quoteOrder([{ vendorId: "a", lineTotalMinor: 50_000 }], { ...rules, dutyMode: "estimated", dutyRateBps: 1_000 });
    expect(quote).toMatchObject({ dutiesMinor: 5_000, totalMinor: 64_900 });
  });

  it("charges nothing extra with no-charge rules", () => {
    expect(quoteOrder([{ vendorId: "a", lineTotalMinor: 1_000 }], NO_CHARGES).totalMinor).toBe(1_000);
  });

  it("per-seller charges always add up to the delivery total", () => {
    const quote = quoteOrder([{ vendorId: "a", lineTotalMinor: 100 }, { vendorId: "b", lineTotalMinor: 100 }, { vendorId: "c", lineTotalMinor: 100 }], rules);
    expect(quote.sellers.reduce((sum, s) => sum + s.shippingMinor, 0)).toBe(quote.shippingMinor);
  });
});
