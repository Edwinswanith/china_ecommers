import { eventBatchSchema, recordEvents } from "@/lib/data/events";
import { clientAddress, isRateLimited } from "@/lib/rate-limit";

const BATCHES_PER_MINUTE = 60;
const MINUTE_MS = 60 * 1000;
const MAX_BODY_BYTES = 32 * 1024;

/**
 * Receives batches of shopping events from browsers that gave analytics
 * consent. Always answers quickly; analytics must never slow the store down.
 */
export async function POST(request: Request): Promise<Response> {
  if (await isRateLimited(`events:${await clientAddress()}`, BATCHES_PER_MINUTE, MINUTE_MS)) {
    return new Response(null, { status: 429 });
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = eventBatchSchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });
  try {
    await recordEvents(parsed.data);
  } catch (error: unknown) {
    console.error("Event batch failed", error);
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
