import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/shell";
import { Stars } from "@/components/rating";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { moderateReviewAction } from "@/lib/actions/reviews";
import { requireAdmin } from "@/lib/auth/guards";
import { listModeration } from "@/lib/data/moderation";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Reviews" };

const HIDE_REASONS = ["Spam or advertising", "Offensive or abusive", "Not about this product", "Shares personal information", "Fake or incentivised", "Other"] as const;

interface PageProps {
  searchParams: Promise<{ view?: string }>;
}

export default async function AdminReviewsPage({ searchParams }: PageProps) {
  await requireAdmin();
  const view = (await searchParams).view === "hidden" ? "hidden" : "reported";
  const items = await listModeration(view);
  return (
    <>
      <PageHeader eyebrow={view === "reported" ? "Flagged by shoppers · newest first" : "Removed from product pages and ratings"} title="Reviews" />
      <nav aria-label="Review lists" className="mb-5 flex gap-2">
        <Link href="/admin/reviews" className={`chip ${view === "reported" ? "chip-active" : ""}`} aria-current={view === "reported" ? "page" : undefined}>Reported</Link>
        <Link href="/admin/reviews?view=hidden" className={`chip ${view === "hidden" ? "chip-active" : ""}`} aria-current={view === "hidden" ? "page" : undefined}>Hidden</Link>
      </nav>

      {items.length === 0 ? (
        <div className="panel px-6 py-14 text-center">
          <p className="text-lg font-semibold tracking-tight">{view === "reported" ? "No reported reviews" : "No hidden reviews"}</p>
          <p className="mt-1 text-subtle">{view === "reported" ? "When shoppers flag a review, it appears here for you to decide." : "Reviews you hide are listed here so you can restore them."}</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.reviewId} className="panel p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${item.product.slug}#reviews`} className="text-[13px] font-medium text-brand hover:underline">{item.product.name}</Link>
                  <div className="mt-1.5"><Stars value={item.rating} /></div>
                  <p className="mt-1 text-[15.5px] font-semibold">{item.title}</p>
                  <p className="mt-1 whitespace-pre-line break-words text-[14.5px] text-subtle">{item.body}</p>
                  <p className="mt-2 text-[12.5px] text-subtle">By {item.authorName} · {formatDate(item.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {view === "reported" ? (
                    <>
                      <ConfirmAction
                        action={moderateReviewAction}
                        fields={{ reviewId: item.reviewId, decision: "hide" }}
                        label="Hide review"
                        confirm={{ question: "Hide from the product page?", yes: "Yes, hide", reasons: HIDE_REASONS }}
                        doneMessage="Review hidden. The product rating has been updated."
                        undo={{ action: moderateReviewAction, fields: { reviewId: item.reviewId, decision: "restore" } }}
                      />
                      <ConfirmAction action={moderateReviewAction} fields={{ reviewId: item.reviewId, decision: "keep" }} label="Keep" ariaLabel="Keep this review and close its reports" doneMessage="Reports closed. The review stays up." />
                    </>
                  ) : (
                    <ConfirmAction action={moderateReviewAction} fields={{ reviewId: item.reviewId, decision: "restore" }} label="Restore" doneMessage="Review restored. The product rating has been updated." />
                  )}
                </div>
              </div>
              {item.reportCount > 0 ? (
                <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-[13px]">
                  <span className="font-semibold">{item.reportCount} {item.reportCount === 1 ? "report" : "reports"}:</span>{" "}
                  {item.reasons.map((r) => `${r.reason}${r.count > 1 ? ` (${r.count})` : ""}`).join(", ")}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
