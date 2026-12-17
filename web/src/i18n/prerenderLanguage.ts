import { parseLocalizedPathname } from "@yasserzakywafaa/client-core/web/i18n";
import { useEffect } from "react";

import i18n from "src/i18n/init";
import { languageForPath } from "src/i18n/languageForPath";

/** The visitor's language, kept while a flat page (/ch) hydrates in English. */
let visitorLanguage: string | undefined;

/**
 * Before hydrating, switch to the language the page was prerendered in.
 * On a flat page (no locale in the path) the visitor's language is kept.
 */
export const setLanguageOfPrerenderedPage = (pathname: string): void => {
  if (parseLocalizedPathname(pathname).locale === null) {
    visitorLanguage = i18n.language;
  }
  void i18n.changeLanguage(languageForPath(pathname));
};

/** Once a flat page (/ch) has hydrated, switch back to the visitor's language. */
export const useVisitorLanguageAfterHydration = (): void => {
  useEffect(() => {
    if (visitorLanguage && visitorLanguage !== i18n.language) {
      void i18n.changeLanguage(visitorLanguage);
    }
    visitorLanguage = undefined;
  }, []);
};
