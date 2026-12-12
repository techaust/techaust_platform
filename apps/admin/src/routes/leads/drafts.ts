// What a person has typed on a lead's page and not saved yet: the note, an open contact edit and a changed pipeline
// form. The page reloads the lead after every save, stage move, reply or conversion; these drafts live above that
// reload, so a stage move or a pipeline save never wipes a half-written note or an open contact edit (review
// finding 4).
//
// Each contact or pipeline draft keeps the values it was started from (its base). A save sends only the fields whose
// value differs from that base, so a field the person didn't touch is never sent back over someone else's change
// (re-check R1). When the lead is loaded again, `rebase` moves every untouched field to the stored value; if a field
// the person changed was also changed in the store by someone else, only that field's edit is dropped (it shows the
// stored value; the person's other edits stay) and the page shows the owner's "Someone else changed this lead while you
// were editing it." notice (re-check 2). The note has no base and always survives: adding a note never conflicts.
// FX-3 fix round 2 (B): a manual lead's open quote-answers edit is a draft here too, so it survives every reload (a convert
// answered "Stay" included). Its three answers go together (a budget band belongs to its currency), so someone else's change to
// any of them, while the person changed one, drops the whole edit to the stored answers (`rebaseAnswers`), with the same notice.
import type { LeadPatch } from "../../api.ts";
import { dateToMs } from "../../lib/lead-dates.ts";
import type { Answers } from "./answers.tsx";

export type Follow = { ownerId: string; date: string; note: string };
export type Contact = { name: string; email: string; phone: string; company: string; country: string };

/** A form's draft: what it was started from and what it holds now. */
export type Draft<T> = { base: T; value: T };

export type Drafts = {
  note: string;
  /** The contact form while it is open; null when the contact is shown read-only. */
  contact: Draft<Contact> | null;
  /** The pipeline form once it has been touched; null means it shows what is stored. */
  follow: Draft<Follow> | null;
  /** A manual lead's quote answers while their edit is open on the Enquiry panel; null when shown read-only. */
  answers: Draft<Answers> | null;
  /** A reload found someone else's change in a field a draft held; that field's edit was dropped. Cleared by the
   *  person's own next save or cancel of that form, or by "Reload the latest". */
  conflict: { contact: boolean; follow: boolean; answers: boolean };
};

/** True while any form's notice should show. */
export const hasConflict = (d: Drafts): boolean =>
  d.conflict.contact || d.conflict.follow || d.conflict.answers;

export type DraftAction =
  | { type: "note"; text: string }
  /** `base` is what is stored now; it is kept only when the draft starts, never moved by later typing. */
  | { type: "contact"; value: Contact | null; base: Contact }
  | { type: "follow"; value: Follow | null; base: Follow }
  | { type: "answers"; value: Answers | null; base: Answers }
  /** A fresh copy of the lead arrived: carry the drafts onto it (see `rebase` and `rebaseAnswers`). */
  | { type: "loaded"; contact: Contact; follow: Follow; answers: Answers }
  /** "Reload the latest" after a 409 or a conflict: start again from what is stored, keeping only the note. */
  | { type: "reloaded-latest" };

export const NO_DRAFTS: Drafts = {
  note: "",
  contact: null,
  follow: null,
  answers: null,
  conflict: { contact: false, follow: false, answers: false },
};

function start<T>(current: Draft<T> | null, value: T | null, base: T): Draft<T> | null {
  return value === null ? null : { base: current?.base ?? base, value };
}

/** The fields a draft changed from its base. */
export function changedFields<T extends Record<string, string>>(d: Draft<T>): (keyof T)[] {
  return (Object.keys(d.value) as (keyof T)[]).filter((k) => d.value[k] !== d.base[k]);
}

/**
 * Carries a draft onto a fresh copy of what is stored. Untouched fields take the stored value; a field the person
 * changed keeps their value, unless someone else changed it too (to a different value): then that field alone takes
 * the stored value and `conflict` is set. The draft itself stays (an open form stays open).
 */
