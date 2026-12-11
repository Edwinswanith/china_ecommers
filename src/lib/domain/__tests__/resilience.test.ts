import { describe, expect, it, vi } from "vitest";
import { settleWithin } from "../../resilience";

describe("settleWithin", () => {
  it("returns the value when it arrives in time", async () => {
    await expect(settleWithin(Promise.resolve([1, 2]), 100, [], "test")).resolves.toEqual([1, 2]);
  });

  it("returns the fallback when the work fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(settleWithin(Promise.reject(new Error("db down")), 100, [], "test")).resolves.toEqual([]);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("returns the fallback when the work is too slow", async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const slow = new Promise<number[]>((resolve) => setTimeout(() => resolve([9]), 5000));
    const result = settleWithin(slow, 800, [], "test");
    await vi.advanceTimersByTimeAsync(800);
    await expect(result).resolves.toEqual([]);
    vi.useRealTimers();
    log.mockRestore();
  });
});
