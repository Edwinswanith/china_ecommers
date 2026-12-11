import type { Binary } from "mongodb";
import type { EventName } from "@/lib/domain/events";
import type { InvoiceLine, Party } from "@/lib/domain/invoices";
import type { MoneySettings, SellerOfRecord, SettingGroup } from "@/lib/domain/store-settings";

/**
 * The shape of every record in the store. Each interface is one MongoDB
 * collection. Records link to each other by id, and ids are UUID strings
 * (stored as `_id` in MongoDB, exposed as `id` to the rest of the app).
 */

export const USER_ROLES = ["customer", "vendor", "admin"] as const;
export const VENDOR_STATUSES = ["active", "suspended"] as const;
export const PRODUCT_STATUSES = ["active", "draft", "archived"] as const;
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded", "expired"] as const;
export const FULFILLMENT_STATUSES = ["new", "accepted", "packed", "shipped", "delivered", "cancelled"] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type VendorStatus = (typeof VENDOR_STATUSES)[number];
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

export interface ProductSpec {
  label: string;
  value: string;
}
export interface ProductFaq {
  q: string;
  a: string;
}
export interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface User {
  id: string;
  /** Unique. */
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  createdAt: Date;
}

export interface Vendor {
  id: string;
  /** Unique: one vendor profile per user. */
  ownerId: string;
  name: string;
  /** Unique. */
  slug: string;
  countryCode: string;
  city: string;
  about: string;
  contactEmail: string;
  contactPhone: string;
  /** Business address printed on invoices. Absent on vendors created before invoices. */
  address?: string | null;
  /** Indian GST registration, if the vendor has one. */
  gstin?: string | null;
  status: VendorStatus;
  createdAt: Date;
}

export interface Category {
  id: string;
  /** Unique. */
  slug: string;
  name: string;
  blurb: string;
  sort: number;
}

export interface Product {
  id: string;
  vendorId: string;
  categoryId: string;
  /** Unique. */
  slug: string;
  name: string;
  tagline: string;
  description: string;
  highlights: string[];
  specs: ProductSpec[];
  faqs: ProductFaq[];
  images: string[];
  sku: string;
  /** Price in minor units (paise for INR). Never store money as floats. */
  priceMinor: number;
  compareAtMinor: number | null;
  currency: string;
  stock: number;
  weightGrams: number;
  originCountry: string;
  /** HSN code for invoices. When absent, a demo code for the product's collection is used. */
  hsnCode?: string | null;
  /** GST rate in basis points (1800 = 18%). When absent, the collection's demo rate is used. */
  gstRateBps?: number | null;
  status: ProductStatus;
  /** Who removed an archived product. A vendor can only undo their own removal, never an admin takedown. */
  archivedBy?: "vendor" | "admin" | null;
  /** What the product was before it was archived, so an undo can put it back. */
  statusBeforeArchive?: ProductStatus | null;
  ratingSum: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  id: string;
  /** Unique, customer-facing, e.g. CS-7K2M9QXA. */
  number: string;
  /** Null for a guest order until the shopper signs in on the device that placed it. */
  customerId: string | null;
  /** Contact email for a guest order. Absent on orders placed from an account. */
  guestEmail?: string | null;
  marketCountry: string;
  currency: string;
  subtotalMinor: number;
  shippingMinor: number;
  dutiesMinor: number;
  totalMinor: number;
  /** The money-settings version that priced this order. Absent on orders placed before settings existed. */
  settingsVersionId?: string | null;
  paymentStatus: PaymentStatus;
  /** While payment is pending, the stock is held until this time. Null once paid or released. */
  holdExpiresAt?: Date | null;
  paidAt?: Date | null;
  /** The anonymous analytics session that placed the order (only with consent), so the purchase is credited when paid. */
  analyticsSessionId?: string | null;
  paymentProvider: string;
  paymentRef: string | null;
  shippingAddress: ShippingAddress;
  createdAt: Date;
}

