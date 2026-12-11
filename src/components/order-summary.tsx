import type { Order } from "@/lib/db/schema";
import { formatMoney } from "@/lib/domain/money";

export function AddressBlock({ order }: { order: Pick<Order, "shippingAddress"> }) {
  const a = order.shippingAddress;
  return (
    <address className="text-[15px] not-italic leading-relaxed">
      <strong className="font-semibold">{a.fullName}</strong>
      <br />
      {a.line1}
      {a.line2 ? <>, {a.line2}</> : null}
      <br />
      {a.city}, {a.state} {a.postalCode}
      <br />
      India · <span className="num">+91 {a.phone}</span>
    </address>
  );
}

const PAYMENT_LABELS: Readonly<Record<Order["paymentStatus"], string>> = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  expired: "Not paid (expired)",
};

/** Payments that moved no real money: the demo's simulated provider and the earlier placeholder. */
const TEST_PROVIDERS = new Set(["simulated", "placeholder"]);

export function TotalsBlock({ order }: { order: Order }) {
  return (
    <dl className="space-y-2.5 text-[14.5px]">
      <div className="flex justify-between"><dt>Items</dt><dd className="num">{formatMoney(order.subtotalMinor, order.currency)}</dd></div>
      <div className="flex justify-between text-subtle"><dt>Delivery</dt><dd className="num">{order.shippingMinor > 0 ? formatMoney(order.shippingMinor, order.currency) : "Free"}</dd></div>
      <div className="flex justify-between text-subtle"><dt>Duties</dt><dd className="num">{order.dutiesMinor > 0 ? formatMoney(order.dutiesMinor, order.currency) : "Included"}</dd></div>
      <div className="flex justify-between border-t border-line pt-3 text-[16px] font-bold"><dt>Total</dt><dd className="num">{formatMoney(order.totalMinor, order.currency)}</dd></div>
      <div className="flex justify-between pt-1 text-[13.5px] text-subtle">
        <dt>Payment</dt>
        <dd className="font-medium">{PAYMENT_LABELS[order.paymentStatus]}{TEST_PROVIDERS.has(order.paymentProvider) ? " (test mode)" : ""}</dd>
      </div>
    </dl>
  );
}
