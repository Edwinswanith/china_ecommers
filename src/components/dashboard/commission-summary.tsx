import type { OrderItem } from "@/lib/db/schema";
import { formatMoney } from "@/lib/domain/money";
import { formatRate } from "@/lib/domain/store-settings";

interface ShipmentLike {
  readonly id: string;
  readonly vendor: { readonly name: string };
  readonly items: readonly Pick<OrderItem, "commissionBps" | "commissionMinor">[];
}

/** The marketplace's commission on one order, per seller, as stored when the order was placed. */
export function CommissionSummary({ shipments, currency }: { readonly shipments: readonly ShipmentLike[]; readonly currency: string }) {
  const rows = shipments.map((s) => ({
    id: s.id,
    name: s.vendor.name,
    amount: s.items.reduce((sum, item) => sum + (item.commissionMinor ?? 0), 0),
    rates: [...new Set(s.items.flatMap((item) => (item.commissionBps === undefined ? [] : [item.commissionBps])))],
  }));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return (
    <div className="panel p-5">
      <h2 className="mb-3 text-[14px] font-semibold">Marketplace commission</h2>
      <dl className="space-y-2.5 text-[14.5px]">
        {rows.map((row) => (
          <div key={row.id} className="flex justify-between gap-4 text-subtle">
            <dt>{row.name} <span className="num">({row.rates.length === 0 ? "none" : row.rates.map(formatRate).join(", ")})</span></dt>
            <dd className="num">{formatMoney(row.amount, currency)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-2.5 font-semibold"><dt>Total</dt><dd className="num">{formatMoney(total, currency)}</dd></div>
      </dl>
      <p className="mt-2 text-[12.5px] text-subtle">Fixed when the order was placed. Later rate changes don&rsquo;t affect it.</p>
    </div>
  );
}
