/**
 * The period a dashboard reports on. Pure functions: callers pass in "today"
 * (a store-local day key like "2026-11-23") so results are repeatable.
 */
import { addDays, DAYS_PER_WEEK, monthLabel, shortDayLabel, type TrendSeries, type TrendView } from "./analytics";

export const RANGE_PRESETS = ["today", "7d", "30d", "90d", "month", "12m", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const DEFAULT_PRESET: RangePreset = "30d";
/** The longest custom period, so one request cannot ask for unbounded history. */
export const MAX_RANGE_DAYS = 730;

export const PRESET_LABELS: Readonly<Record<Exclude<RangePreset, "custom">, string>> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  month: "This month",
  "12m": "Last 12 months",
};

const ROLLING_DAYS: Readonly<Partial<Record<RangePreset, number>>> = { today: 1, "7d": 7, "30d": 30, "90d": 90, "12m": 365 };

/** Longest period shown one point per day; shortest shown per week; shortest shown per month. */
const MAX_DAYS_FOR_DAILY = 92;
const MIN_DAYS_FOR_WEEKLY = 14;
const MIN_DAYS_FOR_MONTHLY = 60;
const MAX_DAYS_DEFAULT_DAILY = 31;
const MAX_DAYS_DEFAULT_WEEKLY = 182;

const DAY_MS = 86_400_000;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

export interface DaySpan {
  readonly startDay: string;
  readonly endDay: string;
}

export interface DateRange extends DaySpan {
  readonly preset: RangePreset;
  /** Whole days in the period, counting both ends. */
  readonly days: number;
}

export interface RangeParams {
  readonly range?: string;
  readonly from?: string;
  readonly to?: string;
}

const toUtc = (dayKey: string): number => Date.parse(`${dayKey}T00:00:00Z`);

/** Days from `fromDay` to `toDay` (0 when they are the same day). */
export function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((toUtc(toDay) - toUtc(fromDay)) / DAY_MS);
}

/** A real calendar day in YYYY-MM-DD form, or null. Rejects "2026-02-30". */
function parseDay(value: string | undefined): string | null {
  if (!value || !DAY_KEY.test(value)) return null;
  const time = toUtc(value);
  return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value ? null : value;
}

const span = (preset: RangePreset, startDay: string, endDay: string): DateRange => ({ preset, startDay, endDay, days: daysBetween(startDay, endDay) + 1 });

function customRange(params: RangeParams, today: string): DateRange | null {
  const from = parseDay(params.from);
  const to = parseDay(params.to);
  if (!from || !to) return null;
  const [first, last] = from <= to ? [from, to] : [to, from];
  if (first > today) return null;
  const range = span("custom", first, last > today ? today : last);
  return range.days > MAX_RANGE_DAYS ? null : range;
}

/** The period the URL asks for. Anything missing or invalid becomes the last 30 days. */
export function resolveRange(params: RangeParams, today: string): DateRange {
  const preset = RANGE_PRESETS.find((option) => option === params.range) ?? DEFAULT_PRESET;
  if (preset === "custom") return customRange(params, today) ?? resolveRange({}, today);
  if (preset === "month") return span(preset, `${today.slice(0, 8)}01`, today);
  const days = ROLLING_DAYS[preset] ?? 30;
  return span(preset, addDays(today, -(days - 1)), today);
}

/** The same number of days immediately before, for "compared with the period before". */
export function previousRange(range: DaySpan & { readonly days: number }): DaySpan & { readonly days: number } {
  const endDay = addDays(range.startDay, -1);
  return { startDay: addDays(endDay, -(range.days - 1)), endDay, days: range.days };
}

/** "17 Nov – 23 Nov 2026" */
export function rangeLabel(range: DaySpan): string {
  const startYear = range.startDay.slice(0, 4);
  const endYear = range.endDay.slice(0, 4);
  const end = `${shortDayLabel(range.endDay)} ${endYear}`;
  if (range.startDay === range.endDay) return end;
  return `${shortDayLabel(range.startDay)}${startYear === endYear ? "" : ` ${startYear}`} – ${end}`;
}

