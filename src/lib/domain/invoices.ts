import { dayKeyOf } from "./analytics";
import type { SellerOfRecord } from "./store-settings";

/**
 * Invoices for each seller's part of an order. Pure: the caller supplies the
 * lines, tax codes and seller; this works out the figures and the number.
 *
 * DEMO: while invoices are specimens, the HSN codes and GST rates below stand
 * in for the real ones a chartered accountant will confirm. Prices on Curio
 * include GST, so tax is worked back out of the price rather than added on.
 */

export interface TaxCode {
  /** HSN code for goods, SAC for services. */
  readonly code: string;
  readonly gstRateBps: number;
}

/** Placeholder tax codes by collection, used when a product has none of its own. */
export const DEMO_TAX_BY_COLLECTION: Readonly<Record<string, TaxCode>> = {
  desk: { code: "8543", gstRateBps: 1_800 },
  carry: { code: "8507", gstRateBps: 1_800 },
  home: { code: "9405", gstRateBps: 1_200 },
  audio: { code: "8518", gstRateBps: 1_800 },
};
export const DEMO_DEFAULT_TAX: TaxCode = { code: "8543", gstRateBps: 1_800 };
/** The demo tax code for a collection. */
export function demoTaxFor(collectionSlug: string): TaxCode {
  return DEMO_TAX_BY_COLLECTION[collectionSlug] ?? DEMO_DEFAULT_TAX;
}

/** A product's own tax code when it has one, otherwise its collection's demo code. */
export function taxCodeFor(product: { readonly hsnCode?: string | null; readonly gstRateBps?: number | null }, collectionSlug: string): TaxCode {
  const fallback = demoTaxFor(collectionSlug);
  return { code: product.hsnCode || fallback.code, gstRateBps: product.gstRateBps ?? fallback.gstRateBps };
}

/** Courier services, for the delivery charge line. */
export const DELIVERY_TAX: TaxCode = { code: "996812", gstRateBps: 1_800 };

export interface InvoiceInputLine {
  readonly description: string;
  readonly tax: TaxCode;
  readonly quantity: number;
  /** Price per unit including GST. */
  readonly unitPriceMinor: number;
}

export interface InvoiceLine extends InvoiceInputLine {
  readonly totalMinor: number;
  readonly taxableMinor: number;
  readonly gstMinor: number;
}

export interface InvoiceFigures {
  readonly lines: readonly InvoiceLine[];
  readonly taxableMinor: number;
  readonly gstMinor: number;
  readonly totalMinor: number;
  /** GST per rate, for the tax summary. */
  readonly byRate: ReadonlyArray<{ readonly gstRateBps: number; readonly taxableMinor: number; readonly gstMinor: number }>;
}

/** Split a GST-inclusive amount into taxable value and GST. The two always add back up to the amount. */
export function splitInclusive(amountMinor: number, gstRateBps: number): { taxableMinor: number; gstMinor: number } {
  const taxableMinor = Math.round((amountMinor * 10_000) / (10_000 + gstRateBps));
  return { taxableMinor, gstMinor: amountMinor - taxableMinor };
}

export function invoiceFigures(items: readonly InvoiceInputLine[], deliveryMinor: number): InvoiceFigures {
  const inputs: InvoiceInputLine[] = [
    ...items,
    ...(deliveryMinor > 0 ? [{ description: "Delivery charge", tax: DELIVERY_TAX, quantity: 1, unitPriceMinor: deliveryMinor }] : []),
  ];
  const lines = inputs.map((line): InvoiceLine => {
    const totalMinor = line.unitPriceMinor * line.quantity;
    return { ...line, totalMinor, ...splitInclusive(totalMinor, line.tax.gstRateBps) };
  });
  const rates = new Map<number, { taxableMinor: number; gstMinor: number }>();
  for (const line of lines) {
    const current = rates.get(line.tax.gstRateBps) ?? { taxableMinor: 0, gstMinor: 0 };
    rates.set(line.tax.gstRateBps, { taxableMinor: current.taxableMinor + line.taxableMinor, gstMinor: current.gstMinor + line.gstMinor });
  }
  const sum = (pick: (line: InvoiceLine) => number): number => lines.reduce((total, line) => total + pick(line), 0);
  return {
    lines,
    taxableMinor: sum((l) => l.taxableMinor),
    gstMinor: sum((l) => l.gstMinor),
    totalMinor: sum((l) => l.totalMinor),
    byRate: [...rates].sort(([a], [b]) => a - b).map(([gstRateBps, totals]) => ({ gstRateBps, ...totals })),
  };
}

/** India's financial year, April to March, e.g. "2026-27". */
export function financialYear(at: Date): string {
  const [year, month] = dayKeyOf(at).split("-").map(Number);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** A short prefix for a seller's invoice numbers: initials plus two characters of its id, so two sellers never share one. */
export function invoicePrefix(sellerName: string, sellerId: string): string {
  const initials = sellerName
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0].toUpperCase())
    .join("");
  return `${initials || "S"}${sellerId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase()}`;
}

/** e.g. "SB3F/2026-27/00042" */
export function invoiceNumber(prefix: string, year: string, sequence: number): string {
  return `${prefix}/${year}/${String(sequence).padStart(5, "0")}`;
}

/** DEMO: Curio's own details, until the company's registered office and GSTIN are known. */
export const MARKETPLACE_PARTY: Party = {
  name: "Curio Supply (demo company)",
  address: "Demo address: registered office to be confirmed, India",
  gstin: null,
};
export const MARKETPLACE_SERIES = "marketplace";
const MARKETPLACE_PREFIX = "CUR";

export interface Party {
  readonly name: string;
  readonly address: string;
  readonly gstin: string | null;
}

export interface ComposeInvoiceInput {
  readonly sellerOfRecord: SellerOfRecord;
  readonly vendor: { readonly id: string; readonly name: string; readonly city: string; readonly countryName: string; readonly address?: string | null; readonly gstin?: string | null };
  readonly items: readonly InvoiceInputLine[];
  readonly deliveryMinor: number;
  readonly issuedAt: Date;
}

export interface ComposedInvoice extends InvoiceFigures {
  readonly series: string;
  readonly prefix: string;
  readonly financialYear: string;
  readonly seller: Party;
  readonly supplier: Party | null;
}

/** Everything about an invoice except its sequence number, which the database hands out. */
export function composeInvoice(input: ComposeInvoiceInput): ComposedInvoice {
  const { vendor } = input;
  const vendorParty: Party = {
    name: vendor.name,
    address: vendor.address?.trim() || `${vendor.city}, ${vendor.countryName}`,
    gstin: vendor.gstin?.trim() || null,
  };
  const asMarketplace = input.sellerOfRecord === "marketplace";
  return {
    ...invoiceFigures(input.items, input.deliveryMinor),
    series: asMarketplace ? MARKETPLACE_SERIES : vendor.id,
    prefix: asMarketplace ? MARKETPLACE_PREFIX : invoicePrefix(vendor.name, vendor.id),
    financialYear: financialYear(input.issuedAt),
    seller: asMarketplace ? MARKETPLACE_PARTY : vendorParty,
    supplier: asMarketplace ? vendorParty : null,
  };
}
