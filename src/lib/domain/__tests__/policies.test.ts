import { describe, expect, it } from "vitest";
import { DEMO_POLICY_FACTS_EXTRAS, getPolicy, POLICIES, type PolicyFacts } from "@/lib/config/policies";
import { DEMO_MONEY_SETTINGS } from "../store-settings";

const facts = (money: Partial<PolicyFacts["money"]> = {}): PolicyFacts => ({ money: { ...DEMO_MONEY_SETTINGS, ...money }, ...DEMO_POLICY_FACTS_EXTRAS });
const text = (slug: string, f: PolicyFacts): string => getPolicy(slug, f)!.body.map((s) => s.text).join(" ");

describe("policies", () => {
  it("writes every listed page, each marked as a draft", () => {
    for (const { slug } of POLICIES) expect(getPolicy(slug, facts())).toMatchObject({ slug, draft: true });
    expect(getPolicy("nope", facts())).toBeNull();
  });

  it("follows the delivery charge and free-delivery threshold in settings", () => {
    expect(text("shipping", facts())).toContain("₹99 per seller");
    expect(text("shipping", facts())).toContain("₹999 or more");
    const changed = text("shipping", facts({ shippingPerSellerMinor: 14_900, freeShippingThresholdMinor: null }));
    expect(changed).toContain("₹149 per seller");
    expect(changed).not.toContain("or more");
    expect(text("shipping", facts({ shippingPerSellerMinor: 0 }))).toContain("Delivery is free on every order.");
  });

  it("follows the duty rule", () => {
    expect(text("terms", facts())).toContain("already include customs duties");
    expect(text("terms", facts({ dutyMode: "estimated", dutyRateBps: 1_250 }))).toContain("estimate of 12.5%");
  });

  it("names the right seller for the seller-of-record setting", () => {
    expect(text("terms", facts())).toContain("sold to you by the independent vendor");
    expect(text("terms", facts({ sellerOfRecord: "marketplace" }))).toContain("Curio sells every product to you");
  });

  it("gives the grievance officer's contact details and the payment hold time", () => {
    expect(text("grievance", facts())).toContain(DEMO_POLICY_FACTS_EXTRAS.grievance.email);
    expect(text("terms", facts())).toContain(`${DEMO_POLICY_FACTS_EXTRAS.holdMinutes} minutes`);
  });
});
