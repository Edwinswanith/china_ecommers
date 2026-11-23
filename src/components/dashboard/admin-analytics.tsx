import { LineChart, type ChartSeries } from "@/components/charts/line-chart";
import type { FulfilmentSpeed, VendorDailySales } from "@/lib/data/analytics";
import type { TrendView } from "@/lib/domain/analytics";
import { formatMoney } from "@/lib/domain/money";
import { buildRangeTrend, rangeLabel, sumRange, type DateRange } from "@/lib/domain/date-range";

const CURRENCY = "INR";
/** Validated categorical colours, always assigned in this order. Vendors beyond these are grouped. */
const SERIES_COLORS = ["#2a78d6", "#eb6834", "#1baf7a"] as const;
const OTHER_COLOR = "#8b94a3";

const GROUP_WORDS: Readonly<Record<TrendView, string>> = { daily: "Each day", weekly: "Each 7 days", monthly: "Each calendar month" };

interface VendorTrendPanelProps {
  readonly vendors: readonly VendorDailySales[];
  /** The day every vendor's daily series ends on. */
  readonly seriesEndDay: string;
  readonly range: DateRange;
  readonly view: TrendView;
}

/** Sales per vendor across the chosen period, grouped the same way as the main sales chart. */
export function VendorTrendPanel({ vendors, seriesEndDay, range, view }: VendorTrendPanelProps) {
  // Rank by sales inside the period, so the named lines are the vendors that mattered in it.
  const ranked = vendors
    .map((vendor) => ({ name: vendor.name, total: sumRange(vendor.dailySales, seriesEndDay, range), trend: buildRangeTrend(view, vendor.dailySales, seriesEndDay, range) }))
    .filter((vendor) => vendor.total > 0)
    .sort((a, b) => b.total - a.total);
  const named: ChartSeries[] = ranked.slice(0, SERIES_COLORS.length).map((vendor, index) => ({ name: vendor.name, color: SERIES_COLORS[index], values: vendor.trend.values }));
  const rest = ranked.slice(SERIES_COLORS.length);
  const series: ChartSeries[] =
    rest.length === 0
      ? named
      : [...named, { name: `${rest.length} other ${rest.length === 1 ? "vendor" : "vendors"}`, color: OTHER_COLOR, values: rest[0].trend.values.map((_, point) => rest.reduce((total, vendor) => total + vendor.trend.values[point], 0)) }];
  const labels = ranked[0]?.trend.labels ?? [];
  const period = rangeLabel(range);
  return (
    <section className="panel min-w-0 p-5" aria-labelledby="vendor-trend-heading">
      <h3 id="vendor-trend-heading" className="text-[16px] font-bold tracking-tight">Sales by vendor</h3>
      <p className="label mb-4 mt-0.5 text-subtle">{GROUP_WORDS[view]}, {period}</p>
      {ranked.length === 0 ? (
        <p className="text-[14.5px] text-subtle">No sales in this period.</p>
      ) : labels.length < 2 ? (
        <ul className="divide-y divide-line text-[14.5px]">
          {ranked.map((vendor) => (
            <li key={vendor.name} className="flex justify-between gap-4 py-2.5"><span>{vendor.name}</span><span className="num font-semibold">{formatMoney(vendor.total, CURRENCY)}</span></li>
          ))}
        </ul>
      ) : (
        <LineChart title={`Sales by vendor. ${GROUP_WORDS[view]}, ${period}.`} labels={labels} series={series} currency={CURRENCY} height={280} />
      )}
    </section>
  );
}

const hours = (value: number | null): string => {
  if (value === null) return "—";
  return value < 48 ? `${Math.round(value)} hours` : `${(value / 24).toFixed(1)} days`;
};

export function FulfilmentSpeedPanel({ rows }: { rows: readonly FulfilmentSpeed[] }) {
  return (
    <section className="panel" aria-labelledby="speed-heading">
      <div className="border-b border-line px-5 py-4">
        <h3 id="speed-heading" className="text-[16px] font-bold tracking-tight">Fulfilment speed</h3>
        <p className="label mt-0.5 text-subtle">Average over the last 90 days, slowest first</p>
      </div>
      {rows.length === 0 ? (
        <p className="p-5 text-[14.5px] text-subtle">Nothing has shipped yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vendor</th>
                <th className="text-right">Order to shipped</th>
                <th className="text-right">Order to delivered</th>
                <th className="text-right">Shipped</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.vendorId}>
                  <td className="font-medium">{row.name}</td>
                  <td className="num text-right">{hours(row.hoursToShip)}</td>
                  <td className="num text-right">{row.daysToDeliver === null ? "—" : `${row.daysToDeliver.toFixed(1)} days`}</td>
                  <td className="num text-right">{row.shippedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
