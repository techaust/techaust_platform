// Profile (M7.1; POR-09, POR-10, POR-11; run file G.6, Q1 A, L8, L15): the contact's own details (name and phone saved here, Q1 A; the email is how they
// sign in, so a change of it is a request), the organisation's people with portal access (names and titles only; Settled by the lead on the safest reading,
// 2026-11-05 (08-C RB-45): name and title serve the purpose, never an email, phone or id), and the contact's own requests with a "New request" dialog (the
// five kinds, one channel per DPDP s.11 to s.13 right; Researched 2026-10-29, 08-C RB-36; RB-13 for the reply within a month). A stale save says so (C17)
// and offers to reload. Words: copy-zp.ts C16 to C24 and G2 to G5 (07-ZP, approved), 07-ZX X5 to X10 and X26.
import { NEW_KIND_LABELS, PORTAL_REQUEST_COPY } from "@techaust/core/copy-zr";
import { REQUEST_KINDS } from "@techaust/core/dsr";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { type Profile, type ProfileMe, portalApi, RequestError, type RequestItem } from "../../api.ts";
import { Modal } from "../../components/dialog.tsx";
import {
  Alert,
  Archive,
  CheckCircle,
  Clock,
  MessageSquare,
  Plus,
  Users,
  XCircle,
} from "../../components/icons.tsx";
import { LoadProblemScreen } from "../../components/load-problem.tsx";
import { PageTitle } from "../../components/shell/portal-shell.tsx";
import { FieldError, Notice } from "../../components/ui.tsx";
import { COPY } from "../../copy.ts";
import { GAP, ZP } from "../../copy-zp.ts";
import { ZX_COPY } from "../../copy-zx.ts";
import {
  DETAILS_MAX,
  DETAILS_REQUIRED,
  istDayText,
  profileRefusal,
  requestRefusal,
  requestState,
} from "../../lib/m71.ts";
import { problemText } from "../../lib/problem.ts";
import { useMe } from "../../session.tsx";
import { MoreButton, ScreenSkeleton } from "../home.tsx";
import { EmptyLine } from "./shared.tsx";
import "./m71.css";
import { BusyButton } from "../../components/busy-button.tsx";

// P-C21: the kinds are core's own list (`REQUEST_KINDS` of `@techaust/core/dsr`: M7.1's five, then the two 07-A §6 promises); the labels stay here
// (07-ZP, and 07-ZR C5 and C6), and m71-kinds.test.ts proves every core kind has one.
const KINDS = REQUEST_KINDS;
export const kindLabel = (k: string): string =>
  ZP.kinds[k] ?? (NEW_KIND_LABELS as Record<string, string>)[k] ?? k;

/** `/profile`. */
export function ProfileRoute() {
  const me = useMe();
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      setData(await portalApi.profile());
    } catch (e) {
      if (!(e instanceof RequestError && e.status === 401)) setError(e);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <LoadProblemScreen title={ZP.profileTitle} error={error} onRetry={load} />;
  if (!data) return <ScreenSkeleton label={COPY.loading} />;
  return (
    <ProfileScreen
      data={data}
      organisation={data.organisation ?? me.organisation.displayName}
      onReload={load}
    />
  );
}

export function ProfileScreen(props: { data: Profile; organisation: string; onReload: () => void }) {
  return (
    <div className="screen m71-profile">
      <header className="screen__head">
        <PageTitle text={ZP.profileTitle} className="screen__title">
          {ZP.profileTitle}
        </PageTitle>
      </header>
      <div className="m71-profile__grid">
        {props.data.me && <DetailsForm me={props.data.me} onReload={props.onReload} />}
        <Colleagues organisation={props.organisation} people={props.data.colleagues} />
      </div>
      <Requests first={props.data.requests} next={props.data.requestsNext} />
    </div>
  );
}

// ---- Your details ---------------------------------------------------------------------------------------------------------------------------------------

