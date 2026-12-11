import { describe, expect, it } from "vitest";
import { composeInvoice, DELIVERY_TAX, MARKETPLACE_PARTY, MARKETPLACE_SERIES, DEMO_DEFAULT_TAX, DEMO_TAX_BY_COLLECTION, financialYear, invoiceFigures, invoiceNumber, invoicePrefix, splitInclusive, taxCodeFor } from "../invoices";

describe("splitInclusive", () => {
  it("works GST back out of a price that includes it", () => {
    expect(splitInclusive(118_00, 1_800)).toEqual({ taxableMinor: 100_00, gstMinor: 18_00 });
  });

  it("always adds back up to the amount", () => {
    for (const amount of [1, 99, 799_00, 6_999_00, 12_345]) {
      for (const rate of [0, 500, 1_200, 1_800, 2_800]) {
        const { taxableMinor, gstMinor } = splitInclusive(amount, rate);
        expect(taxableMinor + gstMinor).toBe(amount);
      }
    }
  });
});

describe("invoiceFigures", () => {
  const lines = [
    { description: "Floating lamp", tax: { code: "9405", gstRateBps: 1_200 }, quantity: 1, unitPriceMinor: 6_999_00 },
    { description: "Power bank", tax: { code: "8507", gstRateBps: 1_800 }, quantity: 2, unitPriceMinor: 1_799_00 },
  ];

  it("totals equal what the shopper paid for this seller's part, delivery included", () => {
    const figures = invoiceFigures(lines, 99_00);
    expect(figures.totalMinor).toBe(6_999_00 + 2 * 1_799_00 + 99_00);
    expect(figures.taxableMinor + figures.gstMinor).toBe(figures.totalMinor);
    expect(figures.lines.at(-1)).toMatchObject({ description: "Delivery charge", tax: DELIVERY_TAX, totalMinor: 99_00 });
  });

  it("leaves out the delivery line when delivery was free", () => {
    expect(invoiceFigures(lines, 0).lines).toHaveLength(2);
  });

  it("summarises tax by rate", () => {
    const figures = invoiceFigures(lines, 0);
    expect(figures.byRate.map((r) => r.gstRateBps)).toEqual([1_200, 1_800]);
    expect(figures.byRate.reduce((sum, r) => sum + r.gstMinor, 0)).toBe(figures.gstMinor);
  });
});

describe("numbering", () => {
  it("uses India's April-to-March financial year in India time", () => {
    expect(financialYear(new Date("2026-12-11T10:00:00Z"))).toBe("2026-27");
    // 18:29 UTC on 31 March is 23:59 in India; 18:30 UTC is midnight on 1 April.
    expect(financialYear(new Date("2027-03-31T18:29:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2027-03-31T18:30:00Z"))).toBe("2027-28");
  });

  it("builds a prefix that differs between sellers with the same initials", () => {
    expect(invoicePrefix("Shenzhen Brightworks", "3f2a")).toBe("SB3F");
    expect(invoicePrefix("Seoul Beats", "9c01")).toBe("SB9C");
  });

  it("pads the sequence", () => {
    expect(invoiceNumber("SB3F", "2026-27", 42)).toBe("SB3F/2026-27/00042");
  });
});

describe("taxCodeFor", () => {
  it("prefers the product's own code and rate", () => {
    expect(taxCodeFor({ hsnCode: "8471", gstRateBps: 2_800 }, "home")).toEqual({ code: "8471", gstRateBps: 2_800 });
  });

  it("falls back to the collection's demo code, then the default", () => {
    expect(taxCodeFor({}, "home")).toEqual(DEMO_TAX_BY_COLLECTION.home);
    expect(taxCodeFor({ hsnCode: null, gstRateBps: null }, "unknown")).toEqual(DEMO_DEFAULT_TAX);
  });
});

describe("composeInvoice", () => {
  const vendor = { id: "3f2a-9", name: "Shenzhen Brightworks", city: "Shenzhen", countryName: "China", address: "Unit 1, Nanshan", gstin: null };
  const items = [{ description: "Lamp", tax: { code: "9405", gstRateBps: 1_200 }, quantity: 1, unitPriceMinor: 6_999_00 }];
  const issuedAt = new Date("2026-12-11T10:00:00Z");

  it("puts the vendor at the head when vendors are the seller, numbered in the vendor's own series", () => {
    const invoice = composeInvoice({ sellerOfRecord: "vendor", vendor, items, deliveryMinor: 0, issuedAt });
    expect(invoice.seller.name).toBe("Shenzhen Brightworks");
    expect(invoice.supplier).toBeNull();
    expect(invoice.series).toBe("3f2a-9");
    expect(invoice.prefix).toBe("SB3F");
  });

  it("puts Curio at the head and names the vendor as supplier when Curio is the seller", () => {
    const invoice = composeInvoice({ sellerOfRecord: "marketplace", vendor, items, deliveryMinor: 0, issuedAt });
    expect(invoice.seller).toEqual(MARKETPLACE_PARTY);
    expect(invoice.supplier?.name).toBe("Shenzhen Brightworks");
    expect(invoice.series).toBe(MARKETPLACE_SERIES);
  });

  it("falls back to city and country when the vendor has no address yet", () => {
    const invoice = composeInvoice({ sellerOfRecord: "vendor", vendor: { ...vendor, address: null }, items, deliveryMinor: 0, issuedAt });
    expect(invoice.seller.address).toBe("Shenzhen, China");
  });
});
