"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/track";

/** Records a search and how many results it found, so searches with no results can be spotted. Renders nothing. */
export function TrackSearch({ query, resultCount }: { query: string; resultCount: number }) {
  useEffect(() => {
    track("search", { query: query.slice(0, 80), resultCount });
  }, [query, resultCount]);
  return null;
}
