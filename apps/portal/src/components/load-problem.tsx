// A screen whose read failed (final sweep P1): it keeps the page's own title as its one h1 (so the tab title, the focus after a move and a
// screen reader's page outline stay right), then says what happened in the shared words (the network, or our side) and offers to reload.
import type { ReactNode } from "react";
import { RequestError } from "../api.ts";
import { COPY } from "../copy.ts";
import { problemText } from "../lib/problem.ts";
import { PageTitle } from "./shell/portal-shell.tsx";
import { Notice, Reference } from "./ui.tsx";

export function LoadProblemScreen(props: {
  title: string;
  error: unknown;
  onRetry: () => void;
  /** P-C9: a page opened from an emailed link (its 429 says to open the link again). */
  link?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="screen">
      <header className="screen__head">
        <PageTitle text={props.title} className="screen__title">
          {props.title}
        </PageTitle>
      </header>
      {props.children}
      {/* P-V19: a server answer carries its request reference, as the sign-in screens show it, so a client can quote it to us */}
      <Notice
        tone="error"
        more={
          props.error instanceof RequestError && props.error.requestId ? (
            <Reference id={props.error.requestId} />
          ) : undefined
        }
      >
        {problemText(props.error, { link: props.link === true })}
      </Notice>
      <button type="button" className="btn btn--secondary" onClick={props.onRetry}>
        {COPY.reload}
      </button>
    </div>
  );
}
