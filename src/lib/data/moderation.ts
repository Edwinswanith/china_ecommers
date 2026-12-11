import "server-only";
import { byId, getDb } from "@/lib/db/client";

export interface ModerationItem {
  readonly reviewId: string;
  readonly rating: number;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly status: "published" | "hidden";
  readonly authorName: string;
  readonly product: { readonly name: string; readonly slug: string };
  /** Open reports, grouped by reason, most common first. */
  readonly reasons: ReadonlyArray<{ readonly reason: string; readonly count: number }>;
  readonly reportCount: number;
  readonly lastReportedAt: Date | null;
}

/** Number of reviews with at least one open report, for the admin nav badge. */
export async function countReportedReviews(): Promise<number> {
  const db = await getDb();
  return (await db.reviewReports.distinct("reviewId", { resolvedAt: null })).length;
}

/** Reported reviews awaiting a decision, or reviews already hidden. */
export async function listModeration(view: "reported" | "hidden"): Promise<ModerationItem[]> {
  const db = await getDb();
  const openReports = await db.reviewReports.find({ resolvedAt: null }).sort({ createdAt: -1 }).toArray();
  const reviewIds = view === "reported"
    ? [...new Set(openReports.map((r) => r.reviewId))]
    : (await db.reviews.find({ status: "hidden" }, { projection: { _id: 1 } }).sort({ createdAt: -1 }).limit(200).toArray()).map((r) => r._id);
  if (reviewIds.length === 0) return [];

  const reviews = await byId(db.reviews, reviewIds);
  const [products, authors] = await Promise.all([
    byId(db.products, [...reviews.values()].map((r) => r.productId)),
    byId(db.users, [...reviews.values()].map((r) => r.userId)),
  ]);
  return reviewIds.flatMap((id): ModerationItem[] => {
    const review = reviews.get(id);
    if (!review) return [];
    const reports = openReports.filter((r) => r.reviewId === id);
    const byReason = new Map<string, number>();
    for (const report of reports) byReason.set(report.reason, (byReason.get(report.reason) ?? 0) + 1);
    const product = products.get(review.productId);
    return [{
      reviewId: id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      createdAt: review.createdAt,
      status: review.status ?? "published",
      authorName: authors.get(review.userId)?.name ?? "Deleted account",
      product: { name: product?.name ?? "Removed product", slug: product?.slug ?? "" },
      reasons: [...byReason].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
      reportCount: reports.length,
      lastReportedAt: reports[0]?.createdAt ?? null,
    }];
  });
}
