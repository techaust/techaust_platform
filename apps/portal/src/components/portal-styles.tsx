// P-F1 (NFR-3, portal-10): the screens' stylesheet (src/portal-styles.ts) is not in index.html, so the sign-in page never waits for it. Every
// page drawn with it (the signed-in shell, the emailed offer and invoice links, the payment return) renders inside <WithPortalStyles>, which
// shows the loading card until the stylesheet has loaded (Vite's import() resolves only after the <link> has loaded), so no screen is ever drawn
// unstyled. A failed load is thrown to the route's error element (Failed, with its Reload button).
import { type ReactNode, Suspense, use } from "react";
import { LoadingCard } from "./ui.tsx";

/** A promise React's `use()` can read without suspending once it has settled (React reads these fields, and sets them on thenables it tracks). */
type Tracked = Promise<void> & { status?: "fulfilled" | "rejected"; value?: undefined; reason?: unknown };

let loading: Tracked | undefined;

/** Starts loading the screens' stylesheet once (later calls share the same promise); safe to call early, e.g. on a link's landing path. */
export function loadPortalStyles(): Promise<void> {
  if (!loading) {
    const p: Tracked = import("../portal-styles.ts").then(() => undefined);
    // marked settled as soon as it settles, so a gate mounted later (a link page whose load started at boot) reads it at once, with no
    // fallback frame; the gate always calls `use` (a `use` skipped on the render after a suspension is an error, portal-10 D3)
    p.then(
      () => {
        p.status = "fulfilled";
        p.value = undefined;
      },
      (e: unknown) => {
        p.status = "rejected";
        p.reason = e;
      },
    );
    loading = p;
  }
  return loading;
}

function Gate({ children }: { children: ReactNode }) {
  // suspends until the stylesheet is in; once it has loaded, `use` returns at once (the promise's `status`)
  use(loadPortalStyles());
  return children;
}

/** Renders `children` once the screens' stylesheet has loaded; the loading card until then. */
export function WithPortalStyles({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingCard />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
