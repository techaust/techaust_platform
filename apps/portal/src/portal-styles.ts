// P-F1 (NFR-3, portal-10): the screens' styles, loaded with import() (components/portal-styles.tsx) so the sign-in page's first paint waits only for
// the entry's stylesheet (fonts, tokens, app.css). The order is the one dev has always had: app.css first (the entry), then portal.css, then the
// M7.1 screens' m71.css. Nothing else may import these two files: a static import puts them back in index.html as render-blocking CSS
// (checked after every build by vite.config.ts, src/build/first-paint.ts).
import "./portal.css";
import "./screens/m71/m71.css";
