// The client page's Contacts tab (M3.3, ADM-CLI-02, -05): every contact with its flags, added and edited in a dialog
// (primary, billing, portal access with the 07-J line, can see finance following billing until set, marketing consent);
// `email_in_use` lands on the email field, a 409 `stale_version` offers the latest. The owner's data tools (export,
// erase or anonymise, both with step-up) open from each contact's menu (data-tools.tsx). An anonymised contact reads
// "Removed contact" and can't be changed. Emails are unique per client (the API lower-cases them).
import { formatDate, istDate } from "@techaust/core/dates";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  api,
  type ClientPage,
  type ContactInput,
  type ContactPatch,
  type ContactView,
  errorText,
  RequestError,
} from "../../api.ts";
import { Modal } from "../../components/dialog.tsx";
import { EmptyState, StatusPill, When } from "../../components/display.tsx";
import { FormField } from "../../components/form.tsx";
import { MoreHorizontal, Pencil, Plus, Users } from "../../components/icons.tsx";
import { MenuButton } from "../../components/popover.tsx";
import { StaleNotice } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { Notice } from "../../components/ui.tsx";
import { allowed } from "../../lib/access.ts";
import { lastLiveOfIndividual } from "../../lib/clients.ts";
import { ZQ_UI } from "../../lib/copy-zq.ts";
import { REQUESTS_CHANGED, ZR_HOLD, ZR_LEAD } from "../../lib/copy-zr.ts";
import { sentence } from "../../lib/format.ts";
import { answerGuard } from "../../lib/keyset-pages.ts";
import { m72Api } from "../../lib/m72-api.ts";
import { useUser } from "../../session.tsx";
import { AllowEmailsDialog } from "../emails/allow-dialog.tsx";
import { LogRequestDialog } from "../requests/log.tsx";
import { EraseDialog, ExportDialog } from "./data-tools.tsx";
import { ContactHoldDialog } from "./legal-hold.tsx";
import { ContactFlags, ContactSwitches } from "./parts.tsx";

