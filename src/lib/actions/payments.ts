"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOrderViewer } from "@/lib/auth/guest-orders";
import { viewerOwnsOrder } from "@/lib/data/orders";
import { PAYMENT_METHODS, SIMULATED_FAILURE_REASONS } from "@/lib/domain/payments";
import { applyPaymentEvent, releaseHold } from "@/lib/payments/events";
import { newSimulatedPaymentId, PAYMENT_PROVIDER, PAYMENTS_ARE_LIVE } from "@/lib/payments/provider";
import { isRateLimited } from "@/lib/rate-limit";
import { getDb } from "@/lib/db/client";

export type SimulatedPaymentResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "failed" | "expired" | "refused"; readonly message: string };

const input = z.object({ orderId: z.uuid(), outcome: z.enum(["succeeded", "failed"]), method: z.enum(PAYMENT_METHODS) });
const ATTEMPTS_PER_WINDOW = 20;
const WINDOW_MS = 10 * 60 * 1000;

/**
 * The test-mode payment page's buttons. Stands in for the payment provider:
 * it creates a provider-style event and applies it exactly as a real
 * provider's webhook would be applied.
 */
export async function simulatePaymentAction(raw: unknown): Promise<SimulatedPaymentResult> {
  if (PAYMENTS_ARE_LIVE) return { ok: false, reason: "refused", message: "Test-mode payments are switched off." };
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "refused", message: "This payment request could not be read. Please refresh the page." };
  const { orderId, outcome, method } = parsed.data;
  const { viewer } = await getOrderViewer();
  if (!(await viewerOwnsOrder(orderId, viewer))) return { ok: false, reason: "refused", message: "This order could not be found on this device." };
  if (await isRateLimited(`pay:${orderId}`, ATTEMPTS_PER_WINDOW, WINDOW_MS)) return { ok: false, reason: "refused", message: "Too many payment attempts. Please wait a few minutes." };

  const order = await (await getDb()).orders.findOne({ _id: orderId }, { projection: { totalMinor: 1 } });
  if (!order) return { ok: false, reason: "refused", message: "This order could not be found." };
  const failureReason = outcome === "failed" ? SIMULATED_FAILURE_REASONS[method] : null;
  const result = await applyPaymentEvent({ orderId, provider: PAYMENT_PROVIDER, providerPaymentId: newSimulatedPaymentId(), outcome, method, amountMinor: order.totalMinor, failureReason });
  revalidatePath(`/orders/${orderId}`);

  switch (result) {
    case "confirmed":
    case "already-paid":
      return { ok: true };
    case "failure-recorded":
      return { ok: false, reason: "failed", message: `${failureReason} Nothing was charged. You can try again.` };
    case "expired":
      await releaseHold(orderId);
      return { ok: false, reason: "expired", message: "The time to pay ran out, so the order was cancelled. Nothing was charged." };
    default:
      return { ok: false, reason: "refused", message: "This order can no longer be paid." };
  }
}

/** Test-mode tool: end the hold now instead of waiting fifteen minutes, to show the stock going back on sale. */
export async function expireHoldNowAction(raw: unknown): Promise<{ readonly ok: boolean }> {
  if (PAYMENTS_ARE_LIVE) return { ok: false };
  const parsed = z.object({ orderId: z.uuid() }).safeParse(raw);
  if (!parsed.success) return { ok: false };
  const { viewer } = await getOrderViewer();
  if (!(await viewerOwnsOrder(parsed.data.orderId, viewer))) return { ok: false };
  const released = await releaseHold(parsed.data.orderId, new Date(), "Hold ended early with the test-mode tool, so the order was cancelled and the items went back on sale.");
  revalidatePath(`/orders/${parsed.data.orderId}`);
  return { ok: released };
}
