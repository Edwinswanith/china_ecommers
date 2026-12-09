import { describe, expect, it } from "vitest";
import { chooseTrendingWindow, discountPercent, mergeRecommendations, rankCoPurchases, socialProofLine } from "../recommendations";

describe("rankCoPurchases", () => {
  const baskets = [
    ["lamp", "cable", "stand"],
    ["lamp", "cable"],
    ["lamp", "speaker"],
    ["radio", "speaker"],
    ["cable"],
  ];

  it("ranks products by how many orders bought them with the seed", () => {
    expect(rankCoPurchases(baskets, ["lamp"])).toEqual([
      { productId: "cable", orders: 2 },
      { productId: "speaker", orders: 1 },
      { productId: "stand", orders: 1 },
    ]);
  });

  it("counts an order once even when it holds several seeds, and never returns a seed", () => {
    expect(rankCoPurchases(baskets, ["lamp", "cable"])).toEqual([
      { productId: "speaker", orders: 1 },
      { productId: "stand", orders: 1 },
    ]);
  });

  it("ignores orders without a seed and repeated lines within one order", () => {
    expect(rankCoPurchases([["radio", "speaker"], ["lamp", "stand", "stand"]], ["lamp"])).toEqual([{ productId: "stand", orders: 1 }]);
  });

  it("returns nothing for no seeds", () => {
    expect(rankCoPurchases(baskets, [])).toEqual([]);
  });
});

describe("mergeRecommendations", () => {
  it("keeps the order of the sources, drops repeats and excluded items, and stops at the limit", () => {
    const result = mergeRecommendations(
      [
        { reason: "bought-together", ids: ["a", "b"] },
        { reason: "similar", ids: ["b", "c", "x"] },
        { reason: "popular", ids: ["d", "e"] },
      ],
      new Set(["x"]),
      4,
    );
    expect(result).toEqual([
      { productId: "a", reason: "bought-together" },
      { productId: "b", reason: "bought-together" },
      { productId: "c", reason: "similar" },
      { productId: "d", reason: "popular" },
    ]);
  });
});

describe("discountPercent", () => {
  it("rounds the saving against the earlier price", () => {
    expect(discountPercent(6999, 7999)).toBe(13);
    expect(discountPercent(2999, 3499)).toBe(14);
  });

  it("is zero when there is no real reduction", () => {
    expect(discountPercent(1000, null)).toBe(0);
    expect(discountPercent(1000, 1000)).toBe(0);
    expect(discountPercent(1000, 900)).toBe(0);
  });
});

describe("chooseTrendingWindow", () => {
  it("uses the shortest window that has enough selling products", () => {
    expect(chooseTrendingWindow([{ days: 14, sellingProducts: 1 }, { days: 30, sellingProducts: 4 }, { days: 90, sellingProducts: 9 }], 3)).toBe(30);
  });

  it("falls back to the longest window when none has enough", () => {
    expect(chooseTrendingWindow([{ days: 14, sellingProducts: 0 }, { days: 90, sellingProducts: 2 }], 3)).toBe(90);
  });
});

describe("socialProofLine", () => {
  it("shows a real count only once it is worth saying", () => {
    expect(socialProofLine(12, 30)).toBe("12 bought in the last 30 days");
    expect(socialProofLine(1, 30)).toBeNull();
    expect(socialProofLine(0, 30)).toBeNull();
  });
});