export function Contacts(props: { data: ClientPage; reload: () => void }) {
  const user = useUser();
  const canWrite = allowed(user.role, "clients.write") && !props.data.anonymised;
  const canExport = allowed(user.role, "clients.dataExport");
  const canErase = allowed(user.role, "clients.dataErase");
  const [editing, setEditing] = useState<ContactView | "new" | null>(null);
  const [exporting, setExporting] = useState<ContactView | null>(null);
  const [erasing, setErasing] = useState<ContactView | null>(null);
  // M7.2 (G3): the Owner's "Allow emails again" for a contact whose address is stopped (not on an anonymised client: the API refuses, 409 `client_anonymised`)
  const [allowing, setAllowing] = useState<ContactView | null>(null);
  const canAllow = allowed(user.role, "emails.unsuppress") && !props.data.anonymised;
  const canReadEmails = allowed(user.role, "emails.read");
  // M7.4 (G.1, G.2): the Owner's legal hold on one contact, and a request that came by email, post or phone logged against them (Owner and Staff)
  const canHold = allowed(user.role, "legalHold.manage");
  const canLog = allowed(user.role, "requests.log") && !props.data.anonymised;
  const [holding, setHolding] = useState<ContactView | null>(null);
  const [logging, setLogging] = useState<ContactView | null>(null);
  const navigate = useNavigate();
  const toast = useToast();
  const [more, setMore] = useState<{ list: ContactView[]; next: string | null } | null>(null);
  // A reload (after an edit or an erase) starts the list again from the page's first rows, so no stale row stays shown
  // (reset during render when the page data changes, React's pattern for state derived from props).
  const [seenData, setSeenData] = useState(props.data);
  // admin-10 C6, C16: a "Show more" still running when the list starts again is dropped (its page belongs to the old list); one press at a time.
  // This list keeps its own pager (not useShowMore): it already says a failure inline and moves focus to the first new contact.
  const [guard] = useState(answerGuard);
  if (seenData !== props.data) {
    setSeenData(props.data);
    guard.reset();
    setMore(null);
  }
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const first = props.data.contacts;
  const list = [...first, ...(more?.list ?? []).filter((c) => !first.some((f) => f.id === c.id))];
  const hasMore = more ? more.next !== null : props.data.moreContacts;
  // After "Show more", focus moves to the first newly shown contact, or to the list when nothing new arrived (the button
  // goes away once the list is complete, so focus must not be left on it).
  const listRef = useRef<HTMLUListElement>(null);
  const focusFrom = useRef<number | null>(null);
  useEffect(() => {
    if (more === null || focusFrom.current === null) return;
    const row = listRef.current?.children[focusFrom.current];
    focusFrom.current = null;
    const target = row?.querySelector<HTMLElement>("a, button");
    if (target) target.focus();
    else listRef.current?.focus();
  }, [more]);

  async function loadMore() {
    if (loadingMore) return;
    const ticket = guard.ask();
    setLoadingMore(true);
    setMoreError(null);
    try {
      // The page holds the first 100 by email; `contactsNext` (then each page's `next`) continues right after them.
      const r = await api.clientContacts(
        props.data.client.id,
        more?.next ?? props.data.contactsNext ?? undefined,
      );
      if (!guard.fresh(ticket)) return;
      const acc = [...(more?.list ?? []), ...r.contacts];
      focusFrom.current = list.length;
      setMore({ list: acc, next: r.next });
    } catch (e) {
      if (guard.fresh(ticket)) setMoreError(`More contacts didn't load. ${errorText(e)}`);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="lead-panel contacts-panel" aria-labelledby="contacts-h">
      <div className="lead-panel__head">
        <h2 id="contacts-h" className="lead-panel__title">
          Contacts
        </h2>
        {canWrite && (
          <button type="button" className="btn btn--secondary" onClick={() => setEditing("new")}>
            <Plus />
            Add contact
          </button>
        )}
      </div>
      {list.length === 0 ? (
        <EmptyState icon={<Users />} title="No contacts yet" headingLevel={3}>
          <p>The people you deal with at this client, who can be given access to the client portal.</p>
        </EmptyState>
      ) : (
        <ul className="contact-list" ref={listRef} tabIndex={-1} aria-labelledby="contacts-h">
          {list.map((c) => (
            <ContactRow
              key={c.id}
              c={c}
              canWrite={canWrite}
              canExport={canExport}
              canErase={canErase}
              onEdit={() => setEditing(c)}
              onExport={() => setExporting(c)}
              onErase={() => setErasing(c)}
              canAllow={canAllow}
              canReadEmails={canReadEmails}
              onAllow={() => setAllowing(c)}
              canHold={canHold}
              canLog={canLog}
              onHold={() => setHolding(c)}
              onLog={() => setLogging(c)}
            />
          ))}
        </ul>
      )}
      {moreError && <Notice tone="error">{moreError}</Notice>}
      {hasMore && (
        <button
          type="button"
          className="btn btn--secondary lead-timeline__more"
          onClick={loadMore}
          disabled={loadingMore}
          aria-busy={loadingMore || undefined}
        >
          {loadingMore ? "Loading…" : "Show more contacts"}
        </button>
      )}
      <ContactDialog
        clientId={props.data.client.id}
        contact={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          setMore(null);
          props.reload();
        }}
      />
      {canAllow && allowing?.suppression && (
        <AllowEmailsDialog
          open
          address={allowing.email}
          reason={allowing.suppression.label}
          since={formatDate(istDate(allowing.suppression.at))}
          onClose={() => setAllowing(null)}
          onConfirm={async () => {
            await m72Api.unsuppressContact(allowing.id, allowing.updatedAt);
            const address = allowing.email;
            setAllowing(null);
            toast("success", ZQ_UI.allowed(address));
            setMore(null);
            props.reload();
          }}
        />
      )}
      {holding && (
        <ContactHoldDialog
          contactId={holding.id}
          name={holding.name}
          held={holding.legalHold}
          onClose={() => setHolding(null)}
          onChanged={() => {
            setMore(null);
            props.reload();
          }}
        />
      )}
      {logging && (
        <LogRequestDialog
          preset={{
            type: "contact",
            id: logging.id,
            clientId: props.data.client.id,
            title: logging.name,
            sub: logging.email,
          }}
          onClose={() => setLogging(null)}
          onLogged={(r) => {
            setLogging(null);
            window.dispatchEvent(new Event(REQUESTS_CHANGED));
            navigate(`/requests?id=${encodeURIComponent(r.id)}`);
          }}
        />
      )}
      {canExport && <ExportDialog contact={exporting} onClose={() => setExporting(null)} />}
      {canErase && (
        <EraseDialog
          contact={erasing}
          lastContactOf={
            erasing && lastLiveOfIndividual(props.data, erasing) ? props.data.client.displayName : null
          }
          onClose={() => setErasing(null)}
          onDone={() => {
            setErasing(null);
            setMore(null);
            props.reload();
          }}
        />
      )}
    </section>
  );
}

