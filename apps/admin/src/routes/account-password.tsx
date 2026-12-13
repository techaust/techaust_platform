// S-M2 (Your account › Password; ADM-AUTH-04, ADM-AUTH-08; Tier A staff auth): a member changes their own password. The browser checks first (the current
// password typed; the new one's rules, the invite's: length, strength, breach; the two entries the same), with the focus on the first field that needs
// fixing; then Argon2id runs in the Web Worker (only client hashes leave the browser: lib/password-change.ts), and the request asks for a fresh code through
// the shared step-up dialog. A wrong current password, the same password and the lock are the server's answers, shown where they belong. On success the
// fields are cleared (the texts are never kept), the line says the other devices were signed out, and the sessions list reloads. Words: 07-ZW S19–S29.
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { api, hashPassword } from "../api.ts";
import { ErrorSummary, FormField } from "../components/form.tsx";
import { StrengthMeter, useStrength } from "../components/strength-meter.tsx";
import { Notice } from "../components/ui.tsx";
import { PASSWORD_COPY } from "../lib/copy-zw.ts";
import {
  firstInvalid,
  newPasswordSalt,
  PASSWORD_FIELDS,
  type PasswordErrors,
  type PasswordField,
  type PasswordForm,
  passwordChangeBody,
  passwordFormErrors,
  passwordRefusal,
} from "../lib/password-change.ts";
import { evaluatePassword, MIN_LENGTH, personalWords, preloadStrength } from "../lib/password-policy.ts";

const EMPTY: PasswordForm = { current: "", next: "", confirm: "" };

/** The invite's hint under a new password (approved with M1.5's enrolment). */
const NEXT_HINT = `At least ${MIN_LENGTH} characters. A short sentence of unrelated words works well.`;

export function PasswordSection(props: { name: string; email: string; onChanged: () => void }) {
  const base = useId();
  const id = (k: PasswordField) => `${base}-${k}`;
  const [form, setForm] = useState<PasswordForm>(EMPTY);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [submits, setSubmits] = useState(0);
  const [phase, setPhase] = useState<"idle" | "checking" | "changing">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const busy = phase !== "idle";
  const running = useRef(false);
  const strength = useStrength(form.next, personalWords(props.name, props.email));
  const said = useRef<HTMLDivElement>(null);
  const [sayKey, setSayKey] = useState(0);
  // The form's own line (a refusal, or the success) takes the focus once drawn: the pressed button was busy, and the person hears the outcome.
  useEffect(() => {
    if (sayKey > 0) said.current?.focus();
  }, [sayKey]);

  const set = (k: PasswordField, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDone(false);
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function show(e: PasswordErrors) {
    setErrors(e);
    const n = PASSWORD_FIELDS.filter((k) => e[k]).length;
    // two or more: the summary takes the focus and links to each; one: its field does
    if (n > 1) setSubmits((s) => s + 1);
    else {
      const first = firstInvalid(e);
      if (first) document.getElementById(id(first))?.focus();
    }
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (running.current) return;
    running.current = true;
    setFailure(null);
    setDone(false);
    try {
      setPhase("checking");
      // an empty or short new password is the length rule's own line (no dictionary is loaded for it)
      const verdict = await evaluatePassword(form.next, personalWords(props.name, props.email));
      const found = passwordFormErrors(form, verdict.ok ? null : (verdict.problems[0] ?? null));
      if (firstInvalid(found)) {
        show(found);
        return;
      }
      setErrors({});
      setPhase("changing");
      const stored = await api.passwordParams();
      const body = await passwordChangeBody({ current: form.current, next: form.next }, stored, {
        hash: (password, salt, params) => hashPassword({ password, salt, params }).then((r) => r.hash),
        salt: () => newPasswordSalt(),
      });
      await api.changePassword(body);
      setForm(EMPTY);
      setDone(true);
      setSayKey((n) => n + 1);
      props.onChanged();
    } catch (e) {
      const r = passwordRefusal(e);
      if (!r) return;
      if (r.field) {
        if (r.field === "current") setForm((f) => ({ ...f, current: "" }));
        show({ [r.field]: r.text });
      } else {
        setFailure(r.text);
        setSayKey((n) => n + 1);
      }
    } finally {
      running.current = false;
      setPhase("idle");
    }
  }

  const summary = PASSWORD_FIELDS.filter((k) => errors[k]).map((k) => ({
    id: id(k),
    text: errors[k] as string,
  }));
  const field = (
    k: PasswordField,
    label: string,
    autoComplete: string,
    extra?: { hint?: string; meter?: boolean },
  ) => (
    <FormField id={id(k)} label={label} hint={extra?.hint} error={errors[k]}>
      {(a) => (
        <>
          <input
            {...a}
            type="password"
            autoComplete={autoComplete}
            spellCheck={false}
            autoCapitalize="none"
            value={form[k]}
            onChange={(e) => {
              // admin-10 F4: the new password's dictionaries load on its first keystroke, not on focus
              if (k === "next" && e.target.value) preloadStrength();
              set(k, e.target.value);
            }}
            readOnly={busy}
          />
          {extra?.meter && <StrengthMeter password={form.next} strength={strength} />}
        </>
      )}
    </FormField>
  );

  return (
    <section className="section" aria-labelledby={`${base}-h`}>
      <div className="section__head">
        <h2 id={`${base}-h`}>{PASSWORD_COPY.heading}</h2>
        <p className="hint">{PASSWORD_COPY.intro}</p>
      </div>
      <form className="pw-change" onSubmit={submit} noValidate>
        <ErrorSummary errors={summary.length > 1 ? summary : []} focusKey={submits} />
        {failure && (
          <Notice tone="error" ref={said}>
            {failure}
          </Notice>
        )}
        {done && (
          <Notice tone="success" ref={said}>
            {PASSWORD_COPY.changed}
          </Notice>
        )}
        {field("current", PASSWORD_COPY.current, "current-password")}
        {field("next", PASSWORD_COPY.next, "new-password", { hint: NEXT_HINT, meter: true })}
        {field("confirm", PASSWORD_COPY.confirm, "new-password")}
        <div className="pw-change__actions">
          <button
            type="submit"
            className="btn btn--primary"
            aria-disabled={busy || undefined}
            aria-busy={busy || undefined}
          >
            {busy ? PASSWORD_COPY.busy : PASSWORD_COPY.button}
          </button>
        </div>
      </form>
    </section>
  );
}
