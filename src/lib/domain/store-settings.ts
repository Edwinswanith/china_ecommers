/**
 * The marketplace's money rules: delivery charges, duties and commission.
 * Pure: values come in, amounts come out. Amounts are in minor units (paise),
 * rates in basis points (1200 = 12%), so every calculation stays in integers.
 *
 * Until the business confirms real figures, the store runs on DEMO_MONEY_SETTINGS
 * and every screen that shows one of these values tags it "Demo value".
 */

export type DutyMode = "included" | "estimated";
/** Who sells to the shopper on paper: Curio itself, or each vendor through Curio. Decides whose details head an invoice. */
export type SellerOfRecord = "vendor" | "marketplace";

export interface MoneySettings {
  /** Delivery charge for each seller in the cart, since each seller ships a separate parcel. */
  readonly shippingPerSellerMinor: number;
  /** Delivery is free for the whole order once the items reach this amount. Null means never free. */
  readonly freeShippingThresholdMinor: number | null;
  /** "included": prices already include duties. "estimated": an estimate is added at checkout. */
  readonly dutyMode: DutyMode;
  /** Used only when dutyMode is "estimated". */
  readonly dutyRateBps: number;
  readonly defaultCommissionBps: number;
  /** Category id → rate. */
  readonly categoryCommissionBps: Readonly<Record<string, number>>;
  /** Vendor id → rate. Beats the category rate. */
  readonly vendorCommissionBps: Readonly<Record<string, number>>;
  readonly sellerOfRecord: SellerOfRecord;
}

/** The groups a person confirms one at a time; anything unconfirmed shows as a demo value. */
export const SETTING_GROUPS = ["shipping", "duties", "commission", "invoices"] as const;
export type SettingGroup = (typeof SETTING_GROUPS)[number];

export const SETTING_GROUP_LABELS: Readonly<Record<SettingGroup, string>> = {
  shipping: "Delivery charges",
  duties: "Customs duties",
  commission: "Commission",
  invoices: "Invoices",
};

export const DEMO_MONEY_SETTINGS: MoneySettings = {
  shippingPerSellerMinor: 9_900,
  freeShippingThresholdMinor: 99_900,
  dutyMode: "included",
  dutyRateBps: 1_000,
  defaultCommissionBps: 1_200,
  categoryCommissionBps: {},
  vendorCommissionBps: {},
  sellerOfRecord: "vendor",
};

/** Upper limits that catch typing mistakes (e.g. 1200 typed as a percentage). */
export const LIMITS = {
  shippingMinor: 1_000_000,
  thresholdMinor: 100_000_000,
  rateBps: 5_000,
} as const;

const BPS = 10_000;

/** Rounds half up, so ₹0.50 of commission is ₹1, never a fraction of a paisa. */
const applyRate = (amountMinor: number, bps: number): number => Math.round((amountMinor * bps) / BPS);

/** The parts of the settings a shopper's browser may see. Commission rates stay on the server. */
export type PricingRules = Pick<MoneySettings, "shippingPerSellerMinor" | "freeShippingThresholdMinor" | "dutyMode" | "dutyRateBps">;

export function pricingRulesOf(settings: MoneySettings): PricingRules {
  const { shippingPerSellerMinor, freeShippingThresholdMinor, dutyMode, dutyRateBps } = settings;
  return { shippingPerSellerMinor, freeShippingThresholdMinor, dutyMode, dutyRateBps };
}

/** No delivery charge and no duties: for historic seed orders placed before charges existed. */
export const NO_CHARGES: PricingRules = { shippingPerSellerMinor: 0, freeShippingThresholdMinor: null, dutyMode: "included", dutyRateBps: 0 };

export interface ShippingQuote {
  readonly perSellerMinor: number;
  readonly sellerCount: number;
  readonly totalMinor: number;
  readonly free: boolean;
  /** How much more to add for free delivery, or null when it is already free or never free. */
  readonly amountToFreeMinor: number | null;
}

export function quoteShipping(sellerCount: number, itemsSubtotalMinor: number, settings: PricingRules): ShippingQuote {
  const sellers = Math.max(0, Math.floor(sellerCount));
  const threshold = settings.freeShippingThresholdMinor;
  const free = sellers === 0 || settings.shippingPerSellerMinor === 0 || (threshold !== null && itemsSubtotalMinor >= threshold);
  const perSellerMinor = free ? 0 : settings.shippingPerSellerMinor;
  return {
    perSellerMinor,
    sellerCount: sellers,
    totalMinor: perSellerMinor * sellers,
    free,
    amountToFreeMinor: !free && threshold !== null ? threshold - itemsSubtotalMinor : null,
  };
}

/** Duties added on top of the price. Zero when prices already include them. */
export function estimateDuties(itemsSubtotalMinor: number, settings: PricingRules): number {
  return settings.dutyMode === "estimated" ? applyRate(itemsSubtotalMinor, settings.dutyRateBps) : 0;
}

