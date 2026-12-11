import type { UserRole } from "@/lib/db/schema";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

interface Lifetime {
  /** Signed out after this long without a request. */
  readonly idleMs: number;
  /** Signed out after this long regardless of use. */
  readonly absoluteMs: number;
}

/**
 * Staff sessions are short because they can change other people's data;
 * shoppers stay signed in for longer so checkout stays easy.
 */
export const SESSION_POLICY: Readonly<Record<"customer" | "staff", Lifetime>> & { readonly touchEveryMs: number } = {
  customer: { idleMs: 7 * DAY, absoluteMs: 30 * DAY },
  staff: { idleMs: 12 * HOUR, absoluteMs: 7 * DAY },
  /** How often "last seen" is written, so a busy session isn't a database write per request. */
  touchEveryMs: 15 * MINUTE,
};

export type SessionStatus = "active" | "idle" | "expired";

export function lifetimeFor(role: UserRole): Lifetime {
  return role === "customer" ? SESSION_POLICY.customer : SESSION_POLICY.staff;
}

export function sessionStatus(role: UserRole, times: { readonly createdAt: Date; readonly lastSeenAt: Date }, now: Date): SessionStatus {
  const lifetime = lifetimeFor(role);
  if (now.getTime() - times.createdAt.getTime() > lifetime.absoluteMs) return "expired";
  if (now.getTime() - times.lastSeenAt.getTime() > lifetime.idleMs) return "idle";
  return "active";
}

export function shouldRefreshLastSeen(lastSeenAt: Date, now: Date): boolean {
  return now.getTime() - lastSeenAt.getTime() > SESSION_POLICY.touchEveryMs;
}
