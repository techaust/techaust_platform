// Sign in [ADM-AUTH-01, -02, -04, -06]: email and password (hashed in the browser), then the authenticator code,
// or a recovery code instead. One generic error for every wrong answer (no hint which part was wrong); a lockout
// message after too many attempts.
// M2.4b: after 3 wrong attempts the server asks for the Turnstile check (401 `turnstile_required`). The check then
// appears above the button with the 07-G line, and stays for every later attempt on this page: each attempt takes the
// widget's current token once, and the widget is reset after every attempt that didn't succeed (tokens are single
// use). The password's client hash is reused from memory (lib/password-sign-in.ts), never hashed twice or stored.
import type { TurnstileWidget } from "@techaust/auth/client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api, errorText, hashPassword, RequestError } from "../api.ts";
import { TurnstileBox } from "../components/turnstile.tsx";
import { Card, CodeField, Field, Notice } from "../components/ui.tsx";
import { type SignInMissing, signInMissing } from "../lib/copy-zw.ts";
import { codeStepRefusal, passwordSignIn } from "../lib/password-sign-in.ts";
import { useSession } from "../session.tsx";

type Step = "password" | "code" | "recovery";

/** 07-G §3 (owner-approved, M2.4b): the line with the Turnstile check. */
const CHECK_LINE = "To keep your account safe, please complete the check below, then sign in again.";

const HEADINGS: Record<Step, string> = {
  password: "Sign in",
  code: "Enter your code",
  recovery: "Use a recovery code",
};

