// One busy-button pattern for the portal (portal-10 P-V1, WCAG 2.4.3): a button whose request is out, or that can't act yet, stays focusable and says so
// with aria-disabled (and aria-busy while a request runs), never the disabled attribute. A disabled button loses focus, and the browser drops it to
// <body>, so a keyboard or screen-reader user starts again from the top of the page. Pressing it while held does nothing (Enter in a field of its
// form included: the implicit submission's click is cancelled). Styled as `.btn:disabled` (app.css). When the request ends, focus stays on the button,
// or the screen moves it to the result line on purpose.
import type { ButtonHTMLAttributes, MouseEvent } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled" | "aria-disabled" | "aria-busy"> & {
  /** A request is out: held, and announced as busy. */
  busy?: boolean | undefined;
  /** Can't act yet for another reason (say why in a hint the button names with aria-describedby). */
  held?: boolean | undefined;
};

export function BusyButton({ busy = false, held = false, onClick, type = "button", ...rest }: Props) {
  const off = busy || held;
  return (
    <button
      {...rest}
      type={type}
      aria-disabled={off || undefined}
      aria-busy={busy || undefined}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        if (off) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    />
  );
}
