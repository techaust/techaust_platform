// The portal theme (Q2 A, owner 2026-12-12; docs/06 §2.2; the admin's copy with its own key): system, light or dark. "System" follows the OS (the tokens'
// media query); light and dark set `data-theme` on <html>, which the generated tokens.css honours. The choice is kept on this device only (localStorage),
// set before the first paint by public/theme-boot.js and applied again by `applyStoredTheme()` in main.tsx. The account menu sets it (components/shell/account-menu.tsx).
import { useSyncExternalStore } from "react";

export type ThemePref = "system" | "light" | "dark";
export const THEME_PREFS: readonly ThemePref[] = ["system", "light", "dark"];
export const THEME_LABELS: Record<ThemePref, string> = { system: "System", light: "Light", dark: "Dark" };
/** The pick's legend (the admin's word, approved for the portal: 07-ZX, owner 2026-12-12). */
export const THEME_LEGEND = "Theme";

const KEY = "ta-portal-theme";
const listeners = new Set<() => void>();
/** The choice made on this page (wins when storage is unavailable). */
let chosen: ThemePref | null = null;

function read(): ThemePref {
  if (chosen) return chosen;
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function apply(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", pref);
}

export function applyStoredTheme() {
  apply(read());
}

export function setTheme(pref: ThemePref) {
  chosen = pref;
  try {
    if (pref === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  apply(pref);
  for (const l of listeners) l();
}

export function useTheme(): ThemePref {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => "system",
  );
}