function ContactRow(props: {
  c: ContactView;
  canWrite: boolean;
  canExport: boolean;
  canErase: boolean;
  onEdit: () => void;
  onExport: () => void;
  onErase: () => void;
  /** M7.2: the Owner may allow emails to a stopped address again; Owner and Staff open the email log for it. */
  canAllow: boolean;
  canReadEmails: boolean;
  onAllow: () => void;
  /** M7.4: the legal hold (Owner) and "Log a request" (Owner and Staff). */
  canHold: boolean;
  canLog: boolean;
  onHold: () => void;
  onLog: () => void;
}) {
  const { c } = props;
  const gone = c.anonymisedAt !== null;
  const tools = !gone && (props.canExport || props.canErase || props.canHold || props.canLog);
  return (
    <li className={gone ? "contact contact--gone" : "contact"}>
      <div className="contact__who">
        <p className="contact__name">
          {c.name}
          {c.title && <span className="contact__title">{c.title}</span>}
        </p>
        {gone ? (
          <p className="contact__meta">
            <StatusPill tone="muted" icon="ban">
              Anonymised
            </StatusPill>
            <span className="muted">
              <When ms={c.anonymisedAt} inline />
            </span>
          </p>
        ) : (
          <p className="contact__meta">
            <a href={`mailto:${c.email}`} className="break contact__email">
              {c.email}
            </a>
            {c.phone && <span>{c.phone}</span>}
          </p>
        )}
        {!gone && (
          <div className="contact__flags">
            <ContactFlags
              isPrimary={c.isPrimary}
              isBilling={c.isBilling}
              portalAccess={c.portalAccess}
              canSeeFinance={c.canSeeFinance}
            />
            {/* M7.2 (G3): emails to the address are stopped (a hard bounce, a spam report, or by hand), with the reason and day; else M3.3's bounce flag */}
            {c.suppression ? (
              <span className="contact__stopped">
                <StatusPill tone="danger" icon="ban">
                  {ZQ_UI.stopped}
                </StatusPill>
                <span className="contact__consent muted">
                  {ZQ_UI.stoppedSince(c.suppression.label, formatDate(istDate(c.suppression.at)))}
                </span>
                {props.canReadEmails && (
                  <Link
                    to={`/emails?to=${encodeURIComponent(c.email)}`}
                    className="contact__consent contact__stopped-link"
                  >
                    {ZQ_UI.settingsLink}
                    <span className="visually-hidden">{` (${c.name})`}</span>
                  </Link>
                )}
                {props.canAllow && (
                  <button type="button" className="btn btn--text" onClick={props.onAllow}>
                    {ZQ_UI.allowAgain}
                    <span className="visually-hidden">{ZQ_UI.allowAgainFor(c.name)}</span>
                  </button>
                )}
              </span>
            ) : (
              c.bouncedAt !== null && (
                <StatusPill tone="danger" icon="ban">
                  Email bounced
                </StatusPill>
              )
            )}
            {c.legalHold && (
              <StatusPill tone="warning" icon="lock">
                Legal hold
              </StatusPill>
            )}
            {c.marketingConsent?.granted && (
              <span className="contact__consent muted">Marketing consent given</span>
            )}
          </div>
        )}
      </div>
      {!gone && (props.canWrite || tools) && (
        <div className="contact__actions">
          {props.canWrite && (
            <button type="button" className="btn btn--text" onClick={props.onEdit}>
              <Pencil size={16} />
              Edit<span className="visually-hidden"> {c.name}</span>
            </button>
          )}
          {tools && (
            <MenuButton
              label={`Data tools for ${c.name}`}
              text="Data tools"
              hiddenText={` for ${c.name}`}
              buttonClass="btn btn--text"
              icon={<MoreHorizontal size={16} />}
              items={[
                ...(props.canExport ? [{ label: "Export their data", onSelect: props.onExport }] : []),
                ...(props.canLog ? [{ label: ZR_LEAD.log, onSelect: props.onLog }] : []),
                ...(props.canHold ? [{ label: ZR_HOLD.menuItem, onSelect: props.onHold }] : []),
                ...(props.canErase
                  ? [{ label: "Erase or anonymise", onSelect: props.onErase, tone: "danger" as const }]
                  : []),
              ]}
            />
          )}
        </div>
      )}
    </li>
  );
}

