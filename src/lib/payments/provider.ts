import { randomUUID } from "node:crypto";

/**
 * Which payment provider is switched on. In the demo it is "simulated": the
 * test-mode payment page plays the provider's part and no money moves.
 *
 * Going live (see docs/ROADMAP.md, Section 7): add a Razorpay adapter that
 * creates a Razorpay order, opens Razorpay Checkout, and turns its
 * signature-verified webhook into the same applyPaymentEvent call the
 * simulated provider makes. Nothing else in the order lifecycle changes.
 */
export const PAYMENT_PROVIDER = "simulated";
export const PAYMENTS_ARE_LIVE = false;

/** A provider-style payment id, unique per event. */
export function newSimulatedPaymentId(): string {
  return `sim_pay_${randomUUID().replace(/-/g, "")}`;
}
