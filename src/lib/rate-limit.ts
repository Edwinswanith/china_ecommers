import "server-only";
import { headers } from "next/headers";
import { getDb } from "@/lib/db/client";

/**
 * Fixed-window rate limiting. Counts live in MongoDB so every server
 * instance shares them (on Vercel each request may land on a different one).
 * If the database cannot be reached, a per-instance count in memory is used
 * instead, so a database hiccup never locks everyone out.
 */
interface Window {
  count: number;
  resetAt: number;
}

const memory = new Map<string, Window>();

function hitInMemory(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = memory.get(key);
  const next = !current || current.resetAt <= now ? { count: 1, resetAt: now + windowMs } : { ...current, count: current.count + 1 };
  memory.set(key, next);
  return next.count > limit;
}

/** Count one attempt against `key`; true once more than `limit` happen within `windowMs`. */
export async function isRateLimited(key: string, limit: number, windowMs: number): Promise<boolean> {
  try {
    const db = await getDb();
    const now = new Date();
    const live = { $gt: ["$expiresAt", now] };
    // One atomic upsert: continue the live window, or start a new one if it has expired.
    const window = await db.rateLimits.findOneAndUpdate(
      { _id: key },
      [
        {
          $set: {
            count: { $cond: [live, { $add: ["$count", 1] }, 1] },
            expiresAt: { $cond: [live, "$expiresAt", new Date(now.getTime() + windowMs)] },
          },
        },
      ],
      { upsert: true, returnDocument: "after" },
    );
    return (window?.count ?? 1) > limit;
  } catch (error: unknown) {
    console.error("Rate limit store unavailable; using this instance's memory", error);
    return hitInMemory(key, limit, windowMs);
  }
}

/** The caller's address, as reported by the hosting proxy. */
export async function clientAddress(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for") ?? "local";
  return forwarded.split(",")[0].trim() || "local";
}
