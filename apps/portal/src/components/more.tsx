// P-C3, P-C21: "Show more" under a list with another page, and the line that says why a later page didn't load (role="status", so it is read out).
// One copy for Proposals, Invoices, Receipts and Projects.
import { MoreButton } from "../screens/home.tsx";

export function More(props: {
  next: string | null;
  busy: boolean;
  problem: string | null;
  onMore: () => void;
}) {
  if (!props.next) return null;
  return (
    <>
      <MoreButton onMore={props.onMore} busy={props.busy} />
      {props.problem && (
        <p className="m71-more-problem" role="status">
          {props.problem}
        </p>
      )}
    </>
  );
}
