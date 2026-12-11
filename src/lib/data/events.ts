import "server-only";
import { z } from "zod";
import { getDb, isDuplicateKeyError } from "@/lib/db/client";
import type { StoredEvent } from "@/lib/db/schema";
import { addDays, startOfDay } from "@/lib/domain/analytics";
import type { DaySpan } from "@/lib/domain/date-range";
import { EVENT_NAMES, summarizePlacements, type PlacementSummary } from "@/lib/domain/events";

const id = z.string().regex(/^[0-9a-f-]{36}$/i);
const MAX_SKEW_MS = 24 * 60 * 60 * 1000;

/** What a browser may send. Purchases are never accepted from the browser. */
const browserEvent = z.object({
  id,
  name: z.enum(EVENT_NAMES).exclude(["purchase"]),
  at: z.number().int(),
  sessionId: id,
  productId: id.optional(),
  placement: z.string().max(40).optional(),
  quantity: z.number().int().min(1).max(99).optional(),
  query: z.string().trim().max(80).optional(),
  resultCount: z.number().int().min(0).max(10_000).optional(),
});

export const eventBatchSchema = z.object({
  events: z.array(browserEvent).min(1).max(50),
  device: z.enum(["mobile", "desktop"]),
});

export type EventBatch = z.infer<typeof eventBatchSchema>;

/** Store a batch from the browser. Resent events (same id) are stored once. */
export async function recordEvents(batch: EventBatch): Promise<number> {
  const now = Date.now();
  const docs = batch.events.map((event) => ({
    _id: event.id,
    name: event.name,
    // The browser's clock is trusted only within a day of the server's.
    at: new Date(Math.abs(event.at - now) <= MAX_SKEW_MS ? event.at : now),
    sessionId: event.sessionId,
    productId: event.productId ?? null,
    sellerId: null,
    placement: event.placement ?? null,
    quantity: event.quantity ?? null,
    query: event.query || null,
    resultCount: event.resultCount ?? null,
    orderId: null,
    items: null,
    currency: null,
    device: batch.device,
  }));
  try {
    const result = await (await getDb()).events.insertMany(docs, { ordered: false });
    return result.insertedCount;
  } catch (error: unknown) {
    // Some ids already existed (a resent batch); the rest were stored.
    if (isDuplicateKeyError(error)) return docs.length;
    throw error;
  }
}

/** The purchase event, written on the server from the confirmed order. */
export async function recordPurchaseEvent(input: {
  readonly sessionId: string;
  readonly orderId: string;
  readonly currency: string;
  readonly items: StoredEvent["items"];
}): Promise<void> {
  try {
    await (await getDb()).events.insertOne({
      _id: `purchase-${input.orderId}`,
      name: "purchase",
      at: new Date(),
      sessionId: input.sessionId,
      productId: null,
      sellerId: null,
      placement: null,
      quantity: null,
      query: null,
      resultCount: null,
      orderId: input.orderId,
      items: input.items,
      currency: input.currency,
      device: "desktop",
    });
  } catch (error: unknown) {
    // One purchase event per order, whatever retries happen.
    if (!isDuplicateKeyError(error)) console.error("recordPurchaseEvent failed", { orderId: input.orderId, error });
  }
}

/** How each placement performed over a period. */
export async function getPlacementSummary(period: DaySpan): Promise<{ rows: PlacementSummary[]; eventCount: number; lastEventAt: Date | null }> {
  const db = await getDb();
  const since = startOfDay(period.startDay);
  const before = startOfDay(addDays(period.endDay, 1));
  const docs = await db.events
    .find(
      { at: { $gte: since, $lt: before }, name: { $in: ["rec_impression", "rec_click", "add_to_cart", "purchase"] } },
      { projection: { name: 1, at: 1, sessionId: 1, productId: 1, placement: 1, quantity: 1, items: 1 } },
    )
    .limit(200_000)
    .toArray();
  const rows = summarizePlacements(
    docs.map((d) => ({
      name: d.name,
      at: d.at,
      sessionId: d.sessionId,
      productId: d.productId ?? undefined,
      placement: d.placement ?? undefined,
      quantity: d.quantity ?? undefined,
      items: d.items ?? undefined,
    })),
  );
  const last = await db.events.find({}, { projection: { at: 1 } }).sort({ at: -1 }).limit(1).next();
  return { rows, eventCount: docs.length, lastEventAt: last?.at ?? null };
}
