import { addDays, startOfDay } from "./analytics";
import { DEMO_MONEY_SETTINGS, LIMITS, parsePercent, parseRupees, SETTING_GROUPS, type DutyMode, type MoneySettings, type SettingGroup } from "./store-settings";

/** How far ahead a change can be scheduled. */
export const MAX_SCHEDULE_DAYS = 365;

/** Form field names, shared by the form and the parser. */
export const FIELD = {
  shipping: "shipping",
  threshold: "freeThreshold",
  dutyMode: "dutyMode",
  dutyRate: "dutyRate",
  commission: "defaultCommission",
  category: (id: string) => `category:${id}`,
  vendor: (id: string) => `vendor:${id}`,
  sellerOfRecord: "sellerOfRecord",
  confirm: "confirm",
  when: "effectiveWhen",
  date: "effectiveDate",
} as const;

export interface SettingsFormInput {
  /** Single-value fields by name. */
  readonly fields: Readonly<Record<string, string | undefined>>;
  /** Ticked "confirmed" boxes. */
  readonly confirmed: readonly string[];
  readonly categoryIds: readonly string[];
  readonly vendorIds: readonly string[];
  /** Today in the store's time zone, e.g. "2026-12-11". */
  readonly today: string;
  readonly now: Date;
}

export type SettingsFormResult =
  | { readonly ok: true; readonly values: MoneySettings; readonly confirmed: SettingGroup[]; readonly effectiveFrom: Date }
  | { readonly ok: false; readonly fieldErrors: Readonly<Record<string, string>> };

const RATE_ERROR = "Enter a percentage from 0 to 50, e.g. 12 or 12.5.";

export function parseSettingsForm(input: SettingsFormInput): SettingsFormResult {
  const errors: Record<string, string> = {};
  const field = (name: string): string => (input.fields[name] ?? "").trim();

  const shipping = parseRupees(field(FIELD.shipping), LIMITS.shippingMinor);
  if (shipping === null) errors[FIELD.shipping] = "Enter an amount in rupees, e.g. 99. Use 0 for free delivery.";

  const thresholdText = field(FIELD.threshold);
  const threshold = thresholdText === "" ? null : parseRupees(thresholdText, LIMITS.thresholdMinor);
  if (thresholdText !== "" && threshold === null) errors[FIELD.threshold] = "Enter an amount in rupees, or leave it empty if delivery is never free.";

  const dutyMode: DutyMode = field(FIELD.dutyMode) === "estimated" ? "estimated" : "included";
  const dutyRateText = field(FIELD.dutyRate);
  const dutyRate = dutyRateText === "" ? (dutyMode === "estimated" ? null : DEMO_MONEY_SETTINGS.dutyRateBps) : parsePercent(dutyRateText);
  if (dutyRate === null) errors[FIELD.dutyRate] = RATE_ERROR;

  const commission = parsePercent(field(FIELD.commission));
  if (commission === null) errors[FIELD.commission] = RATE_ERROR;

  /** Blank means "use the default"; anything else must be a valid rate. */
  const overrides = (ids: readonly string[], nameOf: (id: string) => string): Record<string, number> =>
    Object.fromEntries(
      ids.flatMap((id) => {
        const text = field(nameOf(id));
        if (text === "") return [];
        const bps = parsePercent(text);
        if (bps === null) {
          errors[nameOf(id)] = RATE_ERROR;
          return [];
        }
        return [[id, bps]];
      }),
    );
  const categoryCommissionBps = overrides(input.categoryIds, FIELD.category);
  const vendorCommissionBps = overrides(input.vendorIds, FIELD.vendor);

  let effectiveFrom = input.now;
  if (field(FIELD.when) === "date") {
    const day = field(FIELD.date);
    const latest = addDays(input.today, MAX_SCHEDULE_DAYS);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= input.today || day > latest) {
      errors[FIELD.date] = `Choose a date after today and within ${MAX_SCHEDULE_DAYS} days.`;
    } else {
      effectiveFrom = startOfDay(day);
    }
  }

  if (Object.keys(errors).length > 0 || shipping === null || commission === null || dutyRate === null) return { ok: false, fieldErrors: errors };
  return {
    ok: true,
    values: {
      shippingPerSellerMinor: shipping,
      freeShippingThresholdMinor: threshold,
      dutyMode,
      dutyRateBps: dutyRate,
      defaultCommissionBps: commission,
      categoryCommissionBps,
      vendorCommissionBps,
      sellerOfRecord: field(FIELD.sellerOfRecord) === "marketplace" ? "marketplace" : "vendor",
    },
    confirmed: SETTING_GROUPS.filter((group) => input.confirmed.includes(group)),
    effectiveFrom,
  };
}
