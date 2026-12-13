// The signed-in frame (ADM-G-01, ADM-G-05, ADM-G-09): the rail for this role, global search, the bell and the account
// menu around every signed-in screen. Loaded with import() after sign-in, with its own stylesheet (shell.css), so the
// sign-in screen's first paint carries neither.
import "../shell.css";
import "../screens.css";
import type { Role } from "@techaust/core/permissions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { type Notification as ApiNotification, api, errorText, paymentsApi, signOutEnded } from "../api.ts";
import { useRefusalFocus } from "../components/dialog.tsx";
import {
  Building,
  FileText,
  FolderKanban,
  Inbox,
  Package,
  Receipt,
  User,
  Users,
} from "../components/icons.tsx";
import { AppShell } from "../components/shell/app-shell.tsx";
import { GlobalSearch, type SearchGroup } from "../components/shell/global-search.tsx";
import { type NavItem, navFor } from "../components/shell/nav.tsx";
import { AccountMenu, NotificationBell } from "../components/shell/top-menus.tsx";
import { NotFound } from "../components/states.tsx";
import { ToastProvider } from "../components/toast.tsx";
import { Notice } from "../components/ui.tsx";
import { allowed, sectionOf } from "../lib/access.ts";
import {
  APPROVALS_CHANGED,
  APPROVALS_COUNTED,
  pendingBadge,
  publishedWaiting,
  readApprovalCounts,
  totalWaiting,
  type Waiting,
} from "../lib/approvals-nav.ts";
import { reportBellHref } from "../lib/bell-links.ts";
import { REQUESTS_CHANGED } from "../lib/copy-zp.ts";
import { ZR_NAV } from "../lib/copy-zr-nav.ts";
import { SIGN_OUT_FAILED, SIGNED_OUT } from "../lib/copy-zw.ts";
import { ROLE_LABELS } from "../lib/format.ts";
import { REVIEW_CHANGED, reviewCountLabel } from "../lib/gateway-nav.ts";
import { requestsApi } from "../lib/m71-api.ts";
import { useSession, useUser } from "../session.tsx";

const hrefOf = (item: NavItem) => item.path;
/** How often the bell asks for new notifications while the tab is visible. */
const BELL_POLL_MS = 120_000;

const SEARCH_ICONS = {
  lead: <Inbox />,
  user: <Users />,
  client: <Building />,
  contact: <User />,
  project: <FolderKanban />,
  catalogue: <Package />,
  document: <FileText />,
  invoice: <Receipt />,
} as const;

async function runSearch(q: string): Promise<SearchGroup[]> {
  const r = await api.search(q);
  return r.groups.map((g) => ({
    label: g.label,
    icon: SEARCH_ICONS[g.type],
    results: g.items.map((i) => ({
      id: `${g.type}-${i.id}`,
      title: i.title,
      // Staff results end with the role as stored ("…, owner"): shown as its label.
      sub:
        g.type === "invoice"
          ? // Invoice results end with the status as stored ("…, issued"): shown as its 07-R badge word.
            i.subtitle.replace(/, (issued|void)$/, (_, st: string) => (st === "void" ? ", Void" : ", Issued"))
          : i.subtitle.replace(/, (owner|staff|sales|accountant)$/, (_, r: Role) => `, ${ROLE_LABELS[r]}`),
      href: i.link,
    })),
  }));
}

/**
 * What the box can find for this role today (leads with leads.read; clients by code or name and contacts by email
 * with clients.read, M3.3; staff for the owner), or null for nothing.
 */
/** 07-O §7: the box for a role that also finds proposals and estimates (kept here, not in lib/documents, so the main chunk stays small). */
const SEARCH_BOX = {
  intro: "Search by the start of a name, code or number.",
} as const;

function searchCopy(
  canLeads: boolean,
  canClients: boolean,
  canUsers: boolean,
  canProjects = false,
  canDocuments = false,
) {
  const list = (xs: string[]) =>
    xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
  // 07-Q Q1: a role that finds documents gets the 07-O §7 box, built from what it may search in the same words (the owner
  // reads it whole; the Accountant reads "Search clients and documents").
  if (canDocuments) {
    const words = [
      canLeads && "leads",
      canClients && "clients",
      canProjects && "projects",
      "documents",
      canUsers && "people",
    ].filter((k): k is string => typeof k === "string");
    return { placeholder: `Search ${list(words)}`, intro: SEARCH_BOX.intro };
  }
  const kinds = [
    canLeads && "leads",
    canClients && "clients",
    canProjects && "projects",
    canUsers && "staff",
  ].filter((k): k is string => typeof k === "string");
  if (!kinds.length) return null;
  const finds = [
    canLeads && "a lead by its reference or email",
    canClients && "a client by its code or name, or a contact by email",
    canProjects && "a project by its code or name",
    canUsers && "a staff member by name or email",
  ].filter((k): k is string => typeof k === "string");
  const findList =
    finds.length < 2 ? (finds[0] ?? "") : `${finds.slice(0, -1).join("; ")}; or ${finds.at(-1)}`;
  return { placeholder: `Search ${list(kinds)}`, intro: `Find ${findList}.` };
}

