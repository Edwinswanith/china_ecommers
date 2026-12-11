import { describe, expect, it } from "vitest";
import { DEMO_MONEY_SETTINGS, describeSettingsChanges, estimateDuties, formatRate, parsePercent, parseRupees, quoteShipping, resolveCommission, type MoneySettings } from "../store-settings";

const settings: MoneySettings = { ...DEMO_MONEY_SETTINGS, categoryCommissionBps: { audio: 1_500 }, vendorCommissionBps: { "v-special": 800 } };

describe("quoteShipping", () => {
  it("charges once per seller below the free-delivery amount", () => {
    expect(quoteShipping(2, 50_000, settings)).toEqual({ perSellerMinor: 9_900, sellerCount: 2, totalMinor: 19_800, free: false, amountToFreeMinor: 49_900 });
  });

  it("is free for the whole order at or above the threshold", () => {
    expect(quoteShipping(3, 99_900, settings)).toMatchObject({ totalMinor: 0, free: true, amountToFreeMinor: null });
  });

  it("never becomes free without a threshold", () => {
    expect(quoteShipping(1, 10_000_000, { ...settings, freeShippingThresholdMinor: null })).toMatchObject({ totalMinor: 9_900, free: false, amountToFreeMinor: null });
  });

  it("is free when the charge is zero or the cart is empty", () => {
    expect(quoteShipping(2, 100, { ...settings, shippingPerSellerMinor: 0 }).free).toBe(true);
    expect(quoteShipping(0, 0, settings).totalMinor).toBe(0);
  });
});

describe("estimateDuties", () => {
  it("adds nothing when duties are included in prices", () => {
    expect(estimateDuties(100_000, settings)).toBe(0);
  });

  it("adds the rate when duties are estimated", () => {
    expect(estimateDuties(123_456, { ...settings, dutyMode: "estimated", dutyRateBps: 1_000 })).toBe(12_346);
  });
});

describe("resolveCommission", () => {
  it("uses the default rate", () => {
    expect(resolveCommission({ vendorId: "v1", categoryId: "lighting", lineTotalMinor: 50_000 }, settings)).toEqual({ bps: 1_200, amountMinor: 6_000, source: "default" });
  });

  it("prefers the category rate over the default", () => {
    expect(resolveCommission({ vendorId: "v1", categoryId: "audio", lineTotalMinor: 50_000 }, settings)).toMatchObject({ bps: 1_500, source: "category" });
  });

  it("prefers a vendor's own rate over the category rate", () => {
    expect(resolveCommission({ vendorId: "v-special", categoryId: "audio", lineTotalMinor: 50_000 }, settings)).toEqual({ bps: 800, amountMinor: 4_000, source: "vendor" });
  });

  it("allows a zero rate", () => {
    expect(resolveCommission({ vendorId: "v1", categoryId: "x", lineTotalMinor: 9_999 }, { ...settings, defaultCommissionBps: 0 }).amountMinor).toBe(0);
  });

  it("rounds to whole paise", () => {
    expect(resolveCommission({ vendorId: "v1", categoryId: "x", lineTotalMinor: 4_163 }, settings).amountMinor).toBe(500);
  });
});

describe("parsing typed values", () => {
  it.each([["12", 1_200], ["12.5", 1_250], ["0", 0], ["50", 5_000], ["51", null], ["-1", null], ["12%", null], ["", null]])("percent %s → %s", (raw, expected) => {
    expect(parsePercent(raw)).toBe(expected);
  });

  it.each([["99", 9_900], ["99.5", 9_950], ["1,000", 100_000], ["abc", null], ["-5", null], ["1.234", null]])("rupees %s → %s", (raw, expected) => {
    expect(parseRupees(raw, 100_000_000)).toBe(expected);
  });

  it("formats rates", () => {
    expect(formatRate(1_200)).toBe("12%");
    expect(formatRate(1_250)).toBe("12.5%");
    expect(formatRate(1_225)).toBe("12.25%");
  });
});

describe("describeSettingsChanges", () => {
  const names = { categories: new Map([["audio", "Audio"]]), vendors: new Map([["v1", "Shenzhen Brightworks"]]) };

  it("names a change of seller on invoices", () => {
    expect(describeSettingsChanges(DEMO_MONEY_SETTINGS, { ...DEMO_MONEY_SETTINGS, sellerOfRecord: "marketplace" }, names)).toEqual(["Seller on invoices each vendor → Curio"]);
  });

  it("lists only what changed, in plain words", () => {
    const after: MoneySettings = {
      ...DEMO_MONEY_SETTINGS,
      shippingPerSellerMinor: 14_900,
      dutyMode: "estimated",
      categoryCommissionBps: { audio: 1_500 },
      vendorCommissionBps: { v1: 800 },
    };
    expect(describeSettingsChanges(DEMO_MONEY_SETTINGS, after, names)).toEqual([
      "Delivery per seller ₹99 → ₹149",
      "Duties included in prices → estimated at 10%",
      "Audio commission set to 15%",
      "Shenzhen Brightworks commission set to 8%",
    ]);
  });

  it("reports removed overrides and an empty list when nothing changed", () => {
    const before: MoneySettings = { ...DEMO_MONEY_SETTINGS, categoryCommissionBps: { audio: 1_500 } };
    expect(describeSettingsChanges(before, DEMO_MONEY_SETTINGS, names)).toEqual(["Audio commission 15% → removed"]);
    expect(describeSettingsChanges(DEMO_MONEY_SETTINGS, DEMO_MONEY_SETTINGS, names)).toEqual([]);
  });
});
