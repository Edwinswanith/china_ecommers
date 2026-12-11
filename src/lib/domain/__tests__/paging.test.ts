import { describe, expect, it } from "vitest";
import { pageWindow, PAGE_SIZE, parsePage } from "../paging";

describe("parsePage", () => {
  it.each([[undefined, 1], ["", 1], ["0", 1], ["-2", 1], ["abc", 1], ["2.5", 1], ["3", 3], ["999999", 1]])("%s → %s", (raw, expected) => {
    expect(parsePage(raw)).toBe(expected);
  });
});

describe("pageWindow", () => {
  it("uses 25 rows a page", () => {
    expect(PAGE_SIZE).toBe(25);
    expect(pageWindow(342, 1)).toMatchObject({ page: 1, pageCount: 14, skip: 0, from: 1, to: 25 });
  });

  it("ends the last page at the total", () => {
    expect(pageWindow(342, 14)).toMatchObject({ page: 14, skip: 325, from: 326, to: 342 });
  });

  it("clamps a page past the end to the last page", () => {
    expect(pageWindow(30, 9)).toMatchObject({ page: 2, from: 26, to: 30 });
  });

  it("handles an empty list", () => {
    expect(pageWindow(0, 3)).toMatchObject({ page: 1, pageCount: 1, skip: 0, from: 0, to: 0 });
  });
});
