import "src/application/shared/axiosConfig"; // Axios interceptors
import i18n from "src/i18n/init";

import { startTransition } from "react";
import { Buffer } from "buffer";
import { CacheProvider } from "@emotion/react";
import { HydratedRouter } from "react-router/dom";
import createCache from "@emotion/cache";
import { hydrateRoot } from "react-dom/client";
import { isPrerenderedPath } from "src/application/routes";
import { isPrerenderMismatch } from "src/framework/react-router/prerenderPath";
import { languageForPath } from "src/i18n/languageForPath";

// react-pdf expects Node's Buffer to exist in browser contexts.
if (!globalThis.Buffer) {
  globalThis.Buffer = Buffer;
}

// Hydrate in the language the page was prerendered in. Not at "/": that is
// the SPA fallback, and LocaleRedirect sends visitors to their detected locale.
const { pathname } = window.location;
if (pathname !== "/" && isPrerenderedPath(pathname)) {
  void i18n.changeLanguage(languageForPath(pathname));
}

// CSP: Emotion inserts its styles with the nonce generate-nonce.js wrote
// into the csp-nonce meta, and adopts the prerendered <style> tags (key "css").
const nonce = document.querySelector<HTMLMetaElement>('meta[name="csp-nonce"]')?.content;
if (!nonce) {
  console.warn("CSP Nonce meta tag not found. MUI styles might be blocked.");
}
const cache = createCache({ key: "css", prepend: true, nonce, speedy: true });

// Read before hydrating: a recovery re-render can replace the head.
const expectedMismatch = isPrerenderMismatch();

startTransition(() => {
  hydrateRoot(
    document,
    <CacheProvider value={cache}>
      <HydratedRouter />
    </CacheProvider>,
    {
      // middleware.ts serves /en or /ch at "/" (and swaps /en and /ch by
      // region): React re-renders that page in the browser, as before.
      onRecoverableError(error, info) {
        if (expectedMismatch) return;
        console.error(error, info.componentStack);
      },
    },
  );
});
