// admin-10 F2 (NFR-3; performance stream): a signed-out visit loads nothing of the shell or any screen. React Router starts every matched route's
// `lazy` the moment it matches a location (its loaders and middleware run only after), so a parent loader can't hold the screens back: the router
// itself is made only once someone is signed in (or for /invite, which works either way, and whose route loads only its own code). Until then the
// sign-in screen shows outside the router. The server still refuses every API call without a session: this is load cost, not access.
import { matchRoutes, type RouteObject } from "react-router";
import type { User } from "../api.ts";

/** The one screen that works signed in or not (main.tsx `Root`). */
export const INVITE_PATH = "/invite";

/**
 * Whether the router (and with it the code of the screens it matches) may exist: once made it stays (a session that ends shows the sign-in screen
 * inside it, as before); otherwise only for a signed-in member or the invite screen. `user` undefined: the session isn't known yet.
 */
export function routerAllowed(s: {
  routerMade: boolean;
  user: User | null | undefined;
  pathname: string;
}): boolean {
  return s.routerMade || Boolean(s.user) || s.pathname === INVITE_PATH;
}

/**
 * Fetch the code of the screens `pathname` will show, without the router (the browser keeps each module, so the router's own `lazy` later finds
 * it at once). Called when the sign-in's password was right, while the person types the code: the shell is then ready when the session starts. A
 * failure here is ignored (the router loads again, and shows its own "didn't load" if that fails too). Only function `lazy` is warmed.
 */
export function warmRoutes(routes: RouteObject[], pathname: string): number {
  let started = 0;
  for (const m of matchRoutes(routes, pathname) ?? []) {
    const lazy = m.route.lazy;
    if (typeof lazy !== "function") continue;
    started += 1;
    Promise.resolve()
      .then(() => lazy())
      .catch(() => {});
  }
  return started;
}
