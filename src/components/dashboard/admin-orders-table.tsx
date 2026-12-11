import Link from "next/link";
import { OrderStatusBadge } from "@/components/status-badge";
import type { AdminOrderRow } from "@/lib/data/admin";
import { rollupOrderStatus } from "@/lib/domain/fulfillment";
import { formatMoney } from "@/lib/domain/money";
import { formatDate } from "@/lib/format";

type Rows = readonly AdminOrderRow[];

export function AdminOrdersTable({ rows }: { rows: Rows }) {
  if (rows.length === 0) return <p className="rounded-2xl border border-line bg-surface p-10 text-center text-subtle">No orders match this view.</p>;
  return (
    <div className="panel overflow-x-auto">
      <table className="data-table stack">
        <thead>
          <tr>
            <th>Order</th>
            <th>Placed</th>
            <th>Customer</th>
            <th>Vendors</th>
            <th className="text-right">Units</th>
            <th className="text-right">Total</th>
            <th>Payment</th>
            <th>Status</th>
            <th><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((order) => (
            <tr key={order.id}>
              <td data-primary className="num whitespace-nowrap font-semibold">{order.number}</td>
              <td data-label="Placed" className="whitespace-nowrap text-subtle">{formatDate(order.createdAt)}</td>
              <td data-label="Customer" className="min-w-[8rem]">
                <span>
                  {order.customer.name}
                  <span className="block text-[12.5px] text-subtle">{order.shippingAddress.city}</span>
                </span>
              </td>
              <td data-label="Vendors" className="min-w-[9rem] max-w-[16rem] text-[13.5px]">{order.vendorOrders.map((v) => v.vendor.name).join(", ")}</td>
              <td data-label="Units" className="num text-right">{order.items.reduce((sum, i) => sum + i.quantity, 0)}</td>
              <td data-label="Total" className="num text-right font-semibold">
                <span>
                  {formatMoney(order.scopedTotalMinor, order.currency)}
                  {order.partial ? <span className="block whitespace-nowrap text-[12px] font-normal text-subtle">of {formatMoney(order.totalMinor, order.currency)} order</span> : null}
                </span>
              </td>
              <td data-label="Payment" className="capitalize text-subtle">{order.paymentStatus}</td>
              <td data-label="Status"><OrderStatusBadge status={rollupOrderStatus(order.vendorOrders.map((v) => v.status))} /></td>
              <td data-actions className="text-right"><Link href={`/admin/orders/${order.id}`} className="btn btn-ghost btn-sm">Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
