"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { revokeUserSessions } from "@/lib/auth/session";
import { VENDOR_COUNTRIES } from "@/lib/config/markets";
import { CUSTOMER_COUNTRY_COOKIE, VENDOR_COUNTRY_COOKIE } from "@/lib/data/admin-scope";
import { recordAudit } from "@/lib/data/audit";
import { getDb } from "@/lib/db/client";

const reasonField = z.string().trim().max(200).optional().default("");
const vendorStatusInput = z.object({ vendorId: z.uuid(), status: z.enum(["active", "suspended"]), reason: reasonField });
const productStatusInput = z.object({ productId: z.uuid(), status: z.enum(["active", "archived"]), reason: reasonField });

/** Suspensions and takedowns must say why; reversing one may leave it blank. */
const MISSING_REASON = "Choose a reason.";

export type AdminActionResult = { readonly ok: true } | { readonly ok: false; readonly message: string };

/** Suspending a vendor hides all their products and signs the owner out everywhere. */
export async function setVendorStatusAction(formData: FormData): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = vendorStatusInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "That request could not be read." };
  const { vendorId, status, reason } = parsed.data;
  if (status === "suspended" && !reason) return { ok: false, message: MISSING_REASON };

  const db = await getDb();
  const before = await db.vendors.findOneAndUpdate({ _id: vendorId }, { $set: { status } });
  if (!before) return { ok: false, message: "Vendor not found." };
  if (before.status !== status) {
    if (status === "suspended") await revokeUserSessions(before.ownerId);
    await recordAudit(admin, {
      action: status === "suspended" ? "vendor.suspended" : "vendor.reinstated",
      targetType: "vendor",
      targetId: vendorId,
      targetLabel: before.name,
      reason,
      before: { status: before.status },
      after: { status },
    });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Products go live without approval, so the admin's control is a takedown. */
export async function setProductStatusAction(formData: FormData): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const parsed = productStatusInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "That request could not be read." };
  const { productId, status, reason } = parsed.data;
  if (status === "archived" && !reason) return { ok: false, message: MISSING_REASON };

  const db = await getDb();
  const before = await db.products.findOneAndUpdate(
    { _id: productId },
    { $set: { status, archivedBy: status === "archived" ? "admin" : null, updatedAt: new Date() } },
  );
  if (!before) return { ok: false, message: "Product not found." };
  if (before.status !== status) {
    await recordAudit(admin, {
      action: status === "archived" ? "product.taken_down" : "product.restored",
      targetType: "product",
      targetId: productId,
      targetLabel: before.name,
      reason,
      before: { status: before.status },
      after: { status },
    });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

const COUNTRY_FILTER_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;
const countryCode = z.union([z.literal(""), z.enum(Object.keys(VENDOR_COUNTRIES) as [string, ...string[]])]);
const countryFilterInput = z.object({ vendorCountry: countryCode, customerCountry: countryCode });

/** Remember which countries the admin wants to see. An empty value means all countries. */
export async function setCountryFilterAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = countryFilterInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const store = await cookies();
  const choices = [
    [VENDOR_COUNTRY_COOKIE, parsed.data.vendorCountry],
    [CUSTOMER_COUNTRY_COOKIE, parsed.data.customerCountry],
  ] as const;
  for (const [name, value] of choices) {
    if (value === "") store.delete({ name, path: "/admin" });
    else store.set(name, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin", maxAge: COUNTRY_FILTER_MAX_AGE_SECONDS });
  }
}
