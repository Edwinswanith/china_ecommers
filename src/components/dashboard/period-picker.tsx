import { CalendarRange } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { PERIOD_ANCHOR, PRESET_LABELS, rangeHref, rangeLabel, resolveRange, type DateRange, type RangePreset } from "@/lib/domain/date-range";

const PRESETS = Object.keys(PRESET_LABELS) as ReadonlyArray<Exclude<RangePreset, "custom">>;
const dateInput = "h-9 rounded-lg border border-line bg-surface px-2.5 text-[13.5px] font-medium focus:border-brand focus:outline-none";

interface PeriodPickerProps {
  /** Page the choices link back to, e.g. "/admin". */
  readonly basePath: string;
  readonly range: DateRange;
  /** Today in the store's time zone: the latest day that can be chosen. */
  readonly today: string;
}

/**
 * Chooses the period the sales figures cover: a quick preset, or any two dates.
 * The choice lives in the page address, so a filtered view can be bookmarked or shared.
 */
export function PeriodPicker({ basePath, range, today }: PeriodPickerProps) {
  return (
    <div className="panel flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 py-3">
      <nav aria-label="Period" className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <Link
            key={preset}
            href={rangeHref(basePath, resolveRange({ range: preset }, today))}
            aria-current={range.preset === preset ? "true" : undefined}
            className={`chip ${range.preset === preset ? "chip-active" : ""}`}
          >
            {PRESET_LABELS[preset]}
          </Link>
        ))}
      </nav>
      {/* Keyed by the period so the date boxes show the new dates after a preset is chosen. */}
      <Form key={`${range.startDay}:${range.endDay}`} action={`${basePath}#${PERIOD_ANCHOR}`} className="flex flex-wrap items-end gap-2" aria-label="Custom dates">
        <input type="hidden" name="range" value="custom" />
        <label className="text-[12.5px] font-semibold text-subtle">
          <span className="mb-1 block">From</span>
          <input type="date" name="from" defaultValue={range.startDay} max={today} required className={dateInput} />
        </label>
        <label className="text-[12.5px] font-semibold text-subtle">
          <span className="mb-1 block">To</span>
          <input type="date" name="to" defaultValue={range.endDay} max={today} required className={dateInput} />
        </label>
        <button type="submit" className={`btn btn-sm h-9 ${range.preset === "custom" ? "btn-dark" : "btn-ghost"}`}>
          <CalendarRange size={15} aria-hidden="true" /> Apply dates
        </button>
      </Form>
      <p className="label w-full text-subtle" aria-live="polite">Showing {rangeLabel(range)} · {range.days} {range.days === 1 ? "day" : "days"}</p>
    </div>
  );
}
