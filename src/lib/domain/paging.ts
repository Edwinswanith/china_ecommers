/** Page numbers for long lists. Pure: no database access. */

export const PAGE_SIZE = 25;
/** Refuse absurd page numbers from the URL rather than asking the database to skip millions. */
const MAX_PAGE = 10_000;

/** A 1-based page number from a URL value. Anything invalid means page 1. */
export function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d{1,5}$/.test(raw)) return 1;
  const page = Number(raw);
  return page >= 1 && page <= MAX_PAGE ? page : 1;
}

export interface PageWindow {
  /** The page actually shown: past the end means the last page. */
  readonly page: number;
  readonly pageCount: number;
  readonly skip: number;
  readonly limit: number;
  /** 1-based position of the first and last row shown, or 0 when there are none. */
  readonly from: number;
  readonly to: number;
  readonly total: number;
}

export function pageWindow(total: number, requestedPage: number, size: number = PAGE_SIZE): PageWindow {
  const safeTotal = Math.max(0, Math.floor(total));
  const pageCount = Math.max(1, Math.ceil(safeTotal / size));
  const page = Math.min(Math.max(1, Math.floor(requestedPage)), pageCount);
  const skip = (page - 1) * size;
  return {
    page,
    pageCount,
    skip,
    limit: size,
    from: safeTotal === 0 ? 0 : skip + 1,
    to: Math.min(skip + size, safeTotal),
    total: safeTotal,
  };
}