function DetailsForm(props: { me: ProfileMe; onReload: () => void }) {
  const id = useId();
  const [me, setMe] = useState(props.me);
  const [name, setName] = useState(props.me.name);
  const [phone, setPhone] = useState(props.me.phone ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ text: string; stale: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const changed = name.trim() !== me.name || (phone.trim() || null) !== (me.phone ?? null);

  async function save() {
    setSaved(false);
    setFailure(null);
    if (name.trim() === "") {
      setNameError(GAP.nameMissing);
      nameRef.current?.focus();
      return;
    }
    setNameError(null);
    setBusy(true);
    try {
      const r = await portalApi.saveProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        expectedUpdatedAt: me.updatedAt,
      });
      setMe(r.me);
      setName(r.me.name);
      setPhone(r.me.phone ?? "");
      setSaved(true);
    } catch (e) {
      setFailure({ text: profileRefusal(e), stale: e instanceof RequestError && e.code === "stale_version" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="m71-panel" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="block__title">
        {ZP.yourDetails}
      </h2>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p className="form-intro">{ZX_COPY.formIntro}</p>
        <div className="field">
          <label htmlFor={`${id}-name`}>{ZP.name}</label>
          <input
            id={`${id}-name`}
            ref={nameRef}
            value={name}
            maxLength={100}
            autoComplete="name"
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
              if (e.target.value.trim()) setNameError(null);
            }}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? `${id}-name-error` : undefined}
          />
          {nameError && <FieldError id={`${id}-name-error`}>{nameError}</FieldError>}
        </div>
        <div className="field">
          <label htmlFor={`${id}-phone`}>{ZP.phone}</label>
          <input
            id={`${id}-phone`}
            type="tel"
            value={phone}
            maxLength={40}
            autoComplete="tel"
            inputMode="tel"
            onChange={(e) => {
              setPhone(e.target.value);
              setSaved(false);
            }}
          />
        </div>
        {/* The email is how they sign in: shown, never a field (the server refuses it in a save). */}
        <div className="field m71-readonly">
          <dl className="m71-readonly__pair">
            <dt className="m71-readonly__label">{ZP.email}</dt>
            <dd className="m71-readonly__value break">{me.email}</dd>
          </dl>
          <p className="hint">{ZP.emailHint}</p>
        </div>
        {failure && (
          <Notice
            tone="error"
            more={
              failure.stale ? (
                <button type="button" className="btn btn--secondary" onClick={props.onReload}>
                  {COPY.reload}
                </button>
              ) : undefined
            }
          >
            {failure.text}
          </Notice>
        )}
        <div className="m71-actions">
          <BusyButton
            type="submit"
            className="btn btn--primary"
            busy={busy}
            held={!changed}
            aria-describedby={!changed && !saved ? `${id}-save-hint` : undefined}
          >
            {ZP.save}
          </BusyButton>
          <span className="m71-saved" role="status">
            {saved ? ZP.saved : ""}
          </span>
        </div>
        {/* X10 (P-V23): why Save is held, while nothing has changed (after a save, "Saved." says it instead) */}
        {!changed && !saved && (
          <p className="hint m71-save-hint" id={`${id}-save-hint`}>
            {ZX_COPY.saveHint}
          </p>
        )}
      </form>
    </section>
  );
}

// ---- Colleagues -----------------------------------------------------------------------------------------------------------------------------------------

