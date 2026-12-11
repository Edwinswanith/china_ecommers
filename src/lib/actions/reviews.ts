"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/data/audit";
import { getReviewContext } from "@/lib/data/orders";
import { getDb, isDuplicateKeyError, newId, withTransaction } from "@/lib/db/client";
import { findReviewablePurchase, ratingTotalsAfterModeration, REVIEW_BLOCK_MESSAGES, REVIEW_REPORT_REASONS } from "@/lib/domain/reviews";
import { zodFormState, type FormState } from "@/lib/form-state";
import { clientAddress, isRateLimited } from "@/lib/rate-limit";
import { reviewSchema } from "@/lib/validation/schemas";

const REVIEWS_PER_HOUR = 10;
const HOUR_MS = 60 * 60 * 1000;

export async function submitReviewAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Sign in to write a review." };
  if (await isRateLimited(`review:user:${session.userId}`, REVIEWS_PER_HOUR, HOUR_MS)) {
    return { ok: false, message: "You have sent a lot of reviews in a short time. Please try again in an hour." };
  }

  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFormState(parsed.error);
  const { productId, rating, title, body } = parsed.data;

  // Eligibility is re-checked on the server: the form being visible proves nothing.
  const context = await getReviewContext(session.userId, productId);
  const eligibility = findReviewablePurchase(productId, context.purchases, context.alreadyReviewed);
  if (!eligibility.ok) return { ok: false, message: REVIEW_BLOCK_MESSAGES[eligibility.reason] };

  const db = await getDb();
  try {
    // The review and the product's rating totals are saved together or not at all.
    const slug = await withTransaction(db, async (tx) => {
      await db.reviews.insertOne(
        { _id: newId(), productId, userId: session.userId, orderItemId: eligibility.orderItemId, rating, title, body, createdAt: new Date() },
        { session: tx },
      );
      const updated = await db.products.findOneAndUpdate(
        { _id: productId },
        { $inc: { ratingSum: rating, ratingCount: 1 } },
        { session: tx, projection: { slug: 1 } },
      );
      if (!updated) throw new Error(`Reviewed product ${productId} no longer exists.`);
      return updated.slug;
    });
    revalidatePath(`/products/${slug}`);
    return { ok: true, message: "Thank you. Your verified review is now live." };
  } catch (error: unknown) {
    // The unique index (product, user) guards against a double submit.
    console.error("submitReviewAction failed", error);
    return { ok: false, message: "Your review could not be saved. You may have already reviewed this product." };
  }
}

const REPORTS_PER_HOUR = 10;

const reportInput = z.object({ reviewId: z.uuid(), reason: z.enum(REVIEW_REPORT_REASONS) });

export type ReportResult = { readonly ok: true } | { readonly ok: false; readonly message: string };

/** Anyone may flag a review; each person counts once per review. */
export async function reportReviewAction(rawReviewId: unknown, rawReason: unknown): Promise<ReportResult> {
  const parsed = reportInput.safeParse({ reviewId: rawReviewId, reason: rawReason });
  if (!parsed.success) return { ok: false, message: "Choose a reason." };
  const session = await getSession();
  const address = await clientAddress();
  if (await isRateLimited(`review-report:${session?.userId ?? address}`, REPORTS_PER_HOUR, HOUR_MS)) {
    return { ok: false, message: "You have reported a lot of reviews recently. Please try again later." };
  }
  const db = await getDb();
  const review = await db.reviews.findOne({ _id: parsed.data.reviewId }, { projection: { productId: 1 } });
  if (!review) return { ok: false, message: "That review no longer exists." };
  const reporterKey = session ? `user:${session.userId}` : `ip:${createHash("sha256").update(address).digest("hex").slice(0, 32)}`;
  try {
    await db.reviewReports.insertOne({
      _id: newId(),
      reviewId: parsed.data.reviewId,
      productId: review.productId,
      reporterKey,
      reason: parsed.data.reason,
      createdAt: new Date(),
      resolvedAt: null,
    });
  } catch (error: unknown) {
    // Already reported by this person: that's fine, say thanks either way.
    if (!isDuplicateKeyError(error)) throw error;
  }
  revalidatePath("/admin", "layout");
  return { ok: true };
}

const moderateInput = z.object({
  reviewId: z.uuid(),
  decision: z.enum(["hide", "restore", "keep"]),
  reason: z.string().trim().max(200).optional().default(""),
});

/**
 * Hide, restore or keep a review. Hiding or restoring changes the review and
 * the product's rating totals in one transaction, so count and average agree.
 */
export async function moderateReviewAction(formData: FormData): Promise<ReportResult> {
  const admin = await requireAdmin();
  const parsed = moderateInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "That request could not be read." };
  const { reviewId, decision, reason } = parsed.data;
  if (decision === "hide" && !reason) return { ok: false, message: "Choose a reason." };

  const db = await getDb();
  const review = await db.reviews.findOne({ _id: reviewId });
  if (!review) return { ok: false, message: "Review not found." };
  const now = new Date();

  if (decision === "keep") {
    await db.reviewReports.updateMany({ reviewId, resolvedAt: null }, { $set: { resolvedAt: now } });
    revalidatePath("/admin", "layout");
    return { ok: true };
  }

  const target = decision === "hide" ? "hidden" : "published";
  const current = review.status ?? "published";
  if (current === target) return { ok: true };

  const slug = await withTransaction(db, async (tx) => {
    // Matching on the current status makes a double click a no-op instead of a double adjustment.
    const changed = await db.reviews.updateOne({ _id: reviewId, status: current === "hidden" ? "hidden" : { $ne: "hidden" } }, { $set: { status: target } }, { session: tx });
    if (changed.modifiedCount === 0) return null;
    const product = await db.products.findOne({ _id: review.productId }, { session: tx, projection: { ratingSum: 1, ratingCount: 1, slug: 1 } });
    if (!product) return null;
    const totals = ratingTotalsAfterModeration(product, review.rating, decision);
    await db.products.updateOne({ _id: review.productId }, { $set: totals }, { session: tx });
    await db.reviewReports.updateMany({ reviewId, resolvedAt: null }, { $set: { resolvedAt: now } }, { session: tx });
    return product.slug;
  });
  if (slug === null) return { ok: true };

  await recordAudit(admin, {
    action: decision === "hide" ? "review.hidden" : "review.restored",
    targetType: "review",
    targetId: reviewId,
    targetLabel: `${review.rating}★ “${review.title.slice(0, 60)}”`,
    reason,
    before: { status: current },
    after: { status: target },
  });
  revalidatePath(`/products/${slug}`);
  revalidatePath("/admin", "layout");
  return { ok: true };
}
