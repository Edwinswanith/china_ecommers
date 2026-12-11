import { describe, expect, it } from "vitest";
import { normaliseBenefit, upgradeOffer } from "../upgrades";

const base = { priceMinor: 50_000, currency: "INR" };

describe("upgradeOffer", () => {
  it("shows the price difference for a dearer, in-stock upgrade", () => {
    // ₹500 item and a ₹650 upgrade: show "+₹150".
    expect(upgradeOffer(base, { priceMinor: 65_000, currency: "INR", stock: 4, live: true })).toEqual({ differenceMinor: 15_000 });
  });

  it("offers nothing when the upgrade is out of stock or not live", () => {
    expect(upgradeOffer(base, { priceMinor: 65_000, currency: "INR", stock: 0, live: true })).toBeNull();
    expect(upgradeOffer(base, { priceMinor: 65_000, currency: "INR", stock: 3, live: false })).toBeNull();
  });

  it("is never an 'upgrade' if it costs the same or less, or is in another currency", () => {
    expect(upgradeOffer(base, { priceMinor: 50_000, currency: "INR", stock: 3, live: true })).toBeNull();
    expect(upgradeOffer(base, { priceMinor: 40_000, currency: "INR", stock: 3, live: true })).toBeNull();
    expect(upgradeOffer(base, { priceMinor: 65_000, currency: "USD", stock: 3, live: true })).toBeNull();
  });
});

describe("normaliseBenefit", () => {
  it("trims, collapses spaces and rejects empty or over-long text", () => {
    expect(normaliseBenefit("  2× battery   and remote ")).toBe("2× battery and remote");
    expect(normaliseBenefit("   ")).toBeNull();
    expect(normaliseBenefit("x".repeat(61))).toBeNull();
  });
});
