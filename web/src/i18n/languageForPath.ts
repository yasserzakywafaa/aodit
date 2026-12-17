import { parseLocalizedPathname } from "@yasserzakywafaa/client-core/web/i18n";

/** Prerendered pages without a locale segment (/, /ch) are English. */
const FLAT_PAGE_LANGUAGE = "en";

/**
 * The language a prerendered page is rendered in, from its path. The
 * prerender and the browser both set it before rendering, so the hydrated
 * text matches the HTML (LocaleLayout only syncs it in an effect).
 */
export const languageForPath = (pathname: string): string =>
  parseLocalizedPathname(pathname).locale ?? FLAT_PAGE_LANGUAGE;

/** <html lang/dir> for a prerendered page (the Swiss home is en-CH). */
export const documentLanguageForPath = (
  pathname: string,
): { lang: string; dir: "ltr" | "rtl" } => {
  const swiss = /^\/ch\/?$/.test(pathname);
  const language = languageForPath(pathname);
  return {
    lang: swiss ? "en-CH" : language,
    dir: language === "ar" ? "rtl" : "ltr",
  };
};
