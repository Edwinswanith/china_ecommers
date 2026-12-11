import { isPlacement, PLACEMENT_LABELS, type PlacementSummary } from "@/lib/domain/events";
import { rangeLabel, type DaySpan } from "@/lib/domain/date-range";

interface RecommendationPanelProps {
  readonly rows: readonly PlacementSummary[];
  readonly range: DaySpan;
  readonly lastEventAt: Date | null;
}

const percent = (value: number | null): string => (value === null ? "Not enough data" : `${(value * 100).toFixed(value > 0 && value < 0.1 ? 1 : 0)}%`);
const updated = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

/** How each place products are shown (trending, drawer, bundles…) turns into clicks, adds and sales. */
export function RecommendationPanel({ rows, range, lastEventAt }: RecommendationPanelProps) {
  return (
    <section className="panel mt-6" aria-labelledby="reco-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
        <div>
          <h2 id="reco-heading" className="text-[18px] font-bold tracking-tight">Where products are found</h2>
          <p className="mt-0.5 text-[13px] text-subtle">{rangeLabel(range)} · shoppers who allowed analytics only</p>
        </div>
        <p className="text-[12.5px] text-subtle">{lastEventAt ? `Last event ${updated.format(lastEventAt)}` : "No events recorded yet"}</p>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-subtle">Nothing measured in this period yet. Figures appear once shoppers who allowed analytics browse the store.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Placement</th>
                <th className="text-right">Shown</th>
                <th className="text-right">Opened</th>
                <th className="text-right">Added to cart</th>
                <th className="text-right">Units bought</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.placement}>
                  <td className="whitespace-nowrap font-medium">{isPlacement(row.placement) ? PLACEMENT_LABELS[row.placement] : row.placement}</td>
                  <td className="num text-right">{row.impressions}</td>
                  <td className="num text-right">{row.clicks}<span className="block text-[12px] text-subtle">{percent(row.clickRate)}</span></td>
                  <td className="num text-right">{row.adds}<span className="block text-[12px] text-subtle">{percent(row.addRate)}</span></td>
                  <td className="num text-right font-semibold">{row.purchasedUnits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-line px-5 py-3 text-[12.5px] leading-relaxed text-subtle">
        <strong className="font-semibold text-fg">How to read this:</strong> “Opened” and “Added” percentages are out of times shown. A bought unit counts for the place it was last added to the cart from, in the same visit.
      </p>
    </section>
  );
}
