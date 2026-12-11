import { salesBreakdown, type SalesInputs } from "@/lib/domain/net-sales";
import { formatMoney } from "@/lib/domain/money";

interface SalesBreakdownPanelProps {
  readonly inputs: SalesInputs;
  readonly currency: string;
  /** e.g. "Last 30 days" */
  readonly period: string;
}

/** Gross to net, with a one-line definition beside each figure. */
export function SalesBreakdownPanel({ inputs, currency, period }: SalesBreakdownPanelProps) {
  const lines = salesBreakdown(inputs);
  return (
    <section className="panel p-5" aria-labelledby="sales-breakdown-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="sales-breakdown-heading" className="text-[16px] font-bold tracking-tight">How sales add up</h3>
        <p className="label text-subtle">{period}</p>
      </div>
      <dl className="mt-3">
        {lines.map((line) => {
          const isNet = line.key === "net";
          const amount = `${line.subtract && line.amountMinor > 0 ? "− " : ""}${formatMoney(line.amountMinor, currency)}`;
          return (
            <div key={line.key} className={`grid grid-cols-[1fr_auto] gap-x-4 py-3 ${isNet ? "border-t-2 border-fg/80" : "border-t border-line first:border-t-0"}`}>
              <dt className={`text-[14.5px] ${isNet ? "font-bold" : "font-semibold"}`}>
                {line.label}
                {line.notTrackedYet ? <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11.5px] font-semibold text-subtle">None yet</span> : null}
              </dt>
              <dd className={`num text-right text-[14.5px] ${isNet ? "font-bold" : line.notTrackedYet ? "text-subtle" : "font-semibold"}`}>{amount}</dd>
              <dd className="col-span-2 mt-0.5 text-[12.5px] leading-relaxed text-subtle">{line.definition}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
