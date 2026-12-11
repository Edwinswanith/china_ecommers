import { Download } from "lucide-react";

/** A plain link to a CSV route, so the browser handles the download. */
export function ExportLink({ href, label = "Download CSV" }: { readonly href: string; readonly label?: string }) {
  return (
    <a href={href} className="btn btn-ghost min-h-11 gap-1.5" download>
      <Download size={17} aria-hidden="true" /> {label}
    </a>
  );
}
