// admin-10 F2 [NFR-3]: a signed-out visit loads no screen's code. The router (which starts every matched route's `lazy` as soon as it matches) exists
// only once someone is signed in or on /invite; the sign-in screen warms the screens' code only after a right password. Made-up members.
import { describe, expect, it, vi } from "vitest";
import type { User } from "../api.ts";
import mainSource from "../main.tsx?raw";
import { INVITE_PATH, routerAllowed, warmRoutes } from "./app-gate.ts";

const member = { id: "u1", email: "a@example.test", name: "A", role: "owner" } as unknown as User;

describe("when the router may be made", () => {
  it("not while the session is unknown or signed out, except on /invite", () => {
    expect(routerAllowed({ routerMade: false, user: undefined, pathname: "/" })).toBe(false);
    expect(routerAllowed({ routerMade: false, user: null, pathname: "/" })).toBe(false);
    expect(routerAllowed({ routerMade: false, user: null, pathname: "/invoices/x" })).toBe(false);
    expect(routerAllowed({ routerMade: false, user: undefined, pathname: INVITE_PATH })).toBe(true);
    expect(routerAllowed({ routerMade: false, user: null, pathname: INVITE_PATH })).toBe(true);
    // a lookalike path is not the invite screen
    expect(routerAllowed({ routerMade: false, user: null, pathname: "/invite/x" })).toBe(false);
  });

  it("signed in, and once made it stays (a session that ends shows the sign-in screen inside it, as before)", () => {
    expect(routerAllowed({ routerMade: false, user: member, pathname: "/" })).toBe(true);
    expect(routerAllowed({ routerMade: true, user: null, pathname: "/" })).toBe(true);
    expect(routerAllowed({ routerMade: true, user: undefined, pathname: "/" })).toBe(true);
  });
});

describe("warming the screens' code after a right password", () => {
  const shell = vi.fn(async () => ({}));
  const dash = vi.fn(async () => ({}));
  const invoice = vi.fn(async () => ({}));
  const invite = vi.fn(async () => ({}));
  const broken = vi.fn(async () => {
    throw new Error("chunk gone");
  });
  const routes = [
    {
      path: "/",
      children: [
        { path: "invite", lazy: invite },
        {
          lazy: shell,
          children: [
            { index: true, lazy: dash },
            { path: "invoices/:id", lazy: invoice },
            { path: "broken", lazy: broken },
            { path: "object", lazy: { Component: vi.fn(async () => () => null) } },
          ],
        },
      ],
    },
  ];

  it("only the matched routes' lazy functions, nothing else", async () => {
    expect(warmRoutes(routes, "/invoices/abc")).toBe(2);
    await Promise.resolve();
    await Promise.resolve();
    expect(shell).toHaveBeenCalledTimes(1);
    expect(invoice).toHaveBeenCalledTimes(1);
    expect(dash).not.toHaveBeenCalled();
    expect(invite).not.toHaveBeenCalled();
    expect(warmRoutes(routes, "/")).toBe(2);
    await Promise.resolve();
    await Promise.resolve();
    expect(dash).toHaveBeenCalledTimes(1);
  });

  it("a failed load is ignored; an object lazy and an unknown path warm nothing", async () => {
    expect(warmRoutes(routes, "/broken")).toBe(2);
    await new Promise((r) => setTimeout(r, 0));
    expect(broken).toHaveBeenCalledTimes(1);
    expect(warmRoutes(routes, "/object")).toBe(1); // the shell only
    expect(warmRoutes([{ path: "/a" }], "/b")).toBe(0);
  });
});

describe("main.tsx keeps the gate", () => {
  it("the router is made only through `appRouter`, rendered only when `routerAllowed`, and the session sits outside it", () => {
    expect(mainSource.match(/createBrowserRouter\(/g)).toHaveLength(1);
    expect(mainSource).toMatch(/router \?\?= createBrowserRouter\(routes\);/);
    expect(mainSource).toMatch(
      /if \(routerAllowed\(\{ routerMade: router !== null, user, pathname: location\.pathname \}\)\) \{\s*return <RouterProvider router=\{appRouter\(\)\} \/>;/,
    );
    expect(mainSource).toMatch(/<SessionProvider>\s*<App \/>\s*<\/SessionProvider>/);
    // no route element provides the session (it would mount only after the router's first lazy loads)
    expect(mainSource).not.toMatch(/element: \(\s*<SessionProvider>/);
  });
});