/** `onPasswordAccepted`: the password was right and the code step starts (main.tsx fetches the signed-in screens' code meanwhile; admin-10 F2). */
export function SignIn({ onPasswordAccepted }: { onPasswordAccepted?: () => void } = {}) {
  const { signedIn, endedNote } = useSession();
  const [step, setStep] = useState<Step>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; locked: boolean } | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  // Focus goes to the one field of each step (its label and hint are read out); the email on arrival and after "Start again".
  // The Turnstile check: off until the server asks for it, then on for the rest of this page. `nudge` re-announces
  // the line when an attempt had no token to send.
  const [check, setCheck] = useState(false);
  const [nudge, setNudge] = useState(0);
  const widget = useRef<TurnstileWidget | null>(null);
  const [signIn] = useState(() => passwordSignIn({ salt: api.salt, hash: hashPassword, login: api.login }));

  // admin-10 L3 (WCAG 2.4.3): a refusal takes the focus once it is drawn, so it is read and the next Tab goes on from it
  const errorBox = useRef<HTMLDivElement>(null);
  const [errorSaid, setErrorSaid] = useState(0);
  useEffect(() => {
    if (errorSaid > 0) errorBox.current?.focus();
  }, [errorSaid]);
  const fail = (err: unknown) => {
    setError({ text: errorText(err), locked: err instanceof RequestError && err.code === "locked" });
    setErrorSaid((n) => n + 1);
  };

  /** M7.5 (L34): the code and recovery steps' refusals; a spent sign-in (`challenge_used`) goes back to the password step with its line. */
  function failCode(err: unknown) {
    const r = codeStepRefusal(err);
    if (!r.restart) return fail(err);
    startAgain();
    setError({ text: r.text, locked: false });
    setErrorSaid((n) => n + 1);
  }

  function go(next: Step) {
    setError(null);
    setFieldError(null);
    setCode("");
    setRecovery("");
    setStep(next);
  }

  function startAgain() {
    setChallenge(null);
    setPassword("");
    signIn.forget();
    go("password");
  }

  const [missing, setMissing] = useState<SignInMissing>({});
  const [missingKey, setMissingKey] = useState(0);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    // admin-10 L4 (07-ZW S15): the app's own field errors for an empty field (the form is noValidate), the first one focused
    const missing = signInMissing(email, password);
    setMissing(missing);
    const first = missing.email ? "email" : missing.password ? "password" : null;
    if (first) {
      setMissingKey((n) => n + 1);
      document.getElementById(first)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let token: string | undefined;
      if (check) {
        token = (await widget.current?.token()) ?? "";
        if (!token) {
          // No token in time (the check is still running or failed): nothing is sent; the line says what to do.
          widget.current?.reset();
          setNudge((n) => n + 1);
          return;
        }
      }
      const r = await signIn.attempt(email, password, token);
      if (r.kind === "challenge") {
        setChallenge(r.challenge);
        setPassword("");
        setShow(false);
        go("code");
        onPasswordAccepted?.();
        return;
      }
      if (check) widget.current?.reset();
      if (r.kind === "check_required") {
        setCheck(true);
        setNudge((n) => n + 1);
      } else fail(r.error);
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    if (code.length !== 6) {
      setFieldError("Enter the 6 digits from your authenticator app.");
      // admin-10 D12: the field with the error takes the focus, so its line is read
      document.getElementById("code")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setFieldError(null);
    try {
      signedIn((await api.totp(challenge, code)).user);
    } catch (err) {
      failCode(err);
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  async function submitRecovery(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    if (recovery.replace(/[\s-]/g, "").length !== 16) {
      setFieldError("A recovery code has 16 letters and numbers, like ABCD-EFGH-JKLM-NPQR.");
      document.getElementById("recovery-code")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setFieldError(null);
    try {
      signedIn((await api.recovery(challenge, recovery.trim())).user);
    } catch (err) {
      failCode(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={HEADINGS[step]}>
      {endedNote && step === "password" && !error && <Notice tone="info">{endedNote}</Notice>}
      {error && (
        <Notice tone="error" ref={errorBox}>
          {error.text}
          {error.locked && (
            <span className="notice__more">
              This protects the account from guessing. If it wasn't you, tell the owner.
            </span>
          )}
        </Notice>
      )}

      {step === "password" && (
        <form onSubmit={submitPassword} noValidate>
          <Field
            id="email"
            label="Email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(v) => {
              signIn.forget();
              setEmail(v);
              if (missing.email && v.trim()) setMissing((m) => ({ ...m, email: undefined }));
            }}
            error={missing.email}
            errorKey={missingKey}
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            // admin-10 L19: the sign-in starts in its first field (and again after "Start again")
            autoFocus
          />
          <Field
            id="password"
            label="Password"
            type={show ? "text" : "password"}
            value={password}
            onChange={(v) => {
              signIn.forget();
              setPassword(v);
              if (missing.password && v) setMissing((m) => ({ ...m, password: undefined }));
            }}
            error={missing.password}
            errorKey={missingKey}
            autoComplete="current-password"
            spellCheck={false}
            autoCapitalize="none"
            className="field--password"
            addon={
              <button
                type="button"
                className="reveal"
                aria-controls="password"
                onClick={() => setShow((v) => !v)}
              >
                {show ? "Hide" : "Show"}
                <span className="visually-hidden"> password</span>
              </button>
            }
          />
          {check && (
            <div className="bot-check">
              <Notice tone="info" key={nudge}>
                {CHECK_LINE}
              </Notice>
              <TurnstileBox action="admin_login" widgetRef={widget} />
            </div>
          )}
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {busy ? "Checking…" : "Continue"}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={submitCode} noValidate>
          <p className="signing-in-as">
            Signing in as <strong>{email}</strong>
          </p>
          <CodeField
            id="code"
            label="Authenticator code"
            hint="The 6-digit code from your authenticator app."
            value={code}
            onChange={setCode}
            error={fieldError}
            autoFocus
          />
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
          <div className="alt-actions">
            <button type="button" className="btn btn--text" onClick={() => go("recovery")}>
              Use a recovery code
            </button>
            <button type="button" className="btn btn--text" onClick={startAgain}>
              Start again
            </button>
          </div>
        </form>
      )}

      {step === "recovery" && (
        <form onSubmit={submitRecovery} noValidate>
          <p className="signing-in-as">
            Signing in as <strong>{email}</strong>
          </p>
          <Field
            id="recovery-code"
            label="Recovery code"
            hint="One of the codes you saved when you set up your account. Each code works once."
            value={recovery}
            onChange={setRecovery}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="characters"
            error={fieldError}
            autoFocus
            className="field--mono"
            maxLength={40}
          />
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
          <div className="alt-actions">
            <button type="button" className="btn btn--text" onClick={() => go("code")}>
              Use your authenticator app
            </button>
            <button type="button" className="btn btn--text" onClick={startAgain}>
              Start again
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}
