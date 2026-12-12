// The in-app theme before the first paint (Q2 A, owner 2026-12-12; docs/06 §2.2; the admin's copy): a blocking same-origin script, because the policy allows
// no inline script (CSP script-src 'self'). It mirrors src/lib/theme.ts (key "ta-portal-theme"; "system" sets no attribute), which applies it again once the
// app runs.
try {
  const theme = localStorage.getItem("ta-portal-theme");
  if (theme === "light" || theme === "dark") document.documentElement.setAttribute("data-theme", theme);
} catch {
  // Storage unavailable (private mode): the page follows the system until the app runs.
}
