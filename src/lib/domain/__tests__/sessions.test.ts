import { describe, expect, it } from "vitest";
import { SESSION_POLICY, sessionStatus, shouldRefreshLastSeen } from "../sessions";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const start = new Date("2026-01-01T00:00:00Z");
const at = (ms: number): Date => new Date(start.getTime() + ms);

describe("sessionStatus", () => {
  it("keeps a recently used customer session active", () => {
    expect(sessionStatus("customer", { createdAt: start, lastSeenAt: at(6 * DAY) }, at(10 * DAY))).toBe("active");
  });

  it("ends a customer session left idle too long", () => {
    expect(sessionStatus("customer", { createdAt: start, lastSeenAt: start }, at(SESSION_POLICY.customer.idleMs + 1))).toBe("idle");
  });

  it("ends any session past its absolute lifetime, even if in constant use", () => {
    const now = at(SESSION_POLICY.customer.absoluteMs + 1);
    expect(sessionStatus("customer", { createdAt: start, lastSeenAt: now }, now)).toBe("expired");
  });

  it("gives staff a much shorter idle window than customers", () => {
    const seen = { createdAt: start, lastSeenAt: start };
    const later = at(13 * HOUR);
    expect(sessionStatus("admin", seen, later)).toBe("idle");
    expect(sessionStatus("vendor", seen, later)).toBe("idle");
    expect(sessionStatus("customer", seen, later)).toBe("active");
  });
});

describe("shouldRefreshLastSeen", () => {
  it("writes at most once per interval, not on every request", () => {
    expect(shouldRefreshLastSeen(start, at(5 * 60 * 1000))).toBe(false);
    expect(shouldRefreshLastSeen(start, at(SESSION_POLICY.touchEveryMs + 1))).toBe(true);
  });
});
