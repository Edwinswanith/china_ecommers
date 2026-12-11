"use server";

import { revalidatePath } from "next/cache";
import { requireVendor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { zodFormState, type FormState } from "@/lib/form-state";
import { businessDetailsSchema } from "@/lib/validation/schemas";

/** Save the signed-in vendor's business address and GSTIN, shown on product pages and invoices. */
export async function saveBusinessDetailsAction(formData: FormData): Promise<FormState> {
  const { vendor } = await requireVendor();
  if (vendor.status !== "active") return { ok: false, message: "Your vendor account is suspended. Contact the store admin." };
  const parsed = businessDetailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFormState(parsed.error);

  const db = await getDb();
  await db.vendors.updateOne({ _id: vendor.id }, { $set: { address: parsed.data.address, gstin: parsed.data.gstin || null } });
  // Product pages show the seller's address.
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved. New invoices and your product pages use these details." };
}