function useBell() {
  const [items, setItems] = useState<ApiNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    api.notifications().then(
      (r) => {
        busy.current = false;
        setItems(r.notifications);
        setUnread(r.unread);
        setNext(r.next);
        setError(null);
      },
      (e) => {
        busy.current = false;
        setError(`Couldn't load notifications. ${errorText(e)}`);
      },
    );
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, BELL_POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const more = useCallback(() => {
    if (!next) return;
    api.notifications(next).then(
      (r) => {
        setItems((list) => [...list, ...r.notifications.filter((n) => !list.some((x) => x.id === n.id))]);
        setUnread(r.unread);
        setNext(r.next);
      },
      (e) => setError(`Couldn't load older notifications. ${errorText(e)}`),
    );
  }, [next]);

  const markRead = useCallback(
    (id: string) => {
      const was = items.find((n) => n.id === id);
      if (!was || was.readAt !== null) return;
      setItems((list) => list.map((n) => (n.id === id ? { ...n, readAt: Date.now() } : n)));
      setUnread((u) => Math.max(0, u - 1));
      api.readNotification(id).catch(refresh);
    },
    [items, refresh],
  );

  const markAll = useCallback(() => {
    const t = Date.now();
    setItems((list) => list.map((n) => ({ ...n, readAt: n.readAt ?? t })));
    setUnread(0);
    api.readAllNotifications().catch(refresh);
  }, [refresh]);

  return { items, unread, next, error, refresh, more, markRead, markAll };
}

/**
 * M6.2 (run file G2): the Owner's open "Needs review" items, the count on the Payments item. Read when a section opens and with the bell's poll while the tab is
 * visible; a failed read keeps the last count (it is a hint, the tab is the record).
 */
function useReviewCount(enabled: boolean, pathname: string) {
  const [n, setN] = useState(0);
  const read = useCallback(() => {
    if (!enabled) return;
    paymentsApi.review({ status: "open" }).then(
      (r) => setN(r.openCount),
      () => {},
    );
  }, [enabled]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new section is a fresh read
  useEffect(() => {
    read();
  }, [read, pathname]);
  // the Needs review tab says when it changed something (lib/gateway.ts `REVIEW_CHANGED`), so the count follows at once
  useEffect(() => {
    window.addEventListener(REVIEW_CHANGED, read);
    return () => window.removeEventListener(REVIEW_CHANGED, read);
  }, [read]);
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") read();
    }, BELL_POLL_MS);
    return () => clearInterval(t);
  }, [enabled, read]);
  return n;
}

/**
 * M7.1 (S2): the open requests, the count on the navigation's Requests item (M7.4 G.1; on Clients before the inbox existed), for the roles that read them
 * (the Owner and Staff; never the Accountant, whose read is a 403). Read like the review count: when a section opens, with the bell's poll while visible,
 * and at once when the inbox, a client's Requests tab or a lead changes one.
 */
function useRequestCount(enabled: boolean, pathname: string) {
  const [n, setN] = useState(0);
  const read = useCallback(() => {
    if (!enabled) return;
    requestsApi.list({ status: "open" }).then(
      (r) => setN(r.openCount),
      () => {},
    );
  }, [enabled]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new section is a fresh read
  useEffect(() => {
    read();
  }, [read, pathname]);
  useEffect(() => {
    window.addEventListener(REQUESTS_CHANGED, read);
    return () => window.removeEventListener(REQUESTS_CHANGED, read);
  }, [read]);
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") read();
    }, BELL_POLL_MS);
    return () => clearInterval(t);
  }, [enabled, read]);
  return n;
}

/**
 * admin-10 L16/R11: what waits for the Owner's approval, the count on the navigation's Approvals item (the tabs' own count and words, "3 pending").
 * admin-10 T7 (NFR-2): one read (`GET /approvals/count`) when the shell opens, with the bell's poll while visible, and at once when something says a queue
 * changed (APPROVALS_CHANGED); never on a section change. The Approvals page publishes the counts it reads (APPROVALS_COUNTED), taken as they are.
 */