type Form = {
  name: string;
  email: string;
  phone: string;
  title: string;
  isPrimary: boolean;
  isBilling: boolean;
  portalAccess: boolean;
  canSeeFinance: boolean | null;
  marketingConsent: boolean;
};

const formOf = (c: ContactView | null): Form =>
  c
    ? {
        name: c.name,
        email: c.email,
        phone: c.phone ?? "",
        title: c.title ?? "",
        isPrimary: c.isPrimary,
        isBilling: c.isBilling,
        portalAccess: c.portalAccess,
        canSeeFinance: c.canSeeFinance,
        marketingConsent: c.marketingConsent?.granted === true,
      }
    : {
        name: "",
        email: "",
        phone: "",
        title: "",
        isPrimary: false,
        isBilling: false,
        portalAccess: false,
        canSeeFinance: null,
        marketingConsent: false,
      };
const opt = (v: string) => (v.trim() ? v.trim() : null);

/** Only what changed from the contact as loaded (the M3.2 drafts rule). */
export function contactChanges(base: Form, f: Form): Omit<ContactPatch, "expectedUpdatedAt"> {
  const p: Omit<ContactPatch, "expectedUpdatedAt"> = {};
  if (f.name.trim() !== base.name) p.name = f.name.trim();
  if (f.email.trim().toLowerCase() !== base.email) p.email = f.email.trim();
  if (f.phone.trim() !== base.phone) p.phone = opt(f.phone);
  if (f.title.trim() !== base.title) p.title = opt(f.title);
  if (f.isPrimary && !base.isPrimary) p.isPrimary = true;
  if (f.isBilling !== base.isBilling) p.isBilling = f.isBilling;
  if (f.portalAccess !== base.portalAccess) p.portalAccess = f.portalAccess;
  const see = f.canSeeFinance ?? f.isBilling;
  if (see !== base.canSeeFinance) p.canSeeFinance = see;
  if (f.marketingConsent !== base.marketingConsent) p.marketingConsent = f.marketingConsent;
  return p;
}

