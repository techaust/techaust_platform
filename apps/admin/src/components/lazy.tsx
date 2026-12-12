// admin-10 b3 (NFR-3: the first visit's JavaScript at most 250 KB gzipped, split per route): a screen's rarely opened parts (a tab other than the first,
// a dialog, a panel) load when they are first shown, not with the screen. `lazyNamed` turns a module's named component into a lazy one; `LazyPart` is the
// Suspense boundary with the shared loading rows (docs/06 §5.3: skeletons, not spinners), so nothing on the screen changes but when its code arrives.
import { type ComponentType, lazy, type ReactNode, Suspense } from "react";
import { SkeletonRows } from "./ui.tsx";

/** A module's named component, loaded on first render. */
export function lazyNamed<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  // biome-ignore lint/suspicious/noExplicitAny: React.lazy's own signature; the caller's type is restored by the cast
  return lazy(async () => ({ default: (await load())[name] as ComponentType<any> })) as unknown as M[K];
}

/** Where a lazily loaded part shows: its loading rows until its code has arrived (`fallback: null` for a dialog, which has nothing to show yet). */
export function LazyPart({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <Suspense fallback={fallback === undefined ? <SkeletonRows n={3} /> : fallback}>{children}</Suspense>
  );
}
