// admin-10 L1 (WCAG 2.4.2 Page Titled): every screen names itself in the browser's tab, history and bookmarks, from its own h1 (PageHeader on the signed-in
// screens, Card on the sign-in, invite and not-found cards), one shared place. The app's name alone stays in index.html for the moment before a screen draws.
export const APP_TITLE = "TecHaust Admin";

/** "{screen} · TecHaust Admin"; the app's name alone when the screen has no title yet. */
export const pageTitle = (screen: string): string => {
  const s = screen.trim();
  return s ? `${s} · ${APP_TITLE}` : APP_TITLE;
};

/** Sets the document's title (the browser's tab); a no-op where there is no document (the tests' pool). */
export function setPageTitle(screen: string): void {
  if (typeof document !== "undefined") document.title = pageTitle(screen);
}