function Colleagues(props: { organisation: string; people: Profile["colleagues"] }) {
  const id = useId();
  return (
    <section className="m71-panel" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="block__title m71-ititle">
        <Users size={20} />
        <span>{ZP.colleaguesTitle(props.organisation)}</span>
      </h2>
      <ul className="m71-people">
        {props.people.map((p, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the list carries names only (L15, no ids); its order is the server's and never changes here
          <li key={i} className="m71-person">
            <span className="m71-person__name">
              {p.name}
              {p.you && <span className="m71-person__you"> {ZP.you}</span>}
            </span>
            {p.title && <span className="m71-person__title">{p.title}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Requests -------------------------------------------------------------------------------------------------------------------------------------------

/**
 * P-C16: the sent notice takes focus when it appears, on the next frame (the dialog closing in the same change still holds the page inert); the dialog
 * then leaves that focus where it is.
 */
const focusOnShow = (el: HTMLElement | null) => {
  if (el) requestAnimationFrame(() => el.focus());
};

function Requests(props: { first: RequestItem[]; next: string | null }) {
  const id = useId();
  const [items, setItems] = useState(props.first);
  const [next, setNext] = useState(props.next);
  const [busy, setBusy] = useState(false);
  const [moreProblem, setMoreProblem] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // P-C15: while the request is being sent, Escape doesn't close the dialog.
  const [requestBusy, setRequestBusy] = useState(false);
  const closeRequest = () => {
    setOpen(false);
    setRequestBusy(false);
  };
  /** X7: the notice after a request is sent, with its reply date when it has one (07-ZR C1). */
  const [sent, setSent] = useState<string | null>(null);
  async function more() {
    if (!next) return;
    setBusy(true);
    setMoreProblem(null);
    try {
      const r = await portalApi.profile(next);
      setItems((was) => [...was, ...r.requests.filter((x) => !was.some((w) => w.id === x.id))]);
      setNext(r.requestsNext);
    } catch (e) {
      setMoreProblem(problemText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="block m71-requests" aria-labelledby={`${id}-h`}>
      <div className="m71-requests__head">
        <h2 id={`${id}-h`} className="block__title">
          <MessageSquare size={20} />
          {ZP.requestsTitle}
        </h2>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            setSent(null);
            setOpen(true);
          }}
        >
          <Plus size={20} />
          {ZP.newRequest}
        </button>
      </div>
      {sent && (
        <div ref={focusOnShow} tabIndex={-1} className="m71-sent">
          <Notice tone="success">{sent}</Notice>
        </div>
      )}
      {items.length === 0 ? (
        <EmptyLine icon={<MessageSquare size={24} />}>{GAP.requestsEmpty}</EmptyLine>
      ) : (
        <ul className="m71-reqs">
          {items.map((r) => (
            <RequestRow key={r.id} r={r} />
          ))}
        </ul>
      )}
      {next && <MoreButton onMore={more} busy={busy} />}
      {moreProblem && (
        <p className="more__problem" role="status">
          <Alert size={16} />
          <span>{moreProblem}</span>
        </p>
      )}
      <Modal open={open} title={ZP.newRequest} onClose={closeRequest} busy={requestBusy}>
        {open && (
          <RequestForm
            onBusy={setRequestBusy}
            onCancel={closeRequest}
            onSent={(r) => {
              setItems((was) => [r, ...was]);
              closeRequest();
              setSent(
                typeof r.replyBy === "number"
                  ? ZX_COPY.requestSentBy(istDayText(r.replyBy))
                  : ZX_COPY.requestSent,
              );
            }}
          />
        )}
      </Modal>
    </section>
  );
}

/** P-V22 (docs/06 §5.5): a request's state carries an icon as well as its words: open waits (a clock), closed done, declined or just closed. */
function RequestIcon(props: { open: boolean; outcome: string | null }) {
  if (props.open) return <Clock size={16} />;
  if (props.outcome === "done") return <CheckCircle size={16} />;
  if (props.outcome === "declined") return <XCircle size={16} />;
  return <Archive size={16} />;
}

function RequestRow({ r }: { r: RequestItem }) {
  const s = requestState(r);
  return (
    <li className="m71-req">
      <div className="m71-req__main">
        <h3 className="m71-req__kind">{kindLabel(r.kind)}</h3>
        {r.details && <p className="m71-req__details">{r.details}</p>}
      </div>
      <div className="m71-req__state">
        <span className={`spill ${s.open ? "spill--info" : "spill--muted"}`}>
          <RequestIcon open={s.open} outcome={r.outcome} />
          {s.text}
        </span>
        {s.outcome && <span className="m71-req__outcome">{s.outcome}</span>}
        {/* the day it was sent, while it is open (a closed one says its closing day instead) */}
        {s.open && <span className="m71-req__when">{istDayText(r.createdAt)}</span>}
        {/* M7.4 (E, C1): the day we reply by, in IST, while it is open (07-ZR C1, the owner's line) */}
        {s.open && typeof r.replyBy === "number" && (
          <span className="m71-req__reply">{PORTAL_REQUEST_COPY.replyBy(istDayText(r.replyBy))}</span>
        )}
      </div>
    </li>
  );
}

function RequestForm(props: {
  onCancel: () => void;
  onSent: (r: RequestItem) => void;
  onBusy: (busy: boolean) => void;
}) {
  const id = useId();
  const [kind, setKind] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [errors, setErrors] = useState<{ kind?: string; details?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // P-C15: the dialog learns of the request in the same change as the button (never an effect later), so an Escape pressed straight after Send waits
  const hold = (v: boolean) => {
    setBusy(v);
    props.onBusy(v);
  };
  const firstRadio = useRef<HTMLInputElement>(null);
  const detailsRef = useRef<HTMLTextAreaElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);

  async function send() {
    setFailure(null);
    const e: { kind?: string; details?: string } = {};
    const text = details.trim();
    if (!kind) e.kind = GAP.kindMissing;
    if (kind && DETAILS_REQUIRED.has(kind) && text === "") e.details = GAP.detailsMissing;
    if (text.length > DETAILS_MAX) e.details = GAP.detailsTooLong;
    setErrors(e);
    if (e.kind) {
      firstRadio.current?.focus();
      return;
    }
    if (e.details) {
      detailsRef.current?.focus();
      return;
    }
    hold(true);
    try {
      const r = await portalApi.request(kind as string, text || null);
      props.onSent(r.request);
    } catch (err) {
      hold(false);
      setFailure(requestRefusal(err, { kind: kind as string, details: text || null }));
      requestAnimationFrame(() => failureRef.current?.focus());
    }
  }

  const describe = [errors.details ? `${id}-details-error` : null, `${id}-details-hint`]
    .filter(Boolean)
    .join(" ");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className="dialog__body m71-reqform">
        <p className="form-intro">{ZX_COPY.formIntro}</p>
        <fieldset className="radios" aria-describedby={errors.kind ? `${id}-kind-error` : undefined}>
          <legend>{ZX_COPY.requestQuestion}</legend>
          {KINDS.map((k, i) => (
            <label key={k} className="radio">
              <input
                ref={i === 0 ? firstRadio : undefined}
                type="radio"
                name={`${id}-kind`}
                checked={kind === k}
                onChange={() => {
                  setKind(k);
                  setErrors((x) => (x.details ? { details: x.details } : {}));
                }}
              />
              <span>{kindLabel(k)}</span>
            </label>
          ))}
          {errors.kind && <FieldError id={`${id}-kind-error`}>{errors.kind}</FieldError>}
        </fieldset>
        {kind === "data_erasure" && (
          <p className="m71-reqform__kept" role="note">
            {ZP.erasureKept}
          </p>
        )}
        <div className="field">
          {/* X6: optional for a kind whose details aren't needed (until a kind is chosen, the plain label) */}
          <label htmlFor={`${id}-details`}>
            {kind !== null && !DETAILS_REQUIRED.has(kind) ? ZX_COPY.detailsOptional : ZP.details}
          </label>
          <p className="hint" id={`${id}-details-hint`}>
            {ZP.detailsHint}
          </p>
          <textarea
            id={`${id}-details`}
            ref={detailsRef}
            rows={5}
            value={details}
            onChange={(e) => {
              setDetails(e.target.value);
              if (errors.details) setErrors((x) => (x.kind ? { kind: x.kind } : {}));
            }}
            aria-invalid={errors.details ? true : undefined}
            aria-describedby={describe}
          />
          {errors.details && <FieldError id={`${id}-details-error`}>{errors.details}</FieldError>}
        </div>
      </div>
      {failure && (
        <div ref={failureRef} tabIndex={-1} className="pay-failure">
          <Notice tone="error">{failure}</Notice>
        </div>
      )}
      <div className="dialog__actions">
        <button type="button" className="btn btn--secondary" onClick={props.onCancel} disabled={busy}>
          {ZP.cancel}
        </button>
        <BusyButton type="submit" className="btn btn--primary" busy={busy}>
          {ZP.send}
        </BusyButton>
      </div>
    </form>
  );
}
