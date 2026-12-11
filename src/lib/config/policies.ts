/**
 * DRAFT policy copy, written from the store's current money settings so a
 * changed figure in admin settings changes the matching sentence here. Every
 * page is labelled "Draft" until the reviewed legal text replaces it.
 */
import { formatMoney } from "@/lib/domain/money";
import { HOLD_MINUTES } from "@/lib/domain/payments";
import { formatRate, type MoneySettings } from "@/lib/domain/store-settings";

export interface PolicySection {
  readonly heading: string;
  readonly text: string;
}

export interface PolicySummary {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
}

export interface Policy extends PolicySummary {
  /** True until the reviewed text is published. Shown as a "Draft" label. */
  readonly draft: boolean;
  readonly body: readonly PolicySection[];
}

/** The figures and contacts the policy text is written from. */
export interface PolicyFacts {
  readonly money: Pick<MoneySettings, "shippingPerSellerMinor" | "freeShippingThresholdMinor" | "dutyMode" | "dutyRateBps" | "sellerOfRecord">;
  readonly holdMinutes: number;
  readonly returnWindowDays: number;
  readonly grievance: GrievanceOfficer;
}

export interface GrievanceOfficer {
  readonly name: string;
  readonly designation: string;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
}

/** DEMO: placeholder contact until a grievance officer is appointed. */
export const DEMO_GRIEVANCE_OFFICER: GrievanceOfficer = {
  name: "To be appointed (demo placeholder)",
  designation: "Grievance Officer",
  email: "grievance@curio.example",
  phone: "+91 00000 00000 (demo)",
  address: "Demo address: registered office to be confirmed, India",
};

/** DEMO: return window until the returns policy is agreed. */
export const DEMO_RETURN_WINDOW_DAYS = 7;

export const POLICIES: readonly PolicySummary[] = [
  { slug: "shipping", title: "Shipping & delivery", summary: "How orders travel from the vendor to your door in India, and what delivery costs." },
  { slug: "returns", title: "Returns & refunds", summary: "What to do if something arrives damaged, wrong or not as described." },
  { slug: "terms", title: "Terms & conditions", summary: "The terms that apply when you buy on Curio." },
  { slug: "privacy", title: "Privacy", summary: "What we collect, why, and who sees it." },
  { slug: "grievance", title: "Grievance officer", summary: "Who to contact if a complaint is not resolved." },
];

const inr = (minor: number): string => formatMoney(minor, "INR");

function deliveryCharges(money: PolicyFacts["money"]): string {
  if (money.shippingPerSellerMinor === 0) return "Delivery is free on every order.";
  const free = money.freeShippingThresholdMinor === null ? "" : ` Delivery is free on any order whose items come to ${inr(money.freeShippingThresholdMinor)} or more.`;
  return `Each seller in your order ships a separate parcel, and delivery costs ${inr(money.shippingPerSellerMinor)} per seller.${free} The checkout shows the delivery charge for each seller before you pay.`;
}

function duties(money: PolicyFacts["money"]): string {
  return money.dutyMode === "included"
    ? "Prices on Curio already include customs duties and import taxes. You will not be asked to pay anything more on delivery."
    : `Customs duties are not included in the price. The checkout adds an estimate of ${formatRate(money.dutyRateBps)} of the item total as a separate line, so you see it before you pay.`;
}

function whoSells(money: PolicyFacts["money"]): string {
  return money.sellerOfRecord === "marketplace"
    ? "Curio sells every product to you. The vendor named on each product page supplies and ships it, and Curio issues your invoice."
    : "Each product is sold to you by the independent vendor named on its product page. Curio runs the marketplace and takes payment on the vendor's behalf. Each vendor issues its own invoice for its part of your order.";
}

type PolicyWriter = (facts: PolicyFacts) => readonly PolicySection[];