function useApprovalsCount(enabled: boolean) {
  const [w, setW] = useState<Waiting | null>(null);
  const read = useCallback(() => {
    if (!enabled) return;
    readApprovalCounts().then(
      (c) => setW(totalWaiting(c)),
      () => {},
    );
  }, [enabled]);
  useEffect(() => {
    read();
  }, [read]);
  useEffect(() => {
    if (!enabled) return;
    const published = (e: Event) => {
      const got = publishedWaiting(e);
      if (got) setW(got);
    };
    window.addEventListener(APPROVALS_CHANGED, read);
    window.addEventListener(APPROVALS_COUNTED, published);
    return () => {
      window.removeEventListener(APPROVALS_CHANGED, read);
      window.removeEventListener(APPROVALS_COUNTED, published);
    };
  }, [enabled, read]);
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") read();
    }, BELL_POLL_MS);
    return () => clearInterval(t);
  }, [enabled, read]);
  return pendingBadge(w);
}

export function Component() {
  const user = useUser();
  const { signedOut } = useSession();
  const { pathname, key: locationKey } = useLocation();
  const items = useMemo(() => navFor(user.role), [user.role]);
  const bell = useBell();
  const copy = searchCopy(
    allowed(user.role, "leads.read"),
    allowed(user.role, "clients.read"),
    allowed(user.role, "users.read"),
    allowed(user.role, "projects.read"),
    allowed(user.role, "proposals.read"),
  );
  const current = sectionOf(pathname);
  const reviewCount = useReviewCount(allowed(user.role, "payments.review"), pathname);
  const requestCount = useRequestCount(allowed(user.role, "requests.read"), pathname);
  const approvalsBadge = useApprovalsCount(allowed(user.role, "approvals.decide"));
  const count = (n: number) => (n > 99 ? "99+" : String(n));
  const badges = {
    ...(approvalsBadge ? { approvals: approvalsBadge } : {}),
    ...(reviewCount > 0
      ? { payments: { text: count(reviewCount), label: reviewCountLabel(reviewCount) } }
      : {}),
    ...(requestCount > 0
      ? { requests: { text: count(requestCount), label: ZR_NAV.count(requestCount) } }
      : {}),
  };

  // admin-10 C3: the screen says "signed out" only once the session has ended (ok, or 401: `signOutEnded`; an edge 429 revoked nothing). A request that never arrived or that
  // the server failed leaves the session and its cookie good, so the person stays signed in and is told so (07-ZW S2), with Try again beside it.
  // admin-10 R8: the notice belongs to the screen it was said on: it is kept with that screen's location key, so moving to another screen clears it.
  const [signOutFailedAt, setSignOutFailedAt] = useState<string | null>(null);
  const signOutFailed = signOutFailedAt === locationKey;
  const signingOut = useRef(false);
  const signOutRefusal = useRefusalFocus();
  function signOut() {
    if (signingOut.current) return;
    signingOut.current = true;
    api.logout().then(
      () => signedOut(SIGNED_OUT),
      (e: unknown) => {
        signingOut.current = false;
        if (signOutEnded(e)) return signedOut(SIGNED_OUT);
        setSignOutFailedAt(locationKey);
        signOutRefusal.show();
      },
    );
  }

  return (
    <ToastProvider>
      <AppShell
        items={items}
        current={current && items.some((i) => i.key === current) ? current : null}
        hrefOf={hrefOf}
        homeHref="/"
        badges={Object.keys(badges).length > 0 ? badges : undefined}
        search={
          copy ? <GlobalSearch search={runSearch} placeholder={copy.placeholder} intro={copy.intro} /> : null
        }
        bell={
          <NotificationBell
            items={bell.items.map((n) => ({
              id: n.id,
              title: n.title,
              at: n.createdAt,
              // M5.2: the LUT reminder (07-S §8 "File the LUT for FY … and save its ARN in Settings › Tax.") lands on the list of letters itself.
              // M5.5b: an export stage lands on the realisation list with its invoice marked (lib/reports.ts).
              href:
                n.kind === "lut.reminder" && !n.link.includes("#")
                  ? `${n.link}#luts`
                  : reportBellHref(n.kind, n.link),
              unread: n.readAt === null,
            }))}
            unread={bell.unread}
            error={bell.error}
            onOpen={bell.refresh}
            onOpenItem={bell.markRead}
            onMarkAllRead={bell.markAll}
            onMore={bell.next ? bell.more : undefined}
          />
        }
        account={<AccountMenu user={user} accountHref="/account" onSignOut={signOut} />}
      >
        {signOutFailed ? (
          <Notice tone="error" ref={signOutRefusal.ref}>
            <p>{SIGN_OUT_FAILED}</p>
            <button type="button" className="btn btn--secondary" onClick={signOut}>
              Try again
            </button>
          </Notice>
        ) : null}
        <Outlet />
      </AppShell>
    </ToastProvider>
  );
}

/** `/:section/*`: every section has its own routes, so any other address is a 404 (admin-10 C13: no "coming soon" left). */
export function Section() {
  return <NotFound />;
}
