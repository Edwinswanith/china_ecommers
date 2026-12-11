import { describe, expect, it } from "vitest";
import { marketplaceTotal, salesBreakdown } from "../net-sales";

describe("salesBreakdown", () => {
  it("nets discounts and refunds off gross sales", () => {
    const lines = salesBreakdown({ grossMinor: 100_000, discountsMinor: 5_000, refundsMinor: 12_000 });
    expect(lines.map((line) => [line.key, line.amountMinor])).toEqual([
      ["gross", 100_000],
      ["discounts", 5_000],
      ["refunds", 12_000],
      ["net", 83_000],
    ]);
  });

  it("marks discounts and refunds as not tracked yet when they are null", () => {
    const lines = salesBreakdown({ grossMinor: 50_000, discountsMinor: null, refundsMinor: null });
    expect(lines.find((line) => line.key === "discounts")).toMatchObject({ amountMinor: 0, notTrackedYet: true, subtract: true });
    expect(lines.find((line) => line.key === "refunds")).toMatchObject({ amountMinor: 0, notTrackedYet: true });
    expect(lines.find((line) => line.key === "net")?.amountMinor).toBe(50_000);
  });

  it("treats a real zero as tracked", () => {
    const lines = salesBreakdown({ grossMinor: 0, discountsMinor: 0, refundsMinor: 0 });
    expect(lines.every((line) => !line.notTrackedYet)).toBe(true);
  });

  it("ignores negative or invalid inputs", () => {
    const lines = salesBreakdown({ grossMinor: Number.NaN, discountsMinor: -10, refundsMinor: null });
    expect(lines.map((line) => line.amountMinor)).toEqual([0, 0, 0, 0]);
  });
});

describe("marketplaceTotal", () => {
  it("adds one two-seller order once per seller and once for the marketplace", () => {
    const sellerA = 30_000;
    const sellerB = 45_000;
    expect(marketplaceTotal([sellerA, sellerB])).toBe(75_000);
  });
});
