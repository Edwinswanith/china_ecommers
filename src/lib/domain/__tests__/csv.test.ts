import { describe, expect, it } from "vitest";
import { CSV_BOM, csvFilename, minorToDecimal, toCsv } from "../csv";

const body = (csv: string): string => csv.slice(CSV_BOM.length);

describe("toCsv", () => {
  it("writes a header row and CRLF line endings", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe(`${CSV_BOM}a,b\r\n1,x\r\n`);
  });

  it("quotes commas, quotes and new lines", () => {
    expect(body(toCsv(["v"], [['Shenzhen, "Bright" Works'], ["two\nlines"]]))).toBe('v\r\n"Shenzhen, ""Bright"" Works"\r\n"two\nlines"\r\n');
  });

  it("neutralises values a spreadsheet would run as formulas", () => {
    const out = body(toCsv(["v"], [["=HYPERLINK(\"x\")"], ["+1"], ["-2"], ["@SUM(A1)"]]));
    expect(out).toBe(`v\r\n"'=HYPERLINK(""x"")"\r\n'+1\r\n'-2\r\n'@SUM(A1)\r\n`);
  });

  it("leaves real numbers alone, even negative ones", () => {
    expect(body(toCsv(["n"], [[-5], [Number.NaN]]))).toBe("n\r\n-5\r\n\r\n");
  });

  it("writes empty cells for null and dates as ISO", () => {
    expect(body(toCsv(["a", "b"], [[null, new Date("2026-12-11T00:00:00Z")]]))).toBe("a,b\r\n,2026-12-11T00:00:00.000Z\r\n");
  });
});

describe("minorToDecimal", () => {
  it.each([[123456, "1234.56"], [5, "0.05"], [0, "0.00"], [-150, "-1.50"]])("%s → %s", (minor, expected) => {
    expect(minorToDecimal(minor)).toBe(expected);
  });
});

describe("csvFilename", () => {
  it("builds a safe name", () => {
    expect(csvFilename("Vendor orders", "2026-12-11")).toBe("curio-vendor-orders-2026-12-11.csv");
    expect(csvFilename("../../x", "2026-12-11")).toBe("curio-x-2026-12-11.csv");
  });
});