/** The values of a daily series (ending on `seriesEndDay`) that fall inside the span. Days the series does not cover are zero. */
function sliceRange(daily: readonly number[], seriesEndDay: string, range: DaySpan): number[] {
  const length = daysBetween(range.startDay, range.endDay) + 1;
  const firstIndex = daily.length - 1 - daysBetween(range.startDay, seriesEndDay);
  return Array.from({ length }, (_, offset) => daily[firstIndex + offset] ?? 0);
}

export function sumRange(daily: readonly number[], seriesEndDay: string, range: DaySpan): number {
  return sliceRange(daily, seriesEndDay, range).reduce((total, value) => total + value, 0);
}

/** How the chart groups a period when the viewer has not chosen. */
export function defaultView(days: number): TrendView {
  if (days <= MAX_DAYS_DEFAULT_DAILY) return "daily";
  return days <= MAX_DAYS_DEFAULT_WEEKLY ? "weekly" : "monthly";
}

/** Groupings that give a readable chart for a period of this length. */
export function allowedViews(days: number): TrendView[] {
  const views: TrendView[] = [];
  if (days <= MAX_DAYS_FOR_DAILY) views.push("daily");
  if (days >= MIN_DAYS_FOR_WEEKLY) views.push("weekly");
  if (days >= MIN_DAYS_FOR_MONTHLY) views.push("monthly");
  return views;
}

export function resolveView(requested: string | undefined, days: number): TrendView {
  return allowedViews(days).find((view) => view === requested) ?? defaultView(days);
}

/** The chart series for a period, grouped by day, by 7 days counted back from the end, or by calendar month. */
export function buildRangeTrend(view: TrendView, daily: readonly number[], seriesEndDay: string, range: DateRange): TrendSeries {
  const values = sliceRange(daily, seriesEndDay, range);
  const dayAt = (index: number): string => addDays(range.startDay, index);
  if (view === "daily") return { labels: values.map((_, index) => shortDayLabel(dayAt(index))), values };

  // Each group is identified by the index of its first day.
  const groupStart = (index: number): number => {
    if (view === "monthly") return daysBetween(range.startDay, `${dayAt(index).slice(0, 8)}01` < range.startDay ? range.startDay : `${dayAt(index).slice(0, 8)}01`);
    // Weeks are counted back from the last day so the most recent week is always complete.
    const weeksFromEnd = Math.floor((values.length - 1 - index) / DAYS_PER_WEEK);
    return Math.max(0, values.length - (weeksFromEnd + 1) * DAYS_PER_WEEK);
  };
  const totals = new Map<number, number>();
  values.forEach((value, index) => totals.set(groupStart(index), (totals.get(groupStart(index)) ?? 0) + value));
  const starts = [...totals.keys()].sort((a, b) => a - b);
  return {
    labels: starts.map((start) => (view === "monthly" ? monthLabel(dayAt(start).slice(0, 7)) : shortDayLabel(dayAt(start)))),
    values: starts.map((start) => totals.get(start) ?? 0),
  };
}

/** How many days of history (ending today) a dashboard must load to show this period and the one before it. */
export function historyDaysFor(range: DateRange, today: string, minimum: number): number {
  return Math.max(minimum, daysBetween(previousRange(range).startDay, today) + 1);
}

/** URL search params that select this period. The default period needs none. */
export function rangeQuery(range: DateRange): Record<string, string> {
  if (range.preset === "custom") return { range: "custom", from: range.startDay, to: range.endDay };
  return range.preset === DEFAULT_PRESET ? {} : { range: range.preset };
}

/** The page anchor of the sales section, so choosing a period keeps that section in view. */
export const PERIOD_ANCHOR = "period";

/** A link to `basePath` showing this period, optionally with a chart grouping. */
export function rangeHref(basePath: string, range: DateRange, view?: TrendView): string {
  const query = new URLSearchParams({ ...rangeQuery(range), ...(view && view !== defaultView(range.days) ? { view } : {}) }).toString();
  return `${basePath}${query ? `?${query}` : ""}#${PERIOD_ANCHOR}`;
}
