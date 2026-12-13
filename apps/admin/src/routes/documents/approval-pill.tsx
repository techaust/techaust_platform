// An approval's pill (M4.3; docs/06 §5.5: icon, text and colour, never colour alone). Its own module (admin-10 b4, NFR-3), so the invoice screens show it
// without loading the proposal screens' code; routes/documents/parts.tsx re-exports it.
import { StatusPill } from "../../components/display.tsx";
import { APPROVAL_LABELS, APPROVAL_PILLS } from "../../lib/doc-shared.ts";
import type { ApprovalState } from "../../lib/documents-api.ts";

export function ApprovalPill({ state }: { state: Exclude<ApprovalState, "none"> }) {
  const p = APPROVAL_PILLS[state];
  return (
    <StatusPill tone={p.tone} icon={p.icon}>
      {APPROVAL_LABELS[state]}
    </StatusPill>
  );
}
