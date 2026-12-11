import { CircleAlert, TimerReset } from "lucide-react";
import Link from "next/link";
import { RestoreCartButton } from "@/components/cart/restore-cart-button";
import type { Order, OrderItem } from "@/lib/db/schema";
import { formatMoney } from "@/lib/domain/money";

const timeFormat = new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: "Asia/Kolkata" });

interface PaymentNoticeProps {
  readonly order: Pick<Order, "id" | "paymentStatus" | "holdExpiresAt" | "totalMinor" | "currency"> & {
    readonly vendorOrders: ReadonlyArray<{ readonly items: ReadonlyArray<Pick<OrderItem, "productId" | "quantity">> }>;
  };
}

/** Tells the shopper an order still needs paying, or that it expired unpaid. Nothing once it is paid. */
export function PaymentNotice({ order }: PaymentNoticeProps) {
  if (order.paymentStatus === "pending" && order.holdExpiresAt) {
    return (
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-amber-300/70 bg-amber-50 p-5 text-amber-900 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex gap-3 text-[15px]">
          <TimerReset size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Waiting for payment.</strong> Your items are held until {timeFormat.format(order.holdExpiresAt)}. If the order is not paid by then, it is cancelled and nothing is charged.
          </span>
        </p>
        <Link href={`/pay/${order.id}`} className="btn btn-primary shrink-0">Pay {formatMoney(order.totalMinor, order.currency)}</Link>
      </div>
    );
  }
  if (order.paymentStatus === "expired") {
    const lines = order.vendorOrders.flatMap((s) => s.items.map((i) => ({ productId: i.productId, quantity: i.quantity })));
    return (
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex gap-3 text-[15px]">
          <CircleAlert size={20} className="mt-0.5 shrink-0 text-subtle" aria-hidden="true" />
          <span>
            <strong className="font-semibold">This order was not paid in time</strong>, so it was cancelled. Nothing was charged and the items went back on sale.
          </span>
        </p>
        <div className="shrink-0"><RestoreCartButton lines={lines} /></div>
      </div>
    );
  }
  return null;
}
