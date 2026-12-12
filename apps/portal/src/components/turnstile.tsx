// The Turnstile check on the sign-in screen (M2.4b, POR-01; a copy of the admin's, as apps can't import apps): a managed
// widget rendered explicitly by the shared loader in @techaust/auth/client, with this build's public site key. The box
// holds the widget's height while the script loads, so the button under it doesn't jump. The parent keeps the widget
// (token, reset) through `widgetRef`.
import {
  createTurnstileWidget,
  sizeFor,
  type TurnstileState,
  type TurnstileWidget,
} from "@techaust/auth/client";
import { type RefObject, useEffect, useRef, useState } from "react";
import { COPY } from "../copy.ts";
import { ZX_COPY } from "../copy-zx.ts";
import { Alert } from "./icons.tsx";

export function TurnstileBox({
  action,
  widgetRef,
}: {
  action: string;
  widgetRef: RefObject<TurnstileWidget | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<TurnstileState>("loading");
  const [size, setSize] = useState<"flexible" | "compact">("flexible");
  // biome-ignore lint/correctness/useExhaustiveDependencies: one widget per mount; the ref objects are stable
  useEffect(() => {
    if (!box.current) return;
    setSize(sizeFor(box.current));
    const w = createTurnstileWidget(box.current, {
      siteKey: __TURNSTILE_SITE_KEY__,
      action,
      onState: setState,
    });
    widgetRef.current = w;
    return () => {
      w.remove();
      if (widgetRef.current === w) widgetRef.current = null;
    };
  }, [action]);
  return (
    <>
      <div ref={box} className="turnstile" data-state={state} data-size={size} />
      {/* P-V9 (07-ZX X17): the check can't load (a content blocker, the network): said at once in its place, with the way to try again */}
      {state === "error" && (
        <div className="notice notice--error notice--action turnstile-failed" role="alert">
          <Alert size={20} />
          <div>
            <p>{ZX_COPY.checkCantLoad}</p>
            <button type="button" className="btn btn--secondary" onClick={() => window.location.reload()}>
              {COPY.reload}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
