import { earningsOf, type EarningsInputs } from "@/lib/domain/commission";
import { formatMoney } from "@/lib/domain/money";
import { formatRate } from "@/lib/domain/store-settings";

interface ShipmentEarningsProps {
  readonly inputs: EarningsInputs;
  readonly currency: string;
  /** The commission rates stored on this shipment's lines. Empty for orders from before commission. */
  readonly rates: readonly number[];
}

/** One shipment's money: items, the marketplace's commission, the delivery charge, and what the seller earns. */
export function ShipmentEarnings({ inputs, currency, rates }: ShipmentEarningsProps) {
  const e = earningsOf(inputs);
  const rateLabel = rates.length === 0 ? "none on this order" : rates.map(formatRate).join(" and ");
  return (
    <dl className="space-y-2 border-t border-line px-5 py-3.5 text-[14.5px]">
      <div className="flex justify-between gap-4"><dt>Items</dt><dd className="num">{formatMoney(e.itemsMinor, currency)}</dd></div>
      <div className="flex justify-between gap-4 text-subtle"><dt>Commission ({rateLabel})</dt><dd className="num">{e.commissionMinor > 0 ? `− ${formatMoney(e.commissionMinor, currency)}` : formatMoney(0, currency)}</dd></div>
      <div className="flex justify-between gap-4 text-subtle"><dt>Delivery charge paid by the shopper</dt><dd className="num">{e.deliveryMinor > 0 ? `+ ${formatMoney(e.deliveryMinor, currency)}` : formatMoney(0, currency)}</dd></div>
      <div className="flex justify-between gap-4 border-t border-line pt-2.5 font-semibold"><dt>You earn</dt><dd className="num">{formatMoney(e.sellerMinor, currency)}</dd></div>
    </dl>
  );
}
