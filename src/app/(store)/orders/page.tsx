import { ChevronRight, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductImage } from "@/components/product-image";
import { Badge, OrderStatusBadge } from "@/components/status-badge";
import { redirect } from "next/navigation";
import { signOutOtherDevicesAction } from "@/lib/actions/auth";
import { getOrderViewer } from "@/lib/auth/guest-orders";
import { listOrdersForViewer } from "@/lib/data/orders";
import { rollupOrderStatus } from "@/lib/domain/fulfillment";
import { formatMoney } from "@/lib/domain/money";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "My orders", robots: { index: false, follow: false } };

interface PageProps {
  searchParams: Promise<{ signedOut?: string }>;
}

export default async function OrdersPage({ searchParams }: PageProps) {
  const { signedOut: rawSignedOut } = await searchParams;
  const signedOut = rawSignedOut && /^\d{1,3}$/.test(rawSignedOut) ? rawSignedOut : undefined;
  const { session, viewer } = await getOrderViewer();
  if (!session && viewer.guestOrderIds.length === 0) redirect("/login?next=%2Forders");
  const orders = await listOrdersForViewer(viewer);
  return (
    <div className="shell max-w-4xl py-8 md:py-10">
      <h1 className="display text-3xl md:text-4xl">My orders</h1>
      <p className="mb-6 mt-1.5 text-[15px] text-subtle">Track your deliveries and review what you have received.</p>
      {session ? null : (
        <p className="mb-6 rounded-2xl bg-brand-soft p-4 text-[14.5px] text-brand-dark">
          These orders were placed on this device without an account.{" "}
          <Link href="/register?next=%2Forders" className="font-semibold underline underline-offset-2">Create an account</Link> or{" "}
          <Link href="/login?next=%2Forders" className="font-semibold underline underline-offset-2">sign in</Link> to keep them with you.
        </p>
      )}
      {orders.length === 0 ? (
        <div className="rounded-3xl bg-muted px-6 py-16 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-surface text-subtle shadow-sm"><Package size={26} aria-hidden="true" /></span>
          <p className="mt-5 text-xl font-semibold tracking-tight">You have no orders yet</p>
          <p className="mt-1.5 text-subtle">When you place an order, you can track it here.</p>
          <Link href="/products" className="btn btn-primary btn-lg mt-7">Start shopping</Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => (
            <li key={order.id}>
              <Link href={`/orders/${order.id}`} className="lift group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
                {/* Phones show one photo with a count; wider screens show up to three. */}
                <div className="relative flex shrink-0 -space-x-3">
                  {order.items.slice(0, 3).map((item, index) => (
                    <div key={item.id} className={`w-14 overflow-hidden rounded-xl border-2 border-white shadow-sm ${index > 0 ? "hidden sm:block" : ""}`}><ProductImage src={item.image} alt="" sizes="56px" /></div>
                  ))}
                  {order.items.length > 1 ? <span className="num absolute -bottom-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-inverse px-1 text-[11px] font-bold text-on-inverse sm:hidden">+{order.items.length - 1}</span> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="num text-[15.5px] font-semibold">{order.number}</span>
                    {order.paymentStatus === "pending" ? <Badge tone="signal">Awaiting payment</Badge> : order.paymentStatus === "expired" ? <Badge tone="muted">Not paid</Badge> : <OrderStatusBadge status={rollupOrderStatus(order.vendorOrders.map((v) => v.status))} />}
                  </div>
                  <p className="mt-1 truncate text-[14.5px] text-subtle">{order.items.map((i) => i.name).join(", ")}</p>
                  <p className="mt-0.5 text-[13px] text-subtle">
                    {formatDate(order.createdAt)} · {order.vendorOrders.length} {order.vendorOrders.length === 1 ? "delivery" : "deliveries"}
                  </p>
                  <p className="num mt-1.5 text-[16px] font-bold sm:hidden">{formatMoney(order.totalMinor, order.currency)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="num hidden text-[17px] font-bold sm:inline">{formatMoney(order.totalMinor, order.currency)}</span>
                  <ChevronRight size={18} className="text-subtle transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {session ? (
        <section aria-labelledby="devices-heading" className="mt-10 rounded-2xl border border-line bg-surface p-5">
          <h2 id="devices-heading" className="text-[16px] font-semibold tracking-tight">Signed in somewhere else?</h2>
          <p className="mt-1 text-[14.5px] text-subtle">If you used a shared or lost device, sign out everywhere except here.</p>
          {signedOut !== undefined ? (
            <p role="status" className="mt-3 text-[14px] font-medium text-ok">
              {signedOut === "0" ? "No other devices were signed in." : `Signed out of ${signedOut} other ${signedOut === "1" ? "device" : "devices"}.`}
            </p>
          ) : null}
          <form action={signOutOtherDevicesAction} className="mt-4">
            <button type="submit" className="btn btn-ghost">Sign out of other devices</button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
