// One data export for the data-subject tools (admin-10 D18; M3.3 ADM-CLI-05 for a contact, M7.4 for a lead): the 07-J explainer, a fresh authenticator code
// (unless a step-up is still open), then the summary and every part of its manifest, page by page (≤ 50 rows each, one audit row per call), assembled into
// one JSON file in the browser and downloaded. Progress is shown and announced; Cancel stops before the next call and downloads nothing. A run starts once
// (admin-10 D6): busy before the first request, a second press ignored. The contact's and the lead's dialogs were near-copies; each now gives only what
// differs (its title, explainer, requests, part names and file).
import { useEffect, useId, useRef, useState } from "react";
import { errorText, stepUpActive } from "../api.ts";
import { sentence } from "../lib/format.ts";
import { clickDownload } from "../lib/reports-api.ts";
import { CODE_MISSING, isWrongCode, withCode } from "../lib/step-up.ts";
import { Modal } from "./dialog.tsx";
import { VerifyNote } from "./form.tsx";
import { Download } from "./icons.tsx";
import { CodeField, LiveRegion, Notice, useFieldError } from "./ui.tsx";

/** One page of one part, as the export routes answer. */
export type ExportRunnerPage = { items: Record<string, unknown>[]; next: string | null };

export type ExportRunnerProps<P extends string, S extends { manifest: readonly P[] }> = {
  open: boolean;
  title: string;
  explainer: string;
  /** The owner-approved check line shown in both data tools (`DATA_TOOLS_VERIFY`). */
  verify: string;
  /** The summary (it carries the manifest); asked for under the code. */
  summary: () => Promise<S>;
  part: (part: P, after: string | undefined) => Promise<ExportRunnerPage>;
  partLabel: (part: P) => string;
  /** The lead's export counts its summary as part 1 of the progress; the contact's counts the manifest only. */
  summaryIsPart: boolean;
  /** The file: its JSON body and its name, from the summary, the parts and the moment it was made. */
  file: (
    summary: S,
    parts: Partial<Record<P, Record<string, unknown>[]>>,
    now: number,
  ) => { body: unknown; name: string };
  onClose: () => void;
};

type ExportState =
  | { step: "ready" }
  // admin-10 D6: the summary (and its step-up) is being asked for: busy, and a second press starts nothing
  | { step: "starting" }
  | { step: "running"; part: string; index: number; total: number; rows: number }
  | { step: "done"; url: string; name: string; rows: number }
  | { step: "cancelled" }
  | { step: "failed"; error: string };

export function ExportRunner<P extends string, S extends { manifest: readonly P[] }>(
  props: ExportRunnerProps<P, S>,
) {
  const id = useId();
  const [state, setState] = useState<ExportState>({ step: "ready" });
  const [code, setCode] = useState("");
  const [codeError, setCodeError, codeErrorKey] = useFieldError();
  const cancelled = useRef(false);
  const needsCode = !stepUpActive();
  const running = state.step === "running" || state.step === "starting";
  // admin-10 D6: one run at a time, held before the first await (a double click, or a press while the code is checked, used to start two runs)
  const inRun = useRef(false);
  // A finished file's address is released when the dialog closes or a new export starts.
  const url = state.step === "done" ? state.url : null;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function run() {
    // the code is asked for only where its field shows (the first try); a retry after a failure or a cancel goes with the open step-up or the code typed
    if (needsCode && state.step === "ready" && code.length !== 6) {
      setCodeError(CODE_MISSING);
      document.getElementById(`${id}-code`)?.focus();
      return;
    }
    if (inRun.current) return;
    inRun.current = true;
    setCodeError(null);
    cancelled.current = false;
    setState({ step: "starting" });
    try {
      const summary = await withCode<S>(needsCode ? code : undefined, props.summary);
      const first = props.summaryIsPart ? 2 : 1;
      const total = summary.manifest.length + first - 1;
      const parts: Partial<Record<P, Record<string, unknown>[]>> = {};
      let rows = 1;
      for (const [i, part] of summary.manifest.entries()) {
        let after: string | undefined;
        const items: Record<string, unknown>[] = [];
        do {
          if (cancelled.current) {
            setState({ step: "cancelled" });
            return;
          }
          setState({ step: "running", part: props.partLabel(part), index: i + first, total, rows });
          const page = await props.part(part, after);
          items.push(...page.items);
          rows += page.items.length;
          after = page.next ?? undefined;
        } while (after);
        parts[part] = items;
      }
      const now = Date.now();
      const made = props.file(summary, parts, now);
      const blobUrl = URL.createObjectURL(
        new Blob([JSON.stringify(made.body, null, 2)], { type: "application/json" }),
      );
      setState({ step: "done", url: blobUrl, name: made.name, rows });
      clickDownload(blobUrl, made.name);
    } catch (e) {
      if (isWrongCode(e)) {
        setCode("");
        setCodeError(e.message);
        setState({ step: "ready" });
        document.getElementById(`${id}-code`)?.focus();
      } else setState({ step: "failed", error: errorText(e) });
    } finally {
      inRun.current = false;
    }
  }

  return (
    <Modal
      open={props.open}
      title={props.title}
      onClose={() => {
        if (running) cancelled.current = true;
        props.onClose();
      }}
      busy={running}
    >
      <div className="dialog__body data-tool">
        <p>{props.explainer}</p>
        <VerifyNote>{props.verify}</VerifyNote>
        {state.step === "ready" && needsCode && (
          <CodeField
            id={`${id}-code`}
            label="Authenticator code"
            hint="A fresh code from your authenticator app confirms it's you."
            value={code}
            onChange={setCode}
            error={codeError}
            errorKey={codeErrorKey}
          />
        )}
        <LiveRegion>
          {state.step === "running" && (
            <div className="export-progress">
              <progress
                className="export-progress__bar"
                max={state.total}
                value={state.index - 1}
                aria-labelledby={`${id}-progress`}
              />
              <p className="export-progress__text" id={`${id}-progress`}>
                {`Part ${state.index} of ${state.total}: ${state.part}. ${state.rows === 1 ? "1 record" : `${state.rows} records`} so far.`}
              </p>
            </div>
          )}
        </LiveRegion>
        {state.step === "cancelled" && <Notice tone="info">Export cancelled. Nothing was downloaded.</Notice>}
        {state.step === "failed" && (
          <Notice tone="error">{`The export stopped. ${sentence(state.error)}`}</Notice>
        )}
        {state.step === "done" && (
          <Notice tone="success">
            <p>{`Downloaded ${state.name}, with ${state.rows === 1 ? "1 record" : `${state.rows} records`}.`}</p>
            <a className="btn btn--text" href={state.url} download={state.name}>
              <Download size={16} />
              Download again
            </a>
          </Notice>
        )}
      </div>
      <div className="dialog__actions">
        {running ? (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              cancelled.current = true;
            }}
          >
            Cancel export
          </button>
        ) : (
          <>
            <button type="button" className="btn btn--secondary" onClick={props.onClose}>
              {state.step === "done" ? "Close" : "Cancel"}
            </button>
            {state.step !== "done" && (
              <button type="button" className="btn btn--primary" onClick={() => void run()}>
                <Download />
                {state.step === "ready" ? "Export data" : "Try again"}
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
