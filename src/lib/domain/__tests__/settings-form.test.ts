import { describe, expect, it } from "vitest";
import { FIELD, parseSettingsForm, type SettingsFormInput } from "../settings-form";

const now = new Date("2026-12-11T06:00:00Z");
const base: SettingsFormInput = {
  fields: { [FIELD.shipping]: "99", [FIELD.threshold]: "999", [FIELD.dutyMode]: "included", [FIELD.dutyRate]: "", [FIELD.commission]: "12" },
  confirmed: [],
  categoryIds: ["audio", "lighting"],
  vendorIds: ["v1"],
  today: "2026-12-11",
  now,
};
const withFields = (fields: Record<string, string>, extra: Partial<SettingsFormInput> = {}): SettingsFormInput => ({ ...base, ...extra, fields: { ...base.fields, ...fields } });

describe("parseSettingsForm", () => {
  it("reads the demo values and takes effect now", () => {
    const result = parseSettingsForm(base);
    expect(result).toMatchObject({ ok: true, effectiveFrom: now, confirmed: [] });
    if (result.ok) expect(result.values).toMatchObject({ shippingPerSellerMinor: 9_900, freeShippingThresholdMinor: 99_900, dutyMode: "included", defaultCommissionBps: 1_200, categoryCommissionBps: {}, vendorCommissionBps: {} });
  });

  it("reads who is the seller on invoices, defaulting to each vendor", () => {
    expect(parseSettingsForm(base)).toMatchObject({ ok: true, values: { sellerOfRecord: "vendor" } });
    expect(parseSettingsForm(withFields({ [FIELD.sellerOfRecord]: "marketplace" }))).toMatchObject({ ok: true, values: { sellerOfRecord: "marketplace" } });
    expect(parseSettingsForm(withFields({ [FIELD.sellerOfRecord]: "someone-else" }))).toMatchObject({ ok: true, values: { sellerOfRecord: "vendor" } });
  });

  it("treats an empty threshold as never free", () => {
    const result = parseSettingsForm(withFields({ [FIELD.threshold]: "" }));
    expect(result.ok && result.values.freeShippingThresholdMinor).toBeNull();
  });

  it("keeps only filled-in overrides and ignores unknown ids", () => {
    const result = parseSettingsForm(withFields({ [FIELD.category("audio")]: "15", [FIELD.category("lighting")]: "", [FIELD.vendor("v1")]: "8", [FIELD.vendor("intruder")]: "1" }));
    expect(result.ok && result.values.categoryCommissionBps).toEqual({ audio: 1_500 });
    expect(result.ok && result.values.vendorCommissionBps).toEqual({ v1: 800 });
  });

  it("needs a duty rate only when duties are estimated", () => {
    expect(parseSettingsForm(withFields({ [FIELD.dutyMode]: "estimated" }))).toEqual({ ok: false, fieldErrors: { [FIELD.dutyRate]: expect.any(String) } });
    const result = parseSettingsForm(withFields({ [FIELD.dutyMode]: "estimated", [FIELD.dutyRate]: "10" }));
    expect(result.ok && result.values).toMatchObject({ dutyMode: "estimated", dutyRateBps: 1_000 });
  });

  it("reports every bad field at once", () => {
    const result = parseSettingsForm(withFields({ [FIELD.shipping]: "abc", [FIELD.commission]: "120", [FIELD.category("audio")]: "x" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors).sort()).toEqual([FIELD.category("audio"), FIELD.commission, FIELD.shipping].sort());
  });

  it("schedules a change for the start of a later day", () => {
    const result = parseSettingsForm(withFields({ [FIELD.when]: "date", [FIELD.date]: "2027-01-01" }));
    expect(result.ok && result.effectiveFrom.toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });

  it.each(["2026-12-11", "2026-12-01", "2028-01-01", "soon"])("rejects the schedule date %s", (date) => {
    expect(parseSettingsForm(withFields({ [FIELD.when]: "date", [FIELD.date]: date })).ok).toBe(false);
  });

  it("keeps only known confirmed groups", () => {
    const result = parseSettingsForm({ ...base, confirmed: ["shipping", "commission", "bogus"] });
    expect(result.ok && result.confirmed).toEqual(["shipping", "commission"]);
  });
});