export type CommissionSource = "vendor" | "category" | "default";

export interface CommissionResult {
  readonly bps: number;
  readonly amountMinor: number;
  readonly source: CommissionSource;
}

/** A vendor's own rate beats their product's category rate, which beats the default. */
export function resolveCommission(line: { vendorId: string; categoryId: string; lineTotalMinor: number }, settings: MoneySettings): CommissionResult {
  const vendorRate = settings.vendorCommissionBps[line.vendorId];
  const categoryRate = settings.categoryCommissionBps[line.categoryId];
  const [bps, source]: [number, CommissionSource] =
    vendorRate !== undefined ? [vendorRate, "vendor"] : categoryRate !== undefined ? [categoryRate, "category"] : [settings.defaultCommissionBps, "default"];
  return { bps, amountMinor: applyRate(line.lineTotalMinor, bps), source };
}

/** "12%" or "12.5%" */
export function formatRate(bps: number): string {
  const percent = bps / 100;
  return `${Number.isInteger(percent) ? percent : percent.toFixed(2).replace(/0$/, "")}%`;
}

/** "12.5" (a percentage typed by a person) → 1250 basis points. Null when it is not a number in range. */
export function parsePercent(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return null;
  const bps = Math.round(Number(text) * 100);
  return bps <= LIMITS.rateBps ? bps : null;
}

/** "99" or "99.50" (rupees typed by a person) → 9950 paise. Null when it is not a valid amount. */
export function parseRupees(raw: string, maxMinor: number): number | null {
  const text = raw.trim().replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) return null;
  const minor = Math.round(Number(text) * 100);
  return minor <= maxMinor ? minor : null;
}

export const SELLER_OF_RECORD_LABELS: Readonly<Record<SellerOfRecord, string>> = {
  vendor: "each vendor",
  marketplace: "Curio",
};

const rupees = (minor: number): string => `₹${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Plain-language list of what changed between two versions, for the audit
 * log, e.g. ["Delivery per seller ₹99 → ₹149", "Audio commission 15% → removed"].
 */
export function describeSettingsChanges(
  before: MoneySettings,
  after: MoneySettings,
  names: { readonly categories: ReadonlyMap<string, string>; readonly vendors: ReadonlyMap<string, string> },
): string[] {
  const changes: string[] = [];
  const add = (label: string, from: string, to: string): void => {
    if (from !== to) changes.push(`${label} ${from} → ${to}`);
  };
  add("Delivery per seller", rupees(before.shippingPerSellerMinor), rupees(after.shippingPerSellerMinor));
  const threshold = (value: number | null): string => (value === null ? "never free" : rupees(value));
  add("Free delivery from", threshold(before.freeShippingThresholdMinor), threshold(after.freeShippingThresholdMinor));
  const duty = (s: MoneySettings): string => (s.dutyMode === "included" ? "included in prices" : `estimated at ${formatRate(s.dutyRateBps)}`);
  add("Duties", duty(before), duty(after));
  add("Default commission", formatRate(before.defaultCommissionBps), formatRate(after.defaultCommissionBps));
  add("Seller on invoices", SELLER_OF_RECORD_LABELS[before.sellerOfRecord], SELLER_OF_RECORD_LABELS[after.sellerOfRecord]);

  const overrides = (label: string, from: Readonly<Record<string, number>>, to: Readonly<Record<string, number>>, nameOf: ReadonlyMap<string, string>): void => {
    for (const id of [...new Set([...Object.keys(from), ...Object.keys(to)])].sort()) {
      const was = from[id] === undefined ? "not set" : formatRate(from[id]);
      const now = to[id] === undefined ? "removed" : formatRate(to[id]);
      if (from[id] !== to[id]) changes.push(`${nameOf.get(id) ?? id} ${label} ${from[id] === undefined ? "set to " + formatRate(to[id]) : `${was} → ${now}`}`);
    }
  };
  overrides("commission", before.categoryCommissionBps, after.categoryCommissionBps, names.categories);
  overrides("commission", before.vendorCommissionBps, after.vendorCommissionBps, names.vendors);
  return changes;
}

/** Flat fields for the audit log's before/after record. */
export function settingsSnapshot(values: MoneySettings, confirmed: Iterable<SettingGroup>): Record<string, string | number | null> {
  return {
    shippingPerSellerMinor: values.shippingPerSellerMinor,
    freeShippingThresholdMinor: values.freeShippingThresholdMinor,
    dutyMode: values.dutyMode,
    dutyRateBps: values.dutyRateBps,
    defaultCommissionBps: values.defaultCommissionBps,
    categoryCommissionBps: JSON.stringify(values.categoryCommissionBps),
    vendorCommissionBps: JSON.stringify(values.vendorCommissionBps),
    sellerOfRecord: values.sellerOfRecord,
    confirmed: [...confirmed].sort().join(","),
  };
}
