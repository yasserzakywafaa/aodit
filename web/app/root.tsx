import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import { Suspense, type ReactNode } from "react";

import interVariable from "src/assets/fonts/Inter/Inter-Variable-latin.woff2?url";
import playfairBold from "src/assets/fonts/Playfair_Display/PlayfairDisplay-Bold.woff2?url";
import playfairRegular from "src/assets/fonts/Playfair_Display/PlayfairDisplay-Regular.woff2?url";
import { documentLanguageForPath } from "src/i18n/languageForPath";
import { isPrerenderedPath } from "src/application/routes";
import { useTranslation } from "react-i18next";
import LoaderSpinner from "src/components/shared/Loader/LoaderSpinner";
import { LoaderVariantEnum } from "src/shared/types/types";

/** Above-the-fold fonts, preloaded as index.html did. */
export const links = () =>
  [playfairBold, playfairRegular, interVariable].map((href) => ({
    rel: "preload",
    href,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous" as const,
  }));

/**
 * The document. Head tags beyond charset/viewport (SEO, icons, CSP nonce
 * meta, service worker) are added as HTML by app/entry.server.tsx, and
 * i18n keeps <html lang/dir> in step in the browser.
 */
export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  // Prerendered pages take the language of their path; other routes (and "/",
  // which LocaleRedirect leaves) keep the visitor's active language.
  const { lang, dir } =
    pathname !== "/" && isPrerenderedPath(pathname)
      ? documentLanguageForPath(pathname)
      : { lang: i18n.language, dir: i18n.dir() };
  return (
    <html lang={lang} dir={dir} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="light" suppressHydrationWarning>
        {/* A page that differs from its HTML (middleware.ts serves /en or /ch
            at another URL) is re-rendered inside this boundary only, keeping
            the head and scripts. */}
        <Suspense>{children}</Suspense>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}

/** The SPA fallback (app routes that are not prerendered) shows the loader. */
export function HydrateFallback() {
  return <LoaderSpinner variant={LoaderVariantEnum.Dots} />;
}
