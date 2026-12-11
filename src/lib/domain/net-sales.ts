/**
 * How the sales figures on the dashboards relate to each other. Pure: callers
 * pass totals in minor units for one period and one scope (the marketplace or
 * a single seller).
 *
 * Sales are counted per shipment (one per seller per order), so an order with
 * two sellers adds once to each seller and once to the marketplace, and the
 * sellers' figures always add up to the marketplace figure.
 */

export type SalesLineKey = "gross" | "discounts" | "refunds" | "net";

export interface SalesLine {
  readonly key: SalesLineKey;
  readonly label: string;
  readonly definition: string;
  /** Minor units. Discounts and refunds are positive amounts that are taken away. */
  readonly amountMinor: number;
  /** Discounts and refunds are subtracted from gross sales. */
  readonly subtract: boolean;
  /** True when this kind of amount is not recorded yet, so a zero means "none yet", not "none happened". */
  readonly notTrackedYet: boolean;
}

export interface SalesInputs {
  readonly grossMinor: number;
  /** Null while the store has no discounts feature. */
  readonly discountsMinor: number | null;
  /** Null while the store has no refunds feature. */
  readonly refundsMinor: number | null;
}

export const SALES_DEFINITIONS: Readonly<Record<SalesLineKey, { readonly label: string; readonly definition: string }>> = {
  gross: { label: "Gross sales", definition: "Item prices times quantities on paid orders, before shipping and duties. Cancelled shipments are left out." },
  discounts: { label: "Discounts", definition: "Money taken off item prices by coupons or offers." },
  refunds: { label: "Refunds", definition: "Money returned to customers for items already paid for." },
  net: { label: "Net sales", definition: "Gross sales minus discounts and refunds. This is the figure used everywhere else on this page." },
};

const nonNegative = (value: number | null): number => (value === null || !Number.isFinite(value) ? 0 : Math.max(0, Math.round(value)));

export function salesBreakdown(inputs: SalesInputs): SalesLine[] {
  const gross = nonNegative(inputs.grossMinor);
  const discounts = nonNegative(inputs.discountsMinor);
  const refunds = nonNegative(inputs.refundsMinor);
  const line = (key: SalesLineKey, amountMinor: number, subtract: boolean, notTrackedYet: boolean): SalesLine => ({ key, ...SALES_DEFINITIONS[key], amountMinor, subtract, notTrackedYet });
  return [
    line("gross", gross, false, false),
    line("discounts", discounts, true, inputs.discountsMinor === null),
    line("refunds", refunds, true, inputs.refundsMinor === null),
    line("net", gross - discounts - refunds, false, false),
  ];
}

/** The marketplace total from per-seller totals. Exists so tests can pin the "adds up" rule. */
export function marketplaceTotal(perSellerMinor: readonly number[]): number {
  return perSellerMinor.reduce((total, value) => total + value, 0);
}
