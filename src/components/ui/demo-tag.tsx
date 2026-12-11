import { FlaskConical } from "lucide-react";

interface DemoTagProps {
  /** Defaults to "Demo value". */
  readonly label?: string;
  readonly title?: string;
  readonly className?: string;
}

/**
 * Marks anything that is a placeholder in the demo build: a figure that isn't
 * confirmed yet, a simulated payment, a specimen document. Uses text plus an
 * icon, never colour alone.
 */
export function DemoTag({ label = "Demo value", title = "A placeholder for the demo. The real figure is set before launch.", className = "" }: DemoTagProps) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 align-middle text-[11.5px] font-semibold text-amber-900 ${className}`}>
      <FlaskConical size={12} aria-hidden="true" />
      {label}
    </span>
  );
}
