import "./lib/zod-jitless.ts"; // first: it must run before any module builds a zod schema (CSP: no 'unsafe-eval')
import "@techaust/ui/fonts.css";
import "@techaust/ui/tokens.css";
import "./app.css";
import { Component, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  type RouteObject,
  RouterProvider,
  useLocation,
} from "react-router";
import { installFocusRescue } from "./components/focus-rescue.ts";
import { StepUpDialog } from "./components/step-up-dialog.tsx";
import { Card } from "./components/ui.tsx";
import { INVITE_PATH, routerAllowed, warmRoutes } from "./lib/app-gate.ts";
import { applyStoredTheme } from "./lib/theme.ts";
import { SignIn } from "./routes/sign-in.tsx";
import { SessionProvider, useSession } from "./session.tsx";

// The theme chosen on this device (system, light or dark), before the first paint.
applyStoredTheme();
// admin-10 L3, L11, C25, D11: the focus never falls to <body> when a busy button or a removed control lets go of it.
installFocusRescue();

// Sign-in is in the main chunk (every visit needs it). The shell (with shell.css) and every screen inside it load with
// import() once someone is signed in, so the first load stays small (NFR-3: initial JS ≤ 250 KB gzip). admin-10 F2: the router (which starts
// every matched route's `lazy` as soon as it matches) is made only once the session is known to be signed in (`App`, lib/app-gate.ts); a
// signed-out visit shows the sign-in screen outside it and loads no screen's code.

/** The invite screen works signed in or not; everything else needs a session (the sign-in screen otherwise). */
function Root() {
  const { user } = useSession();
  const { pathname } = useLocation();
  if (pathname === INVITE_PATH) return <Outlet />;
  if (user === undefined) return <Loading />;
  if (!user) return <SignIn />;
  return (
    <>
      <Outlet />
      <StepUpDialog />
    </>
  );
}

/** While the session (or the first screen's code) loads. */
function Loading() {
  return (
    <Card title="TecHaust admin" busy>
      <p className="hint" role="status">
        Loading…
      </p>
    </Card>
  );
}

/** A screen failed to load or crashed (e.g. its code changed with a new release): a calm way out, no stack trace. */
function Failed() {
  return (
    <Card title="This screen didn't load">
      <p>Reload the page to try again. If it keeps happening, tell the owner.</p>
      <button type="button" className="btn btn--primary btn--block" onClick={() => location.reload()}>
        Reload
      </button>
    </Card>
  );
}

const shell = () => import("./routes/shell.tsx");
const settings = () => import("./routes/settings.tsx");

