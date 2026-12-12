// P-F1 (NFR-3, portal-10): the screens' stylesheet (src/portal-styles.ts) is not in index.html, so the sign-in page never waits for it. Every
// page drawn with it (the signed-in shell, the emailed offer and invoice links, the payment return) renders inside <WithPortalStyles>, which
// shows the loading card until the stylesheet has loaded (Vite's import() resolves only after the <link> has loaded), so no screen is ever drawn
// unstyled. A failed load is thrown to the route's error element (Failed, with its Reload button).
import { type ReactNode, Suspense, use } from "react";
import { LoadingCard } from "./ui.tsx";

let loading: Promise<void> | undefined;
let ready = false;

/** Starts loading the screens' stylesheet once (later calls share the same promise); safe to call early, e.g. on a link's landing path. */
export function loadPortalStyles(): Promise<void> {
  loading ??= import("../portal-styles.ts").then(() => {
    ready = true;
  });
  return loading;
}

function Gate({ children }: { children: ReactNode }) {
  // `use` suspends until the stylesheet is in; once it is, the flag skips it (no second suspension for a settled promise).
  if (!ready) use(loadPortalStyles());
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
