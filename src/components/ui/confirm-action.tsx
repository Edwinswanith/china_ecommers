"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { showToast } from "./toast";

/** An action may report a problem instead of throwing, e.g. a missing reason. */
type ActionResult = void | { readonly ok: true } | { readonly ok: false; readonly message: string };
type ServerAction = (formData: FormData) => Promise<ActionResult>;
type Fields = Readonly<Record<string, string>>;

interface ConfirmActionProps {
  readonly action: ServerAction;
  readonly fields: Fields;
  readonly label: string;
  readonly ariaLabel?: string;
  /** Ask before running. Leave out for actions that are safe to run straight away. */
  readonly confirm?: {
    readonly question: string;
    readonly yes: string;
    /** Require a reason, picked from these. It is sent as the "reason" field and kept in the audit log. */
    readonly reasons?: readonly string[];
  };
  /** Shown as a toast once the action has finished. */
  readonly doneMessage: string;
  /** Adds an "Undo" button to the toast that runs this action. */
  readonly undo?: { readonly action: ServerAction; readonly fields: Fields };
}

const CONFIRM_TIMEOUT_MS = 7000;
/** Longer when a reason has to be chosen. */
const CONFIRM_WITH_REASON_TIMEOUT_MS = 20000;
const UNDO_REASON = "Undone straight after";
const FLASH_MS = 2800;

function toFormData(fields: Fields): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return formData;
}

/**
 * A table-row action button with an optional "are you sure?" step, a busy
 * state on its row, and a confirmation toast that can offer Undo.
 */
export function ConfirmAction({ action, fields, label, ariaLabel, confirm, doneMessage, undo }: ConfirmActionProps) {
  const wrapper = useRef<HTMLSpanElement>(null);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const needsReason = Boolean(confirm?.reasons?.length);

  // Dim the whole row while the change is being saved.
  useEffect(() => {
    const row = wrapper.current?.closest("tr");
    row?.classList.toggle("row-busy", pending);
    return () => row?.classList.remove("row-busy");
  }, [pending]);

  // An unanswered question quietly goes away.
  useEffect(() => {
    if (!asking) return;
    const timer = window.setTimeout(() => setAsking(false), needsReason ? CONFIRM_WITH_REASON_TIMEOUT_MS : CONFIRM_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [asking, needsReason]);

  const flashRow = (): void => {
    const row = wrapper.current?.closest("tr");
    if (!row) return;
    row.classList.add("row-flash");
    window.setTimeout(() => row.classList.remove("row-flash"), FLASH_MS);
  };

  const run = (): void => {
    if (needsReason && !reason) {
      setProblem("Choose a reason first.");
      return;
    }
    setAsking(false);
    setProblem(null);
    startTransition(async () => {
      const result = await action(toFormData(needsReason ? { ...fields, reason } : fields));
      setReason("");
      if (result && !result.ok) {
        setProblem(result.message);
        return;
      }
      flashRow();
      showToast({
        message: doneMessage,
        undo: undo ? async () => { await undo.action(toFormData({ ...undo.fields, reason: UNDO_REASON })); } : undefined,
      });
    });
  };

  return (
    <span ref={wrapper} className="inline-flex items-center justify-end gap-2">
      {asking && confirm ? (
        <span className="animate-fade inline-flex items-center gap-2" role="group" aria-label={confirm.question} onKeyDown={(event) => { if (event.key === "Escape") setAsking(false); }}>
          <span className="whitespace-nowrap text-[13px] font-semibold">{confirm.question}</span>
          {needsReason ? (
            <select
              autoFocus
              aria-label="Reason"
              className="input h-8 w-auto py-0 text-[13px]"
              value={reason}
              onChange={(event) => { setReason(event.target.value); setProblem(null); }}
            >
              <option value="" disabled>Reason…</option>
              {confirm.reasons?.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          ) : null}
          <button type="button" autoFocus={!needsReason} className="btn btn-sm bg-danger text-white hover:bg-[#a82222]" onClick={run}>{confirm.yes}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsking(false)}>Cancel</button>
        </span>
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" aria-label={ariaLabel} disabled={pending} onClick={() => (confirm ? setAsking(true) : run())}>
          {pending ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : null}
          {label}
        </button>
      )}
      {problem ? <span role="alert" className="text-[12.5px] font-medium text-danger">{problem}</span> : null}
    </span>
  );
}
