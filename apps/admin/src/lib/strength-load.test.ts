// admin-10 F4 [NFR-3]: the zxcvbn dictionaries (about 838 KB gzipped) load on the first keystroke in a new-password field, never on page load or on
// focus (a Tab through the invite's form, or a password manager's focus, loaded them). Both screens that share the strength meter are held here.
import { describe, expect, it } from "vitest";
import meter from "../components/strength-meter.tsx?raw";
import accountPassword from "../routes/account-password.tsx?raw";
import invite from "../routes/invite.tsx?raw";
import policy from "./password-policy.ts?raw";

describe("the dictionaries load on the first keystroke", () => {
  it.each([
    ["invite", invite, /if \(v\) preloadStrength\(\);/],
    [
      "Your account › Password",
      accountPassword,
      /if \(k === "next" && e\.target\.value\) preloadStrength\(\);/,
    ],
  ])("%s: preloaded from the field's change, never its focus", (_, src, onChange) => {
    expect(src).toMatch(onChange);
    expect(src).not.toMatch(/onFocus=\{[^}]*preloadStrength/);
  });

  it("only the password rules import the dictionaries, and only with import()", () => {
    for (const src of [invite, accountPassword, meter]) expect(src).not.toMatch(/@zxcvbn-ts/);
    expect(policy).not.toMatch(/^import [^;]*@zxcvbn-ts/m);
    expect(policy).toMatch(/import\("@zxcvbn-ts\/core"\)/);
  });
});
