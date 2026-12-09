import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import type { OrderViewer } from "@/lib/data/orders";
import { getDb } from "@/lib/db/client";
import { getSession, type Session } from "./session";

/**
 * Orders placed without an account are remembered in a signed cookie on the
 * device that placed them. Only that device can open them, and they move into
 * the shopper's account when they sign in or register there.
 */
const COOKIE_NAME = "curio_guest_orders";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 90;
const MAX_REMEMBERED = 20;
const UUID = /^[0-9a-f-]{36}$/i;

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  return new TextEncoder().encode(secret);
}

/** Order ids this device placed as a guest. Cached per request. */
export const getGuestOrderIds = cache(async (): Promise<readonly string[]> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return [];
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const orders = payload.orders;
    return Array.isArray(orders) ? orders.filter((id): id is string => typeof id === "string" && UUID.test(id)) : [];
  } catch {
    // Expired or tampered: the device simply no longer remembers its guest orders.
    return [];
  }
});

async function writeGuestOrderIds(ids: readonly string[]): Promise<void> {
  const store = await cookies();
  if (ids.length === 0) {
    store.delete(COOKIE_NAME);
    return;
  }
  const token = await new SignJWT({ orders: [...ids] })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function rememberGuestOrder(orderId: string): Promise<void> {
  const current = await getGuestOrderIds();
  await writeGuestOrderIds([orderId, ...current.filter((id) => id !== orderId)].slice(0, MAX_REMEMBERED));
}

/** Move this device's guest orders into the account that just signed in. */
export async function claimGuestOrders(userId: string): Promise<void> {
  const ids = await getGuestOrderIds();
  if (ids.length === 0) return;
  const db = await getDb();
  await db.orders.updateMany({ _id: { $in: [...ids] }, customerId: null }, { $set: { customerId: userId } });
  await writeGuestOrderIds([]);
}

/** The signed-in customer (if any) plus the guest orders this device placed. */
export async function getOrderViewer(): Promise<{ session: Session | null; viewer: OrderViewer }> {
  const [session, guestOrderIds] = await Promise.all([getSession(), getGuestOrderIds()]);
  return { session, viewer: { customerId: session?.role === "customer" ? session.userId : null, guestOrderIds } };
}
