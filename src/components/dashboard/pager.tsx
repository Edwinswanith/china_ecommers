import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { PageWindow } from "@/lib/domain/paging";

interface PagerProps {
  readonly window: PageWindow;
  /** Builds the link for a page number. */
  readonly hrefFor: (page: number) => string;
  /** e.g. "orders" */
  readonly noun: string;
}

/** "Showing 26–50 of 342 orders" with previous and next links. Hidden when everything fits on one page. */
export function Pager({ window, hrefFor, noun }: PagerProps) {
  if (window.pageCount <= 1) return null;
  const linkClass = "btn btn-ghost min-h-11 gap-1 px-3";
  const disabledClass = `${linkClass} pointer-events-none opacity-40`;
  return (
    <nav aria-label={`${noun} pages`} className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="num text-[14px] text-subtle" aria-live="polite">
        Showing {window.from}–{window.to} of {window.total} {noun}
      </p>
      <div className="flex items-center gap-2">
        {window.page > 1 ? (
          <Link href={hrefFor(window.page - 1)} className={linkClass} rel="prev"><ChevronLeft size={17} aria-hidden="true" /> Previous</Link>
        ) : (
          <span className={disabledClass} aria-disabled="true"><ChevronLeft size={17} aria-hidden="true" /> Previous</span>
        )}
        <span className="num px-1 text-[14px] text-subtle">Page {window.page} of {window.pageCount}</span>
        {window.page < window.pageCount ? (
          <Link href={hrefFor(window.page + 1)} className={linkClass} rel="next">Next <ChevronRight size={17} aria-hidden="true" /></Link>
        ) : (
          <span className={disabledClass} aria-disabled="true">Next <ChevronRight size={17} aria-hidden="true" /></span>
        )}
      </div>
    </nav>
  );
}
