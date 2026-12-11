import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import type { UserRole } from "@/lib/db/schema";
import { lifetimeFor, sessionStatus, shouldRefreshLastSeen } from "@/lib/domain/sessions";

/**
 * Server-side sessions. The cookie carries only a random token; the database
 * holds its hash with the user, role and expiry. Deleting the record signs
 * that browser out on its next request, so sessions can be revoked.
 */
const COOKIE_NAME = "curio_sid";
/** The old signed-token cookie, cleared on sight so it never lingers. */
const LEGACY_COOKIE = "curio_session";
const ROLES: readonly string[] = ["customer", "vendor", "admin"];

export interface Session {
  readonly userId: string;
  readonly role: UserRole;
  readonly name: string;
  readonly email: string;
}

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** A coarse browser label for "your devices" lists. Never the full user agent. */
function describeDevice(userAgent: string): string {
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Chrome\//.test(userAgent) ? "Chrome" : /Firefox\//.test(userAgent) ? "Firefox" : /Safari\//.test(userAgent) ? "Safari" : "Browser";
  const os = /Android/.test(userAgent) ? "Android" : /iPhone|iPad/.test(userAgent) ? "iOS" : /Mac OS X/.test(userAgent) ? "macOS" : /Windows/.test(userAgent) ? "Windows" : /Linux/.test(userAgent) ? "Linux" : "unknown system";
  return `${browser} on ${os}`;
}

async function setCookie(token: string, maxAgeSeconds: number): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
  store.delete(LEGACY_COOKIE);
}

/** Start a new session. Any session this browser already had is ended first, so the identifier always changes at sign-in. */
export async function createSession(session: Session): Promise<void> {
  const store = await cookies();
  const db = await getDb();
  const previous = store.get(COOKIE_NAME)?.value;
  if (previous) await db.sessions.deleteOne({ _id: hashToken(previous) });

  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const lifetime = lifetimeFor(session.role);
  await db.sessions.insertOne({
    _id: hashToken(token),
    userId: session.userId,
    role: session.role,
    name: session.name,
    email: session.email,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + lifetime.absoluteMs),
    device: describeDevice((await headers()).get("user-agent") ?? ""),
  });
  await setCookie(token, Math.floor(lifetime.absoluteMs / 1000));
}

/** Sign this browser out. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) await (await getDb()).sessions.deleteOne({ _id: hashToken(token) });
  store.delete(COOKIE_NAME);
  store.delete(LEGACY_COOKIE);
}

/** Sign a user out everywhere, e.g. after suspension, a role change or "sign out of all devices". */
export async function revokeUserSessions(userId: string, options: { keepCurrent?: boolean } = {}): Promise<number> {
  const db = await getDb();
  const current = options.keepCurrent ? (await cookies()).get(COOKIE_NAME)?.value : undefined;
  const result = await db.sessions.deleteMany({ userId, ...(current ? { _id: { $ne: hashToken(current) } } : {}) });
  return result.deletedCount;
}

/** Read and check this browser's session. Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const db = await getDb();
  const id = hashToken(token);
  const stored = await db.sessions.findOne({ _id: id });
  if (!stored || !ROLES.includes(stored.role)) return null;

  const now = new Date();
  if (sessionStatus(stored.role, stored, now) !== "active") {
    await db.sessions.deleteOne({ _id: id });
    return null;
  }
  if (shouldRefreshLastSeen(stored.lastSeenAt, now)) {
    await db.sessions.updateOne({ _id: id }, { $set: { lastSeenAt: now } });
  }
  return { userId: stored.userId, role: stored.role, name: stored.name, email: stored.email };
});
