import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PaymentSheet } from "@/components/cart/payment-sheet";
import { RestoreCartButton } from "@/components/cart/restore-cart-button";
import { CheckoutSteps } from "@/components/checkout-steps";
import { getOrderViewer } from "@/lib/auth/guest-orders";
import { getOrderForViewer, lastPaymentFailure } from "@/lib/data/orders";
import { formatMoney } from "@/lib/domain/money";
import { releaseExpiredHolds } from "@/lib/payments/events";

export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

interface PageProps {
  params: Promise<{ orderId: string }>;
}

export default async function PayPage({ params }: PageProps) {
  const { orderId } = await params;
  if (!z.uuid().safeParse(orderId).success) notFound();
  // A hold that ran out while nobody was looking is released before the page decides what to show.
  await releaseExpiredHolds();
  const { session, viewer } = await getOrderViewer();
  const order = await getOrderForViewer(orderId, viewer);
  if (!order) {
    if (!session) redirect(`/login?next=${encodeURIComponent(`/pay/${orderId}`)}`);
    notFound();
  }
  if (order.paymentStatus === "paid") redirect(`/orders/${orderId}?placed=1`);

  if (order.paymentStatus !== "pending" || !order.holdExpiresAt) {
    const lines = order.vendorOrders.flatMap((s) => s.items.map((i) => ({ productId: i.productId, quantity: i.quantity })));
    return (
      <div className="shell py-8 md:py-10">
        <CheckoutSteps current={3} />
        <section className="panel mx-auto mt-8 max-w-lg p-6 text-center sm:p-8">
          <h1 className="text-[20px] font-bold tracking-tight">This order was not paid in time</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-subtle">
            Order <span className="num">{order.number}</span> was cancelled and nothing was charged. The items went back on sale, so check they are still available.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <RestoreCartButton lines={lines} />
            <Link href={`/orders/${orderId}`} className="text-[14px] font-semibold text-brand hover:underline">View the cancelled order</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="shell py-8 md:py-10">
      <CheckoutSteps current={3} />
      <div className="mt-8">
        <PaymentSheet
          orderId={order.id}
          orderNumber={order.number}
          totalLabel={formatMoney(order.totalMinor, order.currency)}
          holdExpiresAt={order.holdExpiresAt.toISOString()}
          lastFailure={await lastPaymentFailure(order.id)}
        />
      </div>
    </div>
  );
}