/** One per vendor per order: the unit a vendor fulfils and ships. */
export interface VendorOrder {
  id: string;
  orderId: string;
  vendorId: string;
  status: FulfillmentStatus;
  subtotalMinor: number;
  /** This seller's delivery charge. Absent on orders placed before delivery was charged. */
  shippingMinor?: number;
  /** True until the shopper pays. Vendors never see a shipment that is still awaiting payment. */
  awaitingPayment?: boolean;
  packageCount: number | null;
  weightGrams: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  carrier: string | null;
  trackingNumber: string | null;
  vendorNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

export interface OrderItem {
  id: string;
  orderId: string;
  vendorOrderId: string;
  productId: string;
  name: string;
  image: string | null;
  unitPriceMinor: number;
  quantity: number;
  /** Commission rate in basis points when the order was placed. Absent on orders from before commission. */
  commissionBps?: number;
  /** Commission on this line, in minor units. */
  commissionMinor?: number;
  /** Which rule set the rate: the vendor's own, the collection's, or the default. */
  commissionSource?: "vendor" | "category" | "default";
}

export interface FulfillmentEvent {
  id: string;
  vendorOrderId: string;
  status: FulfillmentStatus;
  note: string | null;
  createdAt: Date;
}

/**
 * One shopping event, recorded only with analytics consent (purchases are
 * recorded from the confirmed order). Never holds personal details.
 */
export interface StoredEvent {
  /** Generated in the browser, so a resent batch is stored once. */
  id: string;
  name: EventName;
  at: Date;
  /** Random per browser tab session; not linked to an account. */
  sessionId: string;
  productId: string | null;
  sellerId: string | null;
  placement: string | null;
  quantity: number | null;
  /** Search text, trimmed. */
  query: string | null;
  resultCount: number | null;
  orderId: string | null;
  items: ReadonlyArray<{ productId: string; sellerId: string; quantity: number; unitPriceMinor: number }> | null;
  currency: string | null;
  device: "mobile" | "desktop";
}

export const AUDIT_ACTIONS = [
  "vendor.suspended",
  "vendor.reinstated",
  "product.taken_down",
  "product.restored",
  "shipment.status_changed",
  "review.hidden",
  "review.restored",
  "sessions.revoked",
  "upgrade.approved",
  "upgrade.rejected",
  "settings.changed",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/**
 * One sensitive action: who did what, to what, when and why. Never holds
 * passwords, tokens or full addresses.
 */
export interface AuditEntry {
  id: string;
  at: Date;
  actorId: string;
  actorRole: UserRole | "system";
  actorName: string;
  action: AuditAction;
  targetType: "vendor" | "product" | "shipment" | "review" | "user" | "upgrade" | "settings";
  targetId: string;
  /** A human label for the target at the time, e.g. the product name. */
  targetLabel: string;
  reason: string | null;
  /** The fields that changed, before and after. */
  before: Readonly<Record<string, string | number | boolean | null>> | null;
  after: Readonly<Record<string, string | number | boolean | null>> | null;
}

/** A signed-in browser. The cookie holds a random token; only its hash is stored here. */
export interface StoredSession {
  /** SHA-256 of the cookie token. */
  id: string;
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  createdAt: Date;
  lastSeenAt: Date;
  /** Absolute end of the session; MongoDB deletes the record after it. */
  expiresAt: Date;
  /** A short, non-identifying description of the browser, e.g. "Chrome on Android". */
  device: string;
}

/** One rate-limit window. MongoDB deletes it once `expiresAt` has passed. */
export interface RateLimitWindow {
  /** The thing being limited, e.g. "login:ip:203.0.113.7". */
  id: string;
  count: number;
  expiresAt: Date;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  /** The delivered purchase that proves this reviewer bought the product. */
  orderItemId: string;
  rating: number;
  title: string;
  body: string;
  createdAt: Date;
  /** Absent on older reviews, which count as published. Hidden reviews are left out of the page and the rating. */
  status?: "published" | "hidden";
}

/** A vendor's suggestion that one of its products is an upgrade of another. Shown only once an admin approves it. */
export interface ProductUpgrade {
  id: string;
  /** The product the suggestion appears on. One suggestion per product. */
  productId: string;
  upgradeId: string;
  vendorId: string;
  /** One concrete reason to pay more, e.g. "2× battery and remote". */
  benefit: string;
  status: "pending" | "approved" | "rejected";
  createdAt: Date;
  decidedAt: Date | null;
  decisionNote: string | null;
}

/** A shopper flagging a review for the admin to look at. */
export interface ReviewReport {
  id: string;
  reviewId: string;
  productId: string;
  /** The signed-in user, or a hash of the visitor's address, so one person counts once per review. */
  reporterKey: string;
  reason: string;
  createdAt: Date;
  /** Set when an admin hides or keeps the review. */
  resolvedAt: Date | null;
}

/** An uploaded product photo, stored in the database so it survives on serverless hosting. */
export interface MediaFile {
  /** The file name, e.g. 3f2a….webp. */
  id: string;
  contentType: string;
  data: Binary;
  createdAt: Date;
}

/**
 * One saved version of a group of store settings. Saving never edits a
 * version: it adds a new one, so past orders can always be explained by the
 * version in force when they were placed.
 */
export interface SettingsVersion {
  id: string;
  key: "money";
  values: MoneySettings;
  /** Groups the business has confirmed; the rest show as demo values. */
  confirmed: SettingGroup[];
  effectiveFrom: Date;
  createdAt: Date;
  createdById: string;
  createdByName: string;
}

/**
 * One payment event from the provider (simulated in the demo, Razorpay later).
 * The provider's payment id is unique, so a repeated event is stored once and
 * acted on once.
 */
export interface PaymentAttempt {
  id: string;
  orderId: string;
  provider: string;
  providerPaymentId: string;
  outcome: "succeeded" | "failed";
  /** What the event did: "confirmed", "failure-recorded", or why it was refused. */
  result: "confirmed" | "failure-recorded" | "already-paid" | "expired" | "amount-mismatch" | "not-payable";
  method: "upi" | "card" | "netbanking";
  amountMinor: number;
  failureReason: string | null;
  createdAt: Date;
}

/** The business named on an invoice, copied when it is issued. */
export type InvoiceParty = Party;

/**
 * One seller's invoice for their part of a paid order. A snapshot: it keeps
 * the names, addresses, codes and rates it was issued with, whatever changes later.
 */
export interface Invoice {
  id: string;
  /** Unique: one invoice per seller per order. */
  vendorOrderId: string;
  orderId: string;
  vendorId: string;
  /** e.g. "SB3F/2026-27/00042". Unique. */
  number: string;
  /** Whose numbering series this came from: the vendor's id, or "marketplace". */
  series: string;
  financialYear: string;
  sequence: number;
  sellerOfRecord: SellerOfRecord;
  /** Who sold the goods on paper. */
  seller: InvoiceParty;
  /** The vendor who supplied the goods, shown when Curio is the seller. */
  supplier: InvoiceParty | null;
  billTo: ShippingAddress;
  /** The shopper's state: decides whether a real invoice would split GST into CGST+SGST or charge IGST. */
  placeOfSupply: string;
  lines: InvoiceLine[];
  taxableMinor: number;
  gstMinor: number;
  totalMinor: number;
  byRate: { gstRateBps: number; taxableMinor: number; gstMinor: number }[];
  /** True while invoices are specimens; always shown with the specimen mark. */
  specimen: boolean;
  issuedAt: Date;
}

/** The last number used in one seller's series for one financial year. Id is "<series>:<year>". */
export interface InvoiceCounter {
  id: string;
  sequence: number;
}
