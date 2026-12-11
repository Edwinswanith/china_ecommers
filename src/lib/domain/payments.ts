/**
 * Payment rules, independent of any payment provider. The simulated provider
 * used in the demo and a real one (Razorpay) both feed their events through
 * decidePayment, so the order lifecycle is identical whichever is switched on.
 *
 * Lifecycle: an order is placed as "pending" with its stock held for
 * HOLD_MINUTES. A successful payment makes it "paid". If nobody pays in time,
 * the hold is released, the stock goes back on sale and the order is "expired".
 */

export const HOLD_MINUTES = 15;
const MINUTE_MS = 60_000;

export const PAYMENT_METHODS = ["upi", "card", "netbanking"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Readonly<Record<PaymentMethod, string>> = { upi: "UPI", card: "Card", netbanking: "Netbanking" };

/** Plain reasons the simulated provider gives for a failed payment, like a real one would. */
export const SIMULATED_FAILURE_REASONS: Readonly<Record<PaymentMethod, string>> = {
  upi: "The UPI request was declined in your payment app.",
  card: "Your bank declined the card payment.",
  netbanking: "The bank did not confirm the payment in time.",
};

export function holdExpiry(placedAt: Date): Date {
  return new Date(placedAt.getTime() + HOLD_MINUTES * MINUTE_MS);
}

/** Milliseconds left on a hold, never negative. */
export function holdRemainingMs(holdExpiresAt: Date | null, now: Date): number {
  return holdExpiresAt ? Math.max(0, holdExpiresAt.getTime() - now.getTime()) : 0;
}

export interface PayableOrder {
  readonly paymentStatus: "pending" | "paid" | "failed" | "refunded" | "expired";
  readonly holdExpiresAt: Date | null;
  readonly totalMinor: number;
}

export interface PaymentEventInput {
  readonly outcome: "succeeded" | "failed";
  readonly amountMinor: number;
}

export type PaymentDecision =
  /** Mark the order paid. */
  | { readonly kind: "confirm" }
  /** Record the failed attempt; the order stays payable so the shopper can retry. */
  | { readonly kind: "record-failure" }
  /** Already paid: a repeated or late event changes nothing. */
  | { readonly kind: "already-paid" }
  /** The hold ran out: the stock may already be back on sale. */
  | { readonly kind: "expired" }
  /** The amount does not match the order: never mark it paid. */
  | { readonly kind: "amount-mismatch" }
  | { readonly kind: "not-payable" };

export function decidePayment(order: PayableOrder, event: PaymentEventInput, now: Date): PaymentDecision {
  if (order.paymentStatus === "paid") return { kind: "already-paid" };
  if (order.paymentStatus === "expired") return { kind: "expired" };
  if (order.paymentStatus !== "pending") return { kind: "not-payable" };
  if (order.holdExpiresAt !== null && now.getTime() >= order.holdExpiresAt.getTime()) return { kind: "expired" };
  if (event.outcome === "failed") return { kind: "record-failure" };
  if (event.amountMinor !== order.totalMinor) return { kind: "amount-mismatch" };
  return { kind: "confirm" };
}

/** "14:05" for a countdown. */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
