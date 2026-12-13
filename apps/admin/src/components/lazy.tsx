// admin-10 b3 (NFR-3: the first visit's JavaScript at most 250 KB gzipped, split per route): a screen's rarely opened parts (a tab other than the first,
// a dialog, a panel) load when they are first shown, not with the screen. `lazyNamed` turns a module's named component into a lazy one; `LazyPart` is the
// Suspense boundary with the shared loading rows (docs/06 §5.3: skeletons, not spinners), so nothing on the screen changes but when its code arrives.
// admin-10 d1 (analyst's check of b3, items 1 and 9): a part whose code can't load (a release replaced the file while the screen was open) fails inside
// its own box with the app's own "didn't load" words and Reload, never by replacing the whole shell; the loading rows say "Loading…" to screen readers.
import {
  Children,
  Component,
  type ComponentType,
  isValidElement,
  lazy,
  type ReactNode,
  Suspense,
} from "react";
import { SkeletonRows } from "./ui.tsx";

/** A module's named component, loaded on first render. */
export function lazyNamed<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  // biome-ignore lint/suspicious/noExplicitAny: React.lazy's own signature; the caller's type is restored by the cast
  return lazy(async () => ({ default: (await load())[name] as ComponentType<any> })) as unknown as M[K];
}

/** The words of the app's own "This screen didn't load" (main.tsx `Failed`), said in the part's own box. */
export const PART_FAILED = "Reload the page to try again. If it keeps happening, tell the owner.";

/** A part that didn't load: the line and Reload, announced (an alert: it replaces what the person asked for). */
export function LazyFailed() {
  return (
    <div className="lazy-failed" role="alert">
      <p>{PART_FAILED}</p>
      <button type="button" className="btn btn--secondary" onClick={() => location.reload()}>
        Reload
      </button>
    </div>
  );
}

/** What a boundary's children are: each child's component type and key, in order (a tab's panel, a report, a dialog). */
export function partShape(children: ReactNode): unknown[] {
  const out: unknown[] = [];
  Children.forEach(children, (c) => {
    out.push(isValidElement(c) ? c.type : null, isValidElement(c) ? c.key : c);
  });
  return out;
}

const sameShape = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

type BoundaryState = { failed: boolean; shape: unknown[] };

/**
 * Catches a part's failed load (or its crash) so the screen around it stays. admin-10 R6: the failure belongs to the part that failed: when the boundary is
 * given another part (the next tab, another report), it tries again, so one tab whose code didn't load never stands in for the others.
 */
type BoundaryProps = {
  children: ReactNode;
  /** The part whose shape decides a retry (LazyPart's own children, inside its Suspense); the children when left out. */
  watch?: ReactNode;
};

export class LazyBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = {
    failed: false,
    shape: partShape(this.props.watch ?? this.props.children),
  };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): BoundaryState | null {
    const shape = partShape(props.watch ?? props.children);
    if (sameShape(shape, state.shape)) return null;
    return { failed: false, shape };
  }
  override render() {
    return this.state.failed ? <LazyFailed /> : this.props.children;
  }
}

/** The loading rows with their words for screen readers (the rows themselves are hidden from them). */
export function LoadingRows({ n }: { n: number }) {
  return (
    <>
      <p className="visually-hidden" role="status">
        Loading…
      </p>
      <SkeletonRows n={n} />
    </>
  );
}

/** Where a lazily loaded part shows: its loading rows until its code has arrived (`fallback: null` for a dialog, which has nothing to show yet). */
export function LazyPart({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <LazyBoundary watch={children}>
      <Suspense fallback={fallback === undefined ? <LoadingRows n={3} /> : fallback}>{children}</Suspense>
    </LazyBoundary>
  );
}