const routes: RouteObject[] = [
  {
    path: "/",
    HydrateFallback: Loading,
    errorElement: <Failed />,
    element: <Root />,
    children: [
      { path: "invite", lazy: () => import("./routes/invite.tsx") },
      {
        lazy: shell,
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import("./routes/dashboard.tsx")).Dashboard }),
          },
          { path: "account", lazy: () => import("./routes/account.tsx") },
          // M7.2: the member's notification emails (the emails' "Change notification settings" link, core NOTIFICATIONS_PATH)
          { path: "account/notifications", lazy: () => import("./routes/account-notifications.tsx") },
          // M7.2: the email log and one email (the bounce and spam bells link to /emails/<email_log id>)
          { path: "emails", lazy: () => import("./routes/emails.tsx") },
          { path: "emails/:id", lazy: () => import("./routes/emails/email.tsx") },
          { path: "settings", lazy: async () => ({ Component: (await settings()).SettingsIndex }) },
          { path: "settings/users", lazy: () => import("./routes/users.tsx") },
          { path: "settings/:group", lazy: async () => ({ Component: (await settings()).SettingsGroup }) },
          { path: "audit", lazy: () => import("./routes/audit.tsx") },
          { path: "leads", lazy: () => import("./routes/leads.tsx") },
          { path: "leads/new", lazy: () => import("./routes/leads/new.tsx") },
          { path: "leads/:id", lazy: () => import("./routes/leads/lead.tsx") },
          { path: "clients", lazy: () => import("./routes/clients.tsx") },
          { path: "clients/new", lazy: () => import("./routes/clients/new.tsx") },
          { path: "clients/:id", lazy: () => import("./routes/clients/client.tsx") },
          // M7.4 (G.1): the requests inbox; `?id=` opens one request (the bells' link)
          { path: "requests", lazy: () => import("./routes/requests.tsx") },
          { path: "projects", lazy: () => import("./routes/projects.tsx") },
          { path: "projects/new", lazy: () => import("./routes/projects/new.tsx") },
          { path: "projects/:id", lazy: () => import("./routes/projects/project.tsx") },
          { path: "care-plans", lazy: () => import("./routes/care-plans.tsx") },
          { path: "care-plans/new", lazy: () => import("./routes/care/new.tsx") },
          { path: "care-plans/:id", lazy: () => import("./routes/care/plan.tsx") },
          { path: "time", lazy: () => import("./routes/time.tsx") },
          { path: "proposals", lazy: () => import("./routes/documents.tsx") },
          { path: "estimates", lazy: () => import("./routes/documents.tsx") },
          { path: "proposals/:id", lazy: () => import("./routes/documents/document.tsx") },
          { path: "estimates/:id", lazy: () => import("./routes/documents/document.tsx") },
          { path: "documents/:id", lazy: () => import("./routes/documents/document.tsx") },
          { path: "invoices", lazy: () => import("./routes/invoices.tsx") },
          { path: "invoices/:id", lazy: () => import("./routes/invoices/invoice.tsx") },
          // M6.1: payments and the Owner's "Payments to check"; `/payments/:id` (the bells, the approvals queue) opens that entry.
          { path: "payments", lazy: () => import("./routes/payments.tsx") },
          // M6.4: the remittance advices (a static segment, so it is never read as a payment's id); `?advice=<id>` opens one, `?tab=without` the S9 bell's list.
          { path: "payments/advices", lazy: () => import("./routes/advices.tsx") },
          { path: "payments/:id", lazy: () => import("./routes/payments.tsx") },
          // M5.5b: the reports (one lazy chunk with the gst core; /reports opens the GST exports for the Owner and the Accountant).
          // M6.5 (G5): reconciliation
          { path: "reconciliation", lazy: () => import("./routes/reconciliation.tsx") },
          { path: "reports", lazy: () => import("./routes/reports.tsx") },
          { path: "reports/:report", lazy: () => import("./routes/reports.tsx") },
          { path: "approvals", lazy: () => import("./routes/approvals.tsx") },
          { path: "approvals/:id", lazy: () => import("./routes/approvals.tsx") },
          { path: "catalogue", lazy: () => import("./routes/catalogue.tsx") },
          { path: "catalogue/new", lazy: () => import("./routes/catalogue/new.tsx") },
          { path: "catalogue/templates", element: <Navigate to="/catalogue?tab=templates" replace /> },
          { path: "catalogue/publish", element: <Navigate to="/catalogue?tab=publish" replace /> },
          { path: "catalogue/templates/:id", lazy: () => import("./routes/catalogue/template.tsx") },
          { path: "catalogue/:id", lazy: () => import("./routes/catalogue/service.tsx") },
          // The M1.5 address of the staff screen.
          { path: "users", element: <Navigate to="/settings/users" replace /> },
          // Signing in happens on whatever address was opened; one opened at a sign-in address lands on the dashboard after it.
          { path: "login", element: <Navigate to="/" replace /> },
          { path: "sign-in", element: <Navigate to="/" replace /> },
          { path: ":section/*", lazy: async () => ({ Component: (await shell()).Section }) },
        ],
      },
    ],
  },
];

/** Made once, the first time it may be (`routerAllowed`); the address it starts at is the one opened, so a deep link comes back after sign-in. */
let router: ReturnType<typeof createBrowserRouter> | null = null;
const appRouter = () => {
  router ??= createBrowserRouter(routes);
  return router;
};

/** The sign-in screen outside the router fails as a screen inside it does (the router's `errorElement`). */
class SignedOutBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <Failed /> : this.props.children;
  }
}

/** The session first; the router (and so any screen's code) only once someone is signed in, or for the invite screen. */
function App() {
  const { user } = useSession();
  if (routerAllowed({ routerMade: router !== null, user, pathname: location.pathname })) {
    return <RouterProvider router={appRouter()} />;
  }
  if (user === undefined) return <Loading />;
  return (
    <SignedOutBoundary>
      {/* the password was right: fetch the shell and this address's screen while the code is typed */}
      <SignIn onPasswordAccepted={() => warmRoutes(routes, location.pathname)} />
    </SignedOutBoundary>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("#root element missing");
createRoot(root).render(
  <StrictMode>
    <SessionProvider>
      <App />
    </SessionProvider>
  </StrictMode>,
);
