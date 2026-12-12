// The signed-in portal (M4.5; POR-02 to POR-05; M7.1: POR-04 to POR-11): the shell around six sections, the proposals-and-estimates list and one
// document (Home, Receipts, Projects and Profile are lazy routes, screens/m71/). Everything a screen shows comes from the API with the session's organisation (POR-03); another organisation's document
// is the same "Page not found" as one that doesn't exist. Signed out, every address shows the sign-in form.
import { useCallback, useEffect, useMemo } from "react";
import { Outlet, useLocation, useNavigate, useParams } from "react-router";
import { api, type OfferItem, offersApi, RequestError } from "../api.ts";
import { SignedDeedCard } from "../components/document/signed-deed.tsx";
import { LoadProblemScreen } from "../components/load-problem.tsx";
import { More } from "../components/more.tsx";
import { WithPortalStyles } from "../components/portal-styles.tsx";
import { type NavKey, PortalShell } from "../components/shell/portal-shell.tsx";
import { Card, LoadingCard, Notice, Reference } from "../components/ui.tsx";
import { COPY } from "../copy.ts";
import { WORDS } from "../copy-documents.ts";
import { offerHref, splitOffers } from "../lib/offers.ts";
import { usePaged } from "../lib/paged.ts";
import { problemText, signOutCleared } from "../lib/problem.ts";
import { forgetReturn, localStore } from "../lib/return-to.ts";
import { DocumentsScreen, NotFoundScreen, ScreenSkeleton } from "../screens/home.tsx";
import { useMe, useSession } from "../session.tsx";
import { Unreachable } from "./not-found.tsx";
import { OfferScreen, type OfferSource } from "./offer.tsx";
import { SignIn } from "./sign-in.tsx";

export const HREF: Record<NavKey, string> = {
  home: "/",
  documents: "/proposals",
  invoices: "/invoices",
  receipts: "/receipts",
  projects: "/projects",
  profile: "/profile",
};
const hrefOf = (k: NavKey) => HREF[k];

function currentOf(pathname: string): NavKey | null {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/proposals")) return "documents";
  if (pathname.startsWith("/invoices")) return "invoices";
  if (pathname.startsWith("/receipts")) return "receipts";
  if (pathname.startsWith("/projects")) return "projects";
  if (pathname.startsWith("/profile")) return "profile";
  return null;
}

/** 07-ZA item 12 (owner 2026-10-30): a contact who can't see finance gets no Invoices link (it only led to "Page not found"); M7.1: no Receipts either. */
const NO_FINANCE: readonly NavKey[] = ["invoices", "receipts"];

/** The frame: signed out, the sign-in form at any address; signed in, the shell and the section. */
export function PortalLayout() {
  const { me } = useSession();
  if (me === undefined) return <LoadingCard />;
  if (me === "unreachable") return <Unreachable />;
  if (!me) return <SignIn />;
  if ("failed" in me) return <MeFailed error={me.failed} />;
  return <SignedIn />;
}

/** P-C4: /me answered with an error (our side, or too many requests): said in the shared words, with the request's reference, and a reload. */
function MeFailed({ error }: { error: RequestError }) {
  return (
    <Card title={COPY.failed.title}>
      <Notice tone="error" more={error.requestId ? <Reference id={error.requestId} /> : undefined}>
        {problemText(error)}
      </Notice>
      <button type="button" className="btn btn--primary btn--block" onClick={() => location.reload()}>
        {COPY.reload}
      </button>
    </Card>
  );
}

function SignedIn() {
  const me = useMe();
  const { signedOut } = useSession();
  const { pathname } = useLocation();
  const account = {
    org: me.organisation.displayName,
    contact: me.contact,
    onSignOut: async () => {
      // P-V17: a signed-out browser keeps no page to return to.
      forgetReturn(localStore());
      try {
        await api.logout();
        signedOut(COPY.signedOut);
      } catch (e) {
        // P-C8, R-P3: a 429 or a 5xx answer came from the logout route after it set the clearing header, so the browser is signed out: say so. A refusal
        // before the route (CSRF's 403) or no answer at all leaves the person signed in.
        if (signOutCleared(e)) {
          signedOut(COPY.signedOut);
          return;
        }
        throw new Error(COPY.home.signOutFailed);
      }
    },
    onSignOutAll: async () => {
      forgetReturn(localStore());
      try {
        await api.revokeAll();
        signedOut(COPY.signedOutEverywhere);
      } catch (e) {
        // A 401 means the session had already ended: the session provider has moved to the sign-in screen.
        if (e instanceof RequestError && e.status === 401) return;
        throw new Error(e instanceof RequestError && e.code !== "network" ? COPY.server : COPY.network);
      }
    },
  };
  // P-F1: the shell and its sections wait for the screens' stylesheet (never in index.html, so the sign-in page doesn't).
  return (
    <WithPortalStyles>
      <PortalShell
        current={currentOf(pathname)}
        hrefOf={hrefOf}
        hidden={me.canSeeFinance ? undefined : NO_FINANCE}
        account={account}
      >
        <Outlet />
      </PortalShell>
    </WithPortalStyles>
  );
}

/** The organisation's offers, page by page (50 a page, newest sent first). */
const readOffers = async (after?: string) => {
  const r = await offersApi.list(after);
  return { rows: r.offers, next: r.next };
};

export function ProposalsRoute() {
  const o = usePaged<OfferItem>(readOffers);
  const { page } = o;
  useEffect(() => {
    page();
  }, [page]);
  if (o.error && !o.rows)
    return <LoadProblemScreen title={WORDS.nav.documents} error={o.error} onRetry={o.retry} />;
  if (!o.rows) return <ScreenSkeleton label={COPY.loading} />;
  const { awaiting, decided } = splitOffers(o.rows);
  return (
    <DocumentsScreen
      awaiting={awaiting}
      decided={decided}
      hrefOf={(d) => offerHref(d.id)}
      // P-C3: a failed later page now says so under the button
      more={<More next={o.next} busy={o.busy} problem={o.moreProblem} onMore={o.more} />}
    />
  );
}

export function ProposalRoute() {
  const me = useMe();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const replaced = (location.state as { replaced?: boolean } | null)?.replaced === true;
  const source = useMemo<OfferSource>(
    () => ({
      load: () => offersApi.get(id),
      accept: (docId, name) => offersApi.accept(docId, name),
      decline: (docId, reason, note) => offersApi.decline(docId, reason, note),
      pdf: (docId) => offersApi.pdf(docId),
      certificate: (docId) => offersApi.certificate(docId),
    }),
    [id],
  );
  // An older version's address shows the latest instead, with the "newer version" notice (07-N §2).
  const onSuperseded = useCallback(
    (latestId: string) => {
      navigate(offerHref(latestId), { replace: true, state: { replaced: true } });
      return true;
    },
    [navigate],
  );
  return (
    <OfferScreen
      source={source}
      loadKey={id}
      backHref={HREF.documents}
      homeHref={HREF.home}
      me={me.contact}
      replaced={replaced}
      onSuperseded={onSuperseded}
      asideExtra={me.canSeeFinance ? signedDeedOf : undefined}
    />
  );
}

/** T11: the signed deed under an accepted version's summary (signed in only: the emailed link never shows it; finance contacts only, owner 2026-11-01). */
const signedDeedOf = (documentId: string, accepted: boolean) =>
  accepted ? <SignedDeedCard key={documentId} documentId={documentId} /> : null;

export function MissingRoute() {
  return <NotFoundScreen homeHref={HREF.home} />;
}