export function rebase<T extends Record<string, string>>(
  d: Draft<T> | null,
  now: T,
): { draft: Draft<T> | null; conflict: boolean } {
  if (d === null) return { draft: null, conflict: false };
  const changed = changedFields(d);
  const clash = changed.filter((k) => now[k] !== d.base[k] && now[k] !== d.value[k]);
  const value = { ...now };
  for (const k of changed) if (!clash.includes(k)) value[k] = d.value[k];
  return { draft: { base: now, value }, conflict: clash.length > 0 };
}

/**
 * Carries an answers draft onto a fresh copy, as one set: untouched, it takes the stored answers; changed, it keeps the person's
 * answers unless someone else changed any of the three meanwhile (to something other than what the person chose), when the whole
 * edit takes the stored answers and `conflict` is set (a band kept from one currency over another person's new currency would be
 * a pair nobody chose). The edit stays open either way.
 */
export function rebaseAnswers(
  d: Draft<Answers> | null,
  now: Answers,
): { draft: Draft<Answers> | null; conflict: boolean } {
  if (d === null) return { draft: null, conflict: false };
  const keys = Object.keys(now) as (keyof Answers)[];
  const theirs = keys.some((k) => now[k] !== d.base[k]);
  const mine = changedFields(d).length > 0;
  if (!theirs) return { draft: { base: now, value: d.value }, conflict: false };
  if (!mine || keys.every((k) => now[k] === d.value[k]))
    return { draft: { base: now, value: now }, conflict: false };
  return { draft: { base: now, value: now }, conflict: true };
}

const nullable = (v: string) => (v.trim() ? v.trim() : null);
type Patch = Omit<LeadPatch, "expectedUpdatedAt">;

/** What a pipeline save sends: only the fields that differ from the draft's base (re-check R1). */
export function followPatch({ base, value }: Draft<Follow>): Patch {
  const patch: Patch = {};
  if (value.ownerId !== base.ownerId) patch.ownerId = value.ownerId || null;
  if (value.date !== base.date) patch.nextActionAt = value.date ? dateToMs(value.date) : null;
  if (value.note !== base.note) patch.nextActionNote = nullable(value.note);
  return patch;
}

/** What a contact save sends: only the fields that differ from the draft's base (re-check R1). */
export function contactPatch({ base, value }: Draft<Contact>): Patch {
  const patch: Patch = {};
  if (value.name.trim() !== base.name) patch.name = value.name.trim();
  if (value.email.trim().toLowerCase() !== base.email) patch.email = value.email.trim();
  if (value.phone.trim() !== base.phone) patch.phone = nullable(value.phone);
  if (value.company.trim() !== base.company) patch.company = nullable(value.company);
  if (value.country !== base.country) patch.country = value.country || null;
  return patch;
}

export function drafts(state: Drafts, a: DraftAction): Drafts {
  switch (a.type) {
    case "note":
      return { ...state, note: a.text };
    // Closing a form (its save went through, or the person cancelled it) clears that form's conflict only (re-check 3).
    case "contact":
      return {
        ...state,
        contact: start(state.contact, a.value, a.base),
        conflict: a.value === null ? { ...state.conflict, contact: false } : state.conflict,
      };
    case "follow":
      return {
        ...state,
        follow: start(state.follow, a.value, a.base),
        conflict: a.value === null ? { ...state.conflict, follow: false } : state.conflict,
      };
    case "answers":
      return {
        ...state,
        answers: start(state.answers, a.value, a.base),
        conflict: a.value === null ? { ...state.conflict, answers: false } : state.conflict,
      };
    case "loaded": {
      const contact = rebase(state.contact, a.contact);
      const follow = rebase(state.follow, a.follow);
      const answers = rebaseAnswers(state.answers, a.answers);
      return {
        note: state.note,
        contact: contact.draft,
        follow: follow.draft,
        answers: answers.draft,
        conflict: {
          contact: state.conflict.contact || contact.conflict,
          follow: state.conflict.follow || follow.conflict,
          answers: state.conflict.answers || answers.conflict,
        },
      };
    }
    case "reloaded-latest":
      return { ...NO_DRAFTS, note: state.note };
  }
}
