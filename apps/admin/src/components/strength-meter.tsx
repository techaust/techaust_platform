// The new-password strength meter (the invite's, M1.5; shared with Your account › Password, S-M2): four segments and the words beside them (colour is
// never the only signal), re-scored a moment after typing stops once the dictionaries have loaded (they load lazily, on the field's first keystroke; admin-10 F4).
import { useEffect, useState } from "react";
import {
  MIN_LENGTH,
  MIN_SCORE,
  passwordLength,
  STRENGTH_LABELS,
  type Strength,
  zxcvbnStrength,
} from "../lib/password-policy.ts";

/** The strength of `password` scored against the person's own words (`inputs`), or null while it is scored. */
export function useStrength(password: string, inputs: string[]): Strength | null {
  const [strength, setStrength] = useState<Strength | null>(null);
  const inputsKey = inputs.join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: inputsKey stands for inputs
  useEffect(() => {
    if (!password) {
      setStrength(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      zxcvbnStrength(password, inputs).then(
        (s) => live && setStrength(s),
        () => live && setStrength(null),
      );
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [password, inputsKey]);
  return strength;
}

export function StrengthMeter({ password, strength }: { password: string; strength: Strength | null }) {
  if (!password) return null;
  const length = passwordLength(password);
  const short = length < MIN_LENGTH;
  const score = strength?.score ?? null;
  const level = score === null ? 0 : score;
  const good = !short && score !== null && score >= MIN_SCORE;
  return (
    <div className="meter" data-good={good || undefined}>
      <div className="meter__bar" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={
              score !== null && i <= Math.max(level, 1) ? `meter__seg meter__seg--${level}` : "meter__seg"
            }
          />
        ))}
      </div>
      <p className="meter__text" aria-live="polite">
        {short
          ? `${length} of ${MIN_LENGTH} characters`
          : score === null
            ? "Checking strength…"
            : `Strength: ${STRENGTH_LABELS[score]}${score < MIN_SCORE ? " (needs to be Good or Strong)" : ""}`}
      </p>
    </div>
  );
}
