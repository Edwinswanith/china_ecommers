"use client";

import { Flag } from "lucide-react";
import { useState, useTransition } from "react";
import { reportReviewAction } from "@/lib/actions/reviews";
import { REVIEW_REPORT_REASONS } from "@/lib/domain/reviews";

type State = "idle" | "choosing" | "sent";

/** A quiet "Report" link under a review that opens a short list of reasons. */
export function ReportReview({ reviewId }: { reviewId: string }) {
  const [state, setState] = useState<State>("idle");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const send = (reason: string): void => {
    setProblem(null);
    startTransition(async () => {
      const result = await reportReviewAction(reviewId, reason);
      if (result.ok) setState("sent");
      else setProblem(result.message);
    });
  };

  if (state === "sent") {
    return <p role="status" className="mt-3 text-[13px] font-medium text-subtle">Thanks. We will take a look at this review.</p>;
  }
  if (state === "idle") {
    return (
      <button type="button" onClick={() => setState("choosing")} className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-[13px] font-medium text-subtle transition-colors hover:text-fg sm:min-h-0">
        <Flag size={13} aria-hidden="true" /> Report
      </button>
    );
  }
  return (
    <fieldset className="animate-fade mt-3 rounded-xl border border-line p-3" disabled={pending}>
      <legend className="px-1 text-[13px] font-semibold">What is wrong with this review?</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {REVIEW_REPORT_REASONS.map((reason) => (
          <button key={reason} type="button" onClick={() => send(reason)} className="chip min-h-11 text-[13px] sm:min-h-0">{reason}</button>
        ))}
        <button type="button" onClick={() => setState("idle")} className="min-h-11 px-2 text-[13px] font-medium text-subtle hover:text-fg sm:min-h-0">Cancel</button>
      </div>
      {problem ? <p role="alert" className="mt-2 text-[13px] font-medium text-danger">{problem}</p> : null}
    </fieldset>
  );
}
