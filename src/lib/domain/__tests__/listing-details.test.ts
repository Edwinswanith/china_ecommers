import { describe, expect, it } from "vitest";
import { businessDetailsSchema, productSchema } from "@/lib/validation/schemas";

const product = {
  name: "Halo Lamp",
  tagline: "A lamp that floats above its base.",
  description: "A levitating lamp with three warm brightness levels and wireless power, made for desks.",
  categoryId: "5b0f7c1e-2f6a-4a51-9a51-1f5b8a1c2d3e",
  sku: "HL-1",
  price: "2499",
  stock: "5",
  weightGrams: "900",
  status: "active",
  originCountry: "CN",
};

describe("product listing details", () => {
  it("needs a known country of origin", () => {
    expect(productSchema.safeParse(product).success).toBe(true);
    expect(productSchema.safeParse({ ...product, originCountry: "" }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, originCountry: "XX" }).success).toBe(false);
  });

  it("accepts an optional 4-8 digit HSN code and a GST slab", () => {
    expect(productSchema.parse({ ...product, hsnCode: "9405", gstRate: "12" })).toMatchObject({ hsnCode: "9405", gstRate: "12" });
    expect(productSchema.parse(product)).toMatchObject({ hsnCode: "", gstRate: "" });
    expect(productSchema.safeParse({ ...product, hsnCode: "94a5" }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, gstRate: "15" }).success).toBe(false);
  });
});

describe("business details", () => {
  it("needs a real address and accepts an empty or valid GSTIN", () => {
    const address = "Unit 4, 12 Keji Road, Nanshan District, Shenzhen, China";
    expect(businessDetailsSchema.parse({ address, gstin: "" })).toEqual({ address, gstin: "" });
    expect(businessDetailsSchema.parse({ address, gstin: "27aapfu0939f1zv" }).gstin).toBe("27AAPFU0939F1ZV");
    expect(businessDetailsSchema.safeParse({ address: "Shenzhen", gstin: "" }).success).toBe(false);
    expect(businessDetailsSchema.safeParse({ address, gstin: "12345" }).success).toBe(false);
  });
});
