"use client";

import { Printer } from "lucide-react";

/** Opens the browser's print dialog, where the invoice can also be saved as a PDF. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primary">
      <Printer size={16} aria-hidden="true" /> Print or save as PDF
    </button>
  );
}
