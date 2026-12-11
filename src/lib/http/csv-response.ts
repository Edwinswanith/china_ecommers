import "server-only";
import { dayKeyOf } from "@/lib/domain/analytics";
import { csvFilename } from "@/lib/domain/csv";

/** A CSV download that is never cached, since it holds private business data. */
export function csvResponse(kind: string, body: string, headers: Readonly<Record<string, string>> = {}): Response {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${csvFilename(kind, dayKeyOf(new Date()))}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}