const WRITERS: Readonly<Record<string, PolicyWriter>> = {
  shipping: ({ money }) => [
    { heading: "Where orders ship from", text: "Every product is shipped by its vendor, directly from their own country. The product page always shows the city and country an item ships from, and its country of origin." },
    { heading: "Delivery charges", text: deliveryCharges(money) },
    { heading: "Orders from several sellers", text: "If your order has products from more than one seller, each seller ships their part separately. Your order page shows one delivery per seller, each with its own status and tracking." },
    { heading: "Customs and import duties", text: duties(money) },
    { heading: "Delivery times and tracking", text: "Your order page shows each delivery's status as the seller reports it: accepted, packed, shipped and delivered, with the carrier and tracking number once it ships." },
  ],
  returns: ({ returnWindowDays }) => [
    { heading: "Damaged, wrong or not as described", text: `If an item arrives damaged, is not what you ordered, or is not as described, tell us within ${returnWindowDays} days of delivery. Include your order number and photographs.` },
    { heading: "What happens next", text: "We agree a fix with the seller: a replacement, or a refund to your original payment method. You will not be asked to pay to return an item that arrived damaged or wrong." },
    { heading: "Change of mind", text: "Because every item ships from abroad, change-of-mind returns are not offered at present. This may change when the returns process is finalised." },
    { heading: "Refund timing", text: "Refunds go back to the original payment method. Banks usually show them within 5 to 7 working days of the refund being issued." },
  ],
  terms: ({ money, holdMinutes }) => [
    { heading: "Who you are buying from", text: whoSells(money) },
    { heading: "Prices", text: `Prices are in Indian rupees and include GST. ${duties(money)}` },
    { heading: "When your order is placed", text: `When you continue to payment, the items are held for you for ${holdMinutes} minutes. Your order is placed once payment is confirmed. If payment is not completed in time, the hold ends and the items go back on sale.` },
    { heading: "Delivery", text: deliveryCharges(money) },
    { heading: "Reviews", text: "Only customers whose order for a product has been delivered can review it, and each customer can review a product once. Reviews that break the rules can be reported and removed." },
    { heading: "Complaints", text: "If something goes wrong, contact support first. If it is not resolved, you can write to our grievance officer, whose details are on the grievance officer page." },
  ],
  privacy: () => [
    { heading: "What we collect", text: "To deliver an order we need your name, phone number, email address and delivery address. If you create an account we also keep your password, stored only as a secure hash." },
    { heading: "What sellers see", text: "The seller fulfilling your order receives your name, phone number and delivery address so they can ship it. They do not receive your email address or your payment details." },
    { heading: "Payments", text: "Card, UPI and bank details are handled by our payment provider. Curio never sees or stores them." },
    { heading: "Analytics", text: "We record anonymous shopping events, such as which products are viewed, only if you allow analytics. They are not linked to your name or account, and are deleted after about 13 months. You can change your choice at any time from Privacy choices in the footer." },
    { heading: "Your rights", text: "You can ask to see, correct or delete your personal data by contacting the grievance officer." },
  ],
  grievance: ({ grievance }) => [
    { heading: "Grievance officer", text: `${grievance.name}, ${grievance.designation}.` },
    { heading: "How to reach them", text: `Email ${grievance.email} or call ${grievance.phone}. Postal address: ${grievance.address}.` },
    { heading: "What to include", text: "Your order number, what went wrong, and what you have already tried. Photographs help for damaged or wrong items." },
    { heading: "Response times", text: "We acknowledge every complaint within 48 hours and aim to resolve it within one month of receiving it." },
  ],
};

/** A policy page, written from the given facts. Null for an unknown slug. */
export function getPolicy(slug: string, facts: PolicyFacts): Policy | null {
  const summary = POLICIES.find((p) => p.slug === slug);
  const write = WRITERS[slug];
  if (!summary || !write) return null;
  return { ...summary, draft: true, body: write(facts) };
}

export const DEMO_POLICY_FACTS_EXTRAS = {
  holdMinutes: HOLD_MINUTES,
  returnWindowDays: DEMO_RETURN_WINDOW_DAYS,
  grievance: DEMO_GRIEVANCE_OFFICER,
} as const;
