import { describe, expect, it } from "vitest";
import { decidePayment, formatCountdown, holdExpiry, holdRemainingMs, type PayableOrder } from "../payments";

const placedAt = new Date("2026-12-11T10:00:00Z");
const pending: PayableOrder = { paymentStatus: "pending", holdExpiresAt: holdExpiry(placedAt), totalMinor: 54_800 };
const at = (minutes: number): Date => new Date(placedAt.getTime() + minutes * 60_000);

describe("decidePayment", () => {
  it("confirms a matching success within the hold", () => {
    expect(decidePayment(pending, { outcome: "succeeded", amountMinor: 54_800 }, at(5))).toEqual({ kind: "confirm" });
  });

  it("records a failure and keeps the order payable for a retry", () => {
    expect(decidePayment(pending, { outcome: "failed", amountMinor: 54_800 }, at(5))).toEqual({ kind: "record-failure" });
  });

  it("ignores a repeated success once the order is paid", () => {
    expect(decidePayment({ ...pending, paymentStatus: "paid" }, { outcome: "succeeded", amountMinor: 54_800 }, at(6))).toEqual({ kind: "already-paid" });
  });

  it("refuses a payment after the hold has run out", () => {
    expect(decidePayment(pending, { outcome: "succeeded", amountMinor: 54_800 }, at(15))).toEqual({ kind: "expired" });
    expect(decidePayment({ ...pending, paymentStatus: "expired" }, { outcome: "succeeded", amountMinor: 54_800 }, at(1))).toEqual({ kind: "expired" });
  });

  it("never marks an order paid for the wrong amount", () => {
    expect(decidePayment(pending, { outcome: "succeeded", amountMinor: 100 }, at(1))).toEqual({ kind: "amount-mismatch" });
  });

  it("does not take payment for a refunded or failed order", () => {
    expect(decidePayment({ ...pending, paymentStatus: "refunded" }, { outcome: "succeeded", amountMinor: 54_800 }, at(1)).kind).toBe("not-payable");
  });
});

describe("holds", () => {
  it("lasts fifteen minutes", () => {
    expect(holdExpiry(placedAt).toISOString()).toBe("2026-12-11T10:15:00.000Z");
    expect(holdRemainingMs(holdExpiry(placedAt), at(10))).toBe(5 * 60_000);
    expect(holdRemainingMs(holdExpiry(placedAt), at(20))).toBe(0);
    expect(holdRemainingMs(null, at(1))).toBe(0);
  });

  it("formats the countdown", () => {
    expect(formatCountdown(14 * 60_000 + 5_000)).toBe("14:05");
    expect(formatCountdown(500)).toBe("0:01");
    expect(formatCountdown(0)).toBe("0:00");
  });
});
