import "server-only";
import type { Session } from "@/lib/auth/session";
import { fromDoc, getDb, newId } from "@/lib/db/client";
import { AUDIT_ACTIONS, type AuditAction, type AuditEntry } from "@/lib/db/schema";

export type AuditInput = Omit<AuditEntry, "id" | "at" | "actorId" | "actorRole" | "actorName">;

/**
 * Record a sensitive action. Auditing must never block the action itself, so
 * a failure to write is logged loudly instead of thrown.
 */
export async function recordAudit(actor: Session, entry: AuditInput): Promise<void> {
  try {
    const db = await getDb();
    await db.auditLog.insertOne({
      _id: newId(),
      at: new Date(),
      actorId: actor.userId,
      actorRole: actor.role,
      actorName: actor.name,
      ...entry,
      reason: entry.reason?.trim() || null,
    });
  } catch (error: unknown) {
    console.error("Audit write failed", { action: entry.action, targetId: entry.targetId, error });
  }
}

export const AUDIT_PAGE_SIZE = 50;

export interface AuditQuery {
  readonly action?: string;
  readonly page: number;
}

export function parseAuditAction(value: string | undefined): AuditAction | undefined {
  return AUDIT_ACTIONS.find((a) => a === value);
}

export async function listAudit(query: AuditQuery): Promise<{ entries: AuditEntry[]; total: number }> {
  const db = await getDb();
  const action = parseAuditAction(query.action);
  const filter = action ? { action } : {};
  const [docs, total] = await Promise.all([
    db.auditLog.find(filter).sort({ at: -1 }).skip((query.page - 1) * AUDIT_PAGE_SIZE).limit(AUDIT_PAGE_SIZE).toArray(),
    db.auditLog.countDocuments(filter),
  ]);
  return { entries: docs.map((doc) => fromDoc<AuditEntry>(doc)), total };
}
