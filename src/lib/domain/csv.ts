/**
 * CSV for spreadsheet downloads. Follows RFC 4180 quoting and neutralises
 * values a spreadsheet would run as a formula (CSV injection), because vendor
 * names, product names and addresses are typed by users.
 */

export type CsvValue = string | number | boolean | Date | null | undefined;

const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;
/** Lets Excel detect UTF-8, so ₹ and non-Latin names display correctly. */
export const CSV_BOM = "﻿";

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  // A leading apostrophe makes the spreadsheet treat the value as text.
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly CsvValue[])[]): string {
  const lines = [headers, ...rows].map((row) => row.map(cell).join(","));
  return `${CSV_BOM}${lines.join("\r\n")}\r\n`;
}

/** Minor units to a plain decimal string for spreadsheets, e.g. 123456 → "1234.56". */
export function minorToDecimal(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(Math.round(minor));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** A safe download name like "curio-orders-2026-12-11.csv". */
export function csvFilename(kind: string, dayKey: string): string {
  const slug = kind.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "export";
  return `curio-${slug}-${dayKey}.csv`;
}
