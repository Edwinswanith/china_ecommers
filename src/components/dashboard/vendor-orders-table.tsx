import Link from "next/link";
import { FulfillmentBadge } from "@/components/status-badge";
import type { VendorOrderRow } from "@/lib/data/vendor";
import { formatMoney } from "@/lib/domain/money";
import { formatDate } from "@/lib/format";

type Rows = readonly VendorOrderRow[];

export function VendorOrdersTable({ rows, emptyText }: { rows: Rows; emptyText: string }) {
  if (rows.length === 0) return <p className="rounded-2xl border border-line bg-surface p-10 text-center text-subtle">{emptyText}</p>;
  return (
    <div className="panel overflow-x-auto">
      <table className="data-table stack">
        <thead>
          <tr>
            <th>Order</th>
            <th>Placed</th>
            <th>Items</th>
            <th>Ship to</th>
            <th className="text-right">Value</th>
            <th>Status</th>
            <th><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.status === "new" ? "row-flash" : undefined}>
              <td data-primary className="num whitespace-nowrap font-semibold">{row.order.number}</td>
              <td data-label="Placed" className="whitespace-nowrap text-subtle">{formatDate(row.order.createdAt)}</td>
              <td data-label="Items" className="min-w-[14rem] max-w-xs">{row.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}</td>
              <td data-label="Ship to" className="whitespace-nowrap">{row.order.shippingAddress.city}, {row.order.shippingAddress.state}</td>
              <td data-label="Value" className="num text-right">{formatMoney(row.subtotalMinor, row.order.currency)}</td>
              <td data-label="Status"><FulfillmentBadge status={row.status} /></td>
              <td data-actions className="text-right"><Link href={`/vendor/orders/${row.id}`} className="btn btn-ghost btn-sm">Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
