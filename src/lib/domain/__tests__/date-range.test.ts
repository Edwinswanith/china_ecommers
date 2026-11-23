import { describe, expect, it } from "vitest";
import { allowedViews, buildRangeTrend, defaultView, previousRange, rangeLabel, resolveRange, resolveView, sumRange } from "../date-range";

const TODAY = "2026-11-23";

describe("resolveRange", () => {
  it("defaults to the last 30 days", () => {
    expect(resolveRange({}, TODAY)).toMatchObject({ preset: "30d", startDay: "2026-10-25", endDay: TODAY, days: 30 });
  });

  it("resolves each preset to whole days ending today", () => {
    expect(resolveRange({ range: "today" }, TODAY)).toMatchObject({ startDay: TODAY, endDay: TODAY, days: 1 });
    expect(resolveRange({ range: "7d" }, TODAY)).toMatchObject({ startDay: "2026-11-17", days: 7 });
    expect(resolveRange({ range: "90d" }, TODAY)).toMatchObject({ startDay: "2026-08-26", days: 90 });
    expect(resolveRange({ range: "month" }, TODAY)).toMatchObject({ startDay: "2026-11-01", days: 23 });
    expect(resolveRange({ range: "12m" }, TODAY)).toMatchObject({ startDay: "2025-11-24", days: 365 });
  });

  it("accepts a custom range", () => {
    expect(resolveRange({ range: "custom", from: "2026-10-01", to: "2026-10-15" }, TODAY)).toMatchObject({ preset: "custom", startDay: "2026-10-01", endDay: "2026-10-15", days: 15 });
  });

  it("puts reversed custom dates the right way round", () => {
    expect(resolveRange({ range: "custom", from: "2026-10-15", to: "2026-10-01" }, TODAY)).toMatchObject({ startDay: "2026-10-01", endDay: "2026-10-15" });
  });

  it("does not look into the future", () => {
    expect(resolveRange({ range: "custom", from: "2026-11-20", to: "2026-12-31" }, TODAY)).toMatchObject({ startDay: "2026-11-20", endDay: TODAY, days: 4 });
  });

  it("falls back to 30 days for dates that are missing, malformed, impossible or too long", () => {
    const fallback = { preset: "30d", days: 30 };
    expect(resolveRange({ range: "custom" }, TODAY)).toMatchObject(fallback);
    expect(resolveRange({ range: "custom", from: "last week", to: "2026-10-15" }, TODAY)).toMatchObject(fallback);
    expect(resolveRange({ range: "custom", from: "2026-02-30", to: "2026-03-05" }, TODAY)).toMatchObject(fallback);
    expect(resolveRange({ range: "custom", from: "2020-01-01", to: "2026-10-15" }, TODAY)).toMatchObject(fallback);
    expect(resolveRange({ range: "custom", from: "2026-12-01", to: "2026-12-05" }, TODAY)).toMatchObject(fallback);
    expect(resolveRange({ range: "yesterday-ish" }, TODAY)).toMatchObject(fallback);
  });
});

describe("previousRange", () => {
  it("is the same number of days immediately before", () => {
    const range = resolveRange({ range: "7d" }, TODAY);
    expect(previousRange(range)).toMatchObject({ startDay: "2026-11-10", endDay: "2026-11-16", days: 7 });
  });
});

describe("rangeLabel", () => {
  it("is short for one day and drops a repeated year", () => {
    expect(rangeLabel(resolveRange({ range: "today" }, TODAY))).toBe("23 Nov 2026");
    expect(rangeLabel(resolveRange({ range: "7d" }, TODAY))).toBe("17 Nov – 23 Nov 2026");
    expect(rangeLabel(resolveRange({ range: "12m" }, TODAY))).toBe("24 Nov 2025 – 23 Nov 2026");
  });
});

describe("sumRange", () => {
  // A series of 10 days ending on TODAY: values 1..10.
  const daily = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it("adds up the days inside the range", () => {
    expect(sumRange(daily, TODAY, { startDay: "2026-11-21", endDay: TODAY })).toBe(8 + 9 + 10);
    expect(sumRange(daily, TODAY, { startDay: "2026-11-18", endDay: "2026-11-20" })).toBe(5 + 6 + 7);
  });

  it("counts days the series does not cover as zero", () => {
    expect(sumRange(daily, TODAY, { startDay: "2026-11-01", endDay: "2026-11-15" })).toBe(1 + 2);
    expect(sumRange(daily, TODAY, { startDay: "2026-10-01", endDay: "2026-10-05" })).toBe(0);
  });
});

describe("chart grouping", () => {
  it("picks a sensible default for the length of the period", () => {
    expect(defaultView(1)).toBe("daily");
    expect(defaultView(30)).toBe("daily");
    expect(defaultView(90)).toBe("weekly");
    expect(defaultView(365)).toBe("monthly");
  });

  it("only offers groupings that make sense for the period", () => {
    expect(allowedViews(7)).toEqual(["daily"]);
    expect(allowedViews(30)).toEqual(["daily", "weekly"]);
    expect(allowedViews(90)).toEqual(["daily", "weekly", "monthly"]);
    expect(allowedViews(365)).toEqual(["weekly", "monthly"]);
  });

  it("ignores a requested grouping that the period does not allow", () => {
    expect(resolveView("monthly", 7)).toBe("daily");
    expect(resolveView("weekly", 30)).toBe("weekly");
    expect(resolveView(undefined, 90)).toBe("weekly");
  });
});

describe("buildRangeTrend", () => {
  const daily = Array.from({ length: 60 }, () => 100);

  it("daily: one point per day in the range", () => {
    const trend = buildRangeTrend("daily", daily, TODAY, resolveRange({ range: "7d" }, TODAY));
    expect(trend.values).toEqual([100, 100, 100, 100, 100, 100, 100]);
    expect(trend.labels[0]).toBe("17 Nov");
    expect(trend.labels[6]).toBe("23 Nov");
  });

  it("weekly: 7-day groups counted back from the end, with a shorter first group if needed", () => {
    const trend = buildRangeTrend("weekly", daily, TODAY, resolveRange({ range: "custom", from: "2026-11-08", to: TODAY }, TODAY));
    // 16 days: 2 + 7 + 7
    expect(trend.values).toEqual([200, 700, 700]);
    expect(trend.labels).toEqual(["8 Nov", "10 Nov", "17 Nov"]);
  });

  it("monthly: calendar months, only the days inside the range", () => {
    const trend = buildRangeTrend("monthly", daily, TODAY, resolveRange({ range: "custom", from: "2026-10-20", to: TODAY }, TODAY));
    expect(trend.values).toEqual([1200, 2300]);
    expect(trend.labels).toEqual(["Oct 2026", "Nov 2026"]);
  });

  it("the points always add up to the period total", () => {
    const range = resolveRange({ range: "custom", from: "2026-10-03", to: "2026-11-19" }, TODAY);
    const total = sumRange(daily, TODAY, range);
    for (const view of ["daily", "weekly", "monthly"] as const) {
      expect(buildRangeTrend(view, daily, TODAY, range).values.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });
});
