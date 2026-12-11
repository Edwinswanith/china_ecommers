"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireVendor } from "@/lib/auth/guards";
import { recordAudit } from "@/lib/data/audit";
import { getDb, newId } from "@/lib/db/client";
import { normaliseBenefit, MAX_BENEFIT_LENGTH } from "@/lib/domain/upgrades";
import type { FormState } from "@/lib/form-state";

const proposeInput = z.object({ productId: z.uuid(), upgradeId: z.uuid(), benefit: z.string().max(200) });

/** A vendor suggests (or changes) the upgrade for one of its products. It waits for admin approval. */
export async function proposeUpgradeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { vendor } = await requireVendor();
  if (vendor.status !== "active") return { ok: false, message: "Your vendor account is suspended." };
  const parsed = proposeInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Choose the upgrade product." };
  const { productId, upgradeId } = parsed.data;
  const benefit = normaliseBenefit(parsed.data.benefit);
  if (!benefit) return { ok: false, message: `Describe the main benefit in up to ${MAX_BENEFIT_LENGTH} characters.`, fieldErrors: { benefit: `Up to ${MAX_BENEFIT_LENGTH} characters, e.g. “2× battery and remote”.` } };
  if (productId === upgradeId) return { ok: false, message: "Choose a different product as the upgrade." };

  const db = await getDb();
  const [base, upgrade] = await Promise.all([
    db.products.findOne({ _id: productId, vendorId: vendor.id, status: { $ne: "archived" } }),
    db.products.findOne({ _id: upgradeId, vendorId: vendor.id, status: { $ne: "archived" } }),
  ]);
  if (!base || !upgrade) return { ok: false, message: "Both products must be your own, current listings." };
  if (upgrade.currency !== base.currency || upgrade.priceMinor <= base.priceMinor) {
    return { ok: false, message: "An upgrade must cost more than this product." };
  }

  const now = new Date();
  await db.upgrades.updateOne(
    { productId },
    {
      $set: { upgradeId, vendorId: vendor.id, benefit, status: "pending", createdAt: now, decidedAt: null, decisionNote: null },
      $setOnInsert: { _id: newId() },
    },
    { upsert: true },
  );
  revalidatePath(`/vendor/products/${productId}`);
  revalidatePath("/admin/products");
  return { ok: true, message: "Sent for approval. It appears on your product page once the store team approves it." };
}

export async function removeUpgradeAction(formData: FormData): Promise<void> {
  const { vendor } = await requireVendor();
  const productId = z.uuid().safeParse(formData.get("productId"));
  if (!productId.success) return;
  const db = await getDb();
  const removed = await db.upgrades.findOneAndDelete({ productId: productId.data, vendorId: vendor.id });
  if (removed) {
    const product = await db.products.findOne({ _id: productId.data }, { projection: { slug: 1 } });
    if (product) revalidatePath(`/products/${product.slug}`);
  }
  revalidatePath(`/vendor/products/${productId.data}`);
  revalidatePath("/admin/products");
}

const decideInput = z.object({
  upgradeLinkId: z.uuid(),
  decision: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(200).optional().default(""),
});

export type DecideResult = { readonly ok: true } | { readonly ok: false; readonly message: string };

/** The store team approves or rejects a vendor's upgrade suggestion. */
export async function decideUpgradeAction(formData: FormData): Promise<DecideResult> {
  const admin = await requireAdmin();
  const parsed = decideInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "That request could not be read." };
  const { upgradeLinkId, decision, reason } = parsed.data;
  if (decision === "reject" && !reason) return { ok: false, message: "Choose a reason." };

  const db = await getDb();
  const status = decision === "approve" ? "approved" : "rejected";
  const link = await db.upgrades.findOneAndUpdate(
    { _id: upgradeLinkId, status: "pending" },
    { $set: { status, decidedAt: new Date(), decisionNote: reason || null } },
  );
  if (!link) return { ok: false, message: "This suggestion was already decided or changed." };
  const [base, upgrade] = await Promise.all([
    db.products.findOne({ _id: link.productId }, { projection: { name: 1, slug: 1 } }),
    db.products.findOne({ _id: link.upgradeId }, { projection: { name: 1 } }),
  ]);
  await recordAudit(admin, {
    action: decision === "approve" ? "upgrade.approved" : "upgrade.rejected",
    targetType: "upgrade",
    targetId: link._id,
    targetLabel: `${base?.name ?? "Product"} → ${upgrade?.name ?? "upgrade"}`,
    reason,
    before: { status: "pending" },
    after: { status, benefit: link.benefit },
  });
  if (base) revalidatePath(`/products/${base.slug}`);
  revalidatePath("/admin/products");
  return { ok: true };
}
