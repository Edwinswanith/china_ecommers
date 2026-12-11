import { DemoTag } from "@/components/ui/demo-tag";
import { earningsOf, type EarningsInputs } from "@/lib/domain/commission";
import { formatMoney } from "@/lib/domain/money";

export interface EarningsPanelData {
  readonly inputs: EarningsInputs;
  /** "vendor": what this seller earns. "admin": what the marketplace earns. */
  readonly audience: "vendor" | "admin";
  /** True while the commission rates are demo values. */
  readonly demo: boolean;
}

interface Line {
  readonly label: string;
  readonly amount: string;
  readonly note: string;
  readonly total?: boolean;
}

const percent = (rate: number | null): string => (rate === null ? "no sales yet" : `${(rate * 100).toFixed(1).replace(/\.0$/, "")}% on average`);

function linesFor(data: EarningsPanelData, currency: string): Line[] {
  const e = earningsOf(data.inputs);
  const money = (minor: number): string => formatMoney(minor, currency);
  if (data.audience === "vendor") {
    return [
      { label: "Item sales", amount: money(e.itemsMinor), note: "Item prices on paid orders. Cancelled shipments are left out." },
      { label: "Commission", amount: e.commissionMinor > 0 ? `− ${money(e.commissionMinor)}` : money(0), note: `The marketplace's share of item sales, ${percent(e.effectiveRate)}.` },
      { label: "Delivery charges", amount: e.deliveryMinor > 0 ? `+ ${money(e.deliveryMinor)}` : money(0), note: "Paid by shoppers for your parcels. You keep these, since you pay the courier." },
      { label: "You earn", amount: money(e.sellerMinor), note: "What the marketplace owes you for this period.", total: true },
    ];
  }
  return [
    { label: "Item sales", amount: money(e.itemsMinor), note: "Item prices on paid orders across all sellers in view." },
    { label: "Commission earned", amount: money(e.commissionMinor), note: `The marketplace's income, ${percent(e.effectiveRate)}.`, total: true },
    { label: "Owed to sellers", amount: money(e.sellerMinor), note: "Item sales less commission, plus the delivery charges they collected." },
  ];
}

/** How sales turn into earnings for one seller, or into income for the marketplace. */
export function EarningsPanel({ data, currency, period }: { readonly data: EarningsPanelData; readonly currency: string; readonly period: string }) {
  const title = data.audience === "vendor" ? "Your earnings" : "Marketplace earnings";
  return (
    <section className="panel p-5" aria-labelledby="earnings-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="earnings-heading" className="flex flex-wrap items-center gap-2 text-[16px] font-bold tracking-tight">
          {title}
          {data.demo ? <DemoTag label="Demo rates" title="Commission uses placeholder rates for the demo. The real rates are set before launch." /> : null}
        </h3>
        <p className="label text-subtle">{period}</p>
      </div>
      <dl className="mt-3">
        {linesFor(data, currency).map((line) => (
          <div key={line.label} className={`grid grid-cols-[1fr_auto] gap-x-4 py-3 ${line.total ? "border-t-2 border-fg/80" : "border-t border-line first:border-t-0"}`}>
            <dt className={`text-[14.5px] ${line.total ? "font-bold" : "font-semibold"}`}>{line.label}</dt>
            <dd className={`num text-right text-[14.5px] ${line.total ? "font-bold" : "font-semibold"}`}>{line.amount}</dd>
            <dd className="col-span-2 mt-0.5 text-[12.5px] leading-relaxed text-subtle">{line.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