function ContactDialog(props: {
  clientId: string;
  contact: ContactView | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const open = props.contact !== null;
  const existing = props.contact === "new" ? null : props.contact;
  const [f, setF] = useState<Form>(formOf(existing));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<ContactView | "new" | null>(null);
  if (props.contact !== shown) {
    setShown(props.contact);
    setF(formOf(existing));
    setErrors({});
    setFailure(null);
    setStale(false);
  }
  const set = (patch: Partial<Form>) => {
    setF((x) => ({ ...x, ...patch }));
    setFailure(null);
  };
  const base = formOf(existing);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!f.name.trim()) errs["ct-name"] = "Enter the contact's name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
      errs["ct-email"] = "Enter an email address, like name@example.com.";
    setErrors(errs);
    const firstErr = Object.keys(errs)[0];
    if (firstErr) {
      document.getElementById(firstErr)?.focus();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      if (existing) {
        const patch = contactChanges(base, f);
        const r = await api.updateContact(existing.id, { ...patch, expectedUpdatedAt: existing.updatedAt });
        toast("success", r.changed ? "Contact saved." : "No change: that's already saved.");
      } else {
        const body: ContactInput = {
          name: f.name.trim(),
          email: f.email.trim(),
          phone: opt(f.phone),
          title: opt(f.title),
          ...(f.isPrimary ? { isPrimary: true as const } : {}),
          isBilling: f.isBilling,
          portalAccess: f.portalAccess,
          canSeeFinance: f.canSeeFinance ?? f.isBilling,
          marketingConsent: f.marketingConsent,
        };
        await api.addContact(props.clientId, body);
        toast("success", "Contact added.");
      }
      props.onSaved();
    } catch (err) {
      if (err instanceof RequestError && err.code === "email_in_use") {
        setErrors({ "ct-email": sentence(err.message) });
        document.getElementById("ct-email")?.focus();
      } else if (err instanceof RequestError && err.code === "stale_version") setStale(true);
      else setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={existing ? `Edit ${existing.name}` : "Add contact"}
      onClose={props.onClose}
      busy={busy}
    >
      <form onSubmit={submit} noValidate>
        <div className="dialog__body contact-form">
          {stale && <StaleNotice title="Someone else changed this contact." onReload={props.onSaved} />}
          {failure && <Notice tone="error">{failure}</Notice>}
          <FormField id="ct-name" label="Name" error={errors["ct-name"]}>
            {(a) => (
              <input
                {...a}
                autoComplete="off"
                maxLength={100}
                value={f.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            )}
          </FormField>
          <FormField id="ct-email" label="Email" error={errors["ct-email"]}>
            {(a) => (
              <input
                {...a}
                type="email"
                inputMode="email"
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="none"
                value={f.email}
                onChange={(e) => {
                  set({ email: e.target.value });
                  setErrors((x) => ({ ...x, "ct-email": "" }));
                }}
              />
            )}
          </FormField>
          <div className="form-grid">
            <FormField id="ct-phone" label="Phone" optional>
              {(a) => (
                <input
                  {...a}
                  type="tel"
                  autoComplete="off"
                  maxLength={40}
                  value={f.phone}
                  onChange={(e) => set({ phone: e.target.value })}
                />
              )}
            </FormField>
            <FormField id="ct-title" label="Role or title" optional>
              {(a) => (
                <input
                  {...a}
                  autoComplete="off"
                  maxLength={80}
                  value={f.title}
                  onChange={(e) => set({ title: e.target.value })}
                />
              )}
            </FormField>
          </div>
          {existing?.isPrimary ? (
            <p className="hint contact-form__primary">
              <StatusPill tone="info" icon="flag">
                Primary
              </StatusPill>
              Make another contact primary to change this.
            </p>
          ) : (
            <label className="check">
              <input
                type="checkbox"
                checked={f.isPrimary}
                onChange={(e) => set({ isPrimary: e.target.checked })}
              />
              Make this the primary contact
            </label>
          )}
          <ContactSwitches
            prefix="ct"
            isBilling={f.isBilling}
            portalAccess={f.portalAccess}
            canSeeFinance={f.canSeeFinance ?? f.isBilling}
            marketingConsent={f.marketingConsent}
            onChange={(patch) => set(patch)}
          />
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || stale}
            aria-busy={busy || undefined}
          >
            {busy ? "Saving…" : existing ? "Save contact" : "Add contact"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
