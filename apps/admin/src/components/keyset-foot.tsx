// The foot of a keyset list that reads past empty pages (M6–M7 audit AU32, AU50; Payments › Credit at period end, Reconciliation): "Show more" and one live
// line beside it, "Checking older payments…" while the reader reads on, or "No more payments found in these pages…" once a read stopped at its limit with
// pages left. The line's region is always in the page (empty when there is nothing to say), so a screen reader hears each change. admin-10 C16–C18: every
// "Show more" list draws its foot here (components/use-show-more.ts); a failed press says why on the line and the button reads "Try again".
import type { ShowMore } from "./use-show-more.ts";

export function KeysetFoot(props: {
  /** The server's next cursor (null: the list ended, no button). */
  cursor: string | null;
  loading: boolean;
  /** `keysetFootLine(checking, stalled)`. */
  line: string;
  moreLabel: string;
  onMore: () => void;
  /** The last press failed (its words are the line): the button offers to try again. */
  failed?: boolean | undefined;
  /** A screen's own modifier for the button (its width, its place). */
  buttonClass?: string | undefined;
}) {
  return (
    <div className="keyset-foot">
      {props.cursor && (
        <button
          type="button"
          className={`btn btn--secondary${props.buttonClass ? ` ${props.buttonClass}` : ""}`}
          onClick={props.onMore}
          disabled={props.loading}
          aria-busy={props.loading || undefined}
        >
          {props.loading ? "Loading…" : props.failed ? "Try again" : props.moreLabel}
        </button>
      )}
      <p className="keyset-foot__line" role="status">
        {props.line}
      </p>
    </div>
  );
}

/** The foot of a list read through `useShowMore` (admin-10 C16–C18). */
export function ShowMoreFoot(props: {
  pager: Pick<ShowMore<unknown>, "next" | "loading" | "line" | "error" | "showMore">;
  label: string;
  buttonClass?: string | undefined;
}) {
  const p = props.pager;
  return (
    <KeysetFoot
      cursor={p.next}
      loading={p.loading}
      line={p.line}
      moreLabel={props.label}
      onMore={p.showMore}
      failed={p.error !== null}
      buttonClass={props.buttonClass}
    />
  );
}
