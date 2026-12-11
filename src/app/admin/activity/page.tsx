import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/shell";
import { requireAdmin } from "@/lib/auth/guards";
import { AUDIT_PAGE_SIZE, listAudit, parseAuditAction } from "@/lib/data/audit";
import { AUDIT_ACTIONS, type AuditAction, type AuditEntry } from "@/lib/db/schema";

export const metadata: Metadata = { title: "Activity" };

const ACTION_LABELS: Readonly<Record<AuditAction, string>> = {
  "vendor.suspended": "Vendor suspended",
  "vendor.reinstated": "Vendor reinstated",
  "product.taken_down": "Product taken down",
  "product.restored": "Product restored",
  "shipment.status_changed": "Shipment status changed",
  "review.hidden": "Review hidden",
  "review.restored": "Review restored",
  "sessions.revoked": "Sessions revoked",
  "upgrade.approved": "Upgrade approved",
  "upgrade.rejected": "Upgrade rejected",
  "settings.changed": "Settings changed",
};

const ROLE_LABELS: Readonly<Record<AuditEntry["actorRole"], string>> = { admin: "Admin", vendor: "Vendor", customer: "Customer", system: "System" };

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function describeChange(entry: AuditEntry): string {
  if (!entry.before && !entry.after) return "";
  const keys = [...new Set([...Object.keys(entry.before ?? {}), ...Object.keys(entry.after ?? {})])];
  return keys
    .map((key) => {
      const from = entry.before?.[key];
      const to = entry.after?.[key];
      return from === undefined ? `${key}: ${String(to)}` : `${key}: ${String(from)} → ${String(to)}`;
    })
    .join(" · ");
}

interface PageProps {
  searchParams: Promise<{ action?: string; page?: string }>;
}

export default async function AdminActivityPage({ searchParams }: PageProps) {
  await requireAdmin();
  const params = await searchParams;
  const action = parseAuditAction(params.action);
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1));
  const { entries, total } = await listAudit({ action, page });
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const pageHref = (target: number): string => `/admin/activity?${new URLSearchParams({ ...(action ? { action } : {}), page: String(target) })}`;

  return (
    <>
      <PageHeader eyebrow={`${total} ${total === 1 ? "entry" : "entries"} · newest first`} title="Activity" />

      <nav aria-label="Filter by action" className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        <Link href="/admin/activity" className={`chip shrink-0 ${action ? "" : "chip-active"}`} aria-current={action ? undefined : "page"}>All</Link>
        {AUDIT_ACTIONS.map((a) => (
          <Link key={a} href={`/admin/activity?action=${a}`} className={`chip shrink-0 whitespace-nowrap ${action === a ? "chip-active" : ""}`} aria-current={action === a ? "page" : undefined}>
            {ACTION_LABELS[a]}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
        <div className="panel px-6 py-14 text-center">
          <p className="text-lg font-semibold tracking-tight">Nothing recorded yet</p>
          <p className="mt-1 text-subtle">Suspensions, takedowns, shipment updates and review moderation will appear here.</p>
        </div>
      ) : (
        <ol className="panel divide-y divide-line">
          {entries.map((entry) => (
            <li key={entry.id} className="grid gap-1 p-4 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <time dateTime={entry.at.toISOString()} className="num text-[13px] text-subtle">{dateTime.format(entry.at)}</time>
              <div className="min-w-0">
                <p className="text-[14.5px]">
                  <span className="font-semibold">{ACTION_LABELS[entry.action]}</span>
                  <span className="text-subtle"> · </span>
                  <span>{entry.targetLabel}</span>
                </p>
                <p className="mt-0.5 text-[13px] text-subtle">
                  By {entry.actorName} ({ROLE_LABELS[entry.actorRole]})
                  {entry.reason ? <> · Reason: <span className="text-fg">{entry.reason}</span></> : null}
                </p>
                {describeChange(entry) ? <p className="num mt-0.5 break-words text-[12.5px] text-subtle">{describeChange(entry)}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-5 flex items-center justify-between gap-3 text-[14px]">
          {page > 1 ? <Link href={pageHref(page - 1)} className="btn btn-ghost btn-sm">Previous</Link> : <span />}
          <span className="num text-subtle">Page {page} of {pages}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className="btn btn-ghost btn-sm">Next</Link> : <span />}
        </nav>
      ) : null}
    </>
  );
}
