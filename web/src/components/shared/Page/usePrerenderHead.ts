import {
  createLocaleRouting,
  useLocaleContext,
} from "@yasserzakywafaa/client-core/web/i18n";
import {
  headTag,
  removeHeadTag,
  useServerHead,
} from "@yasserzakywafaa/client-core/web/framework";

import APP_CONSTANTS from "src/application/shared/app_constants";
import type { PageProps } from "./Page";

/**
 * The head tags Page's effects (and client-core usePageSeo) set in the
 * browser, reported to the prerender so the HTML ships with them. Keep in
 * step with those effects; in the browser this does nothing.
 */
export const usePrerenderHead = ({
  title,
  description,
  ogTitle,
  ogDescription,
  hreflangAlternates,
  seo,
  noIndex = false,
  prerenderHead = [],
}: PageProps) => {
  const { locale, localeConfig } = useLocaleContext();
  const isServer = typeof window === "undefined";

  useServerHead(
    isServer
      ? [
          headTag.title(title),
          headTag.meta("name", "robots", noIndex ? "noindex, follow" : "index, follow"),
          ...(seo
            ? seoTags(seo, title, locale, localeConfig)
            : plainTags({ title, description, ogTitle, ogDescription })),
          ...(hreflangAlternates ?? []).map(({ hreflang, href }) =>
            headTag.alternate(hreflang, href, { "data-aodit-hreflang": "true" }),
          ),
          ...prerenderHead,
        ]
      : null,
  );
};

type LocaleConfig = ReturnType<typeof useLocaleContext>["localeConfig"];

/** Same tags as client-core usePageSeo. */
const seoTags = (
  seo: NonNullable<PageProps["seo"]>,
  title: string,
  locale: string,
  localeConfig: LocaleConfig,
) => {
  const routing = createLocaleRouting(localeConfig);
  const origin = APP_CONSTANTS.APP_URL.replace(/\/$/, "");
  const url = (forLocale: string) =>
    `${origin}${routing.buildLocalizedPath(forLocale, seo.segment)}`;
  const canonicalUrl = url(locale);
  const ogLocale = (localeConfig.localeOgMap as Record<string, string>)[locale];

  return [
    headTag.meta("name", "description", seo.description),
    headTag.meta("property", "og:title", title),
    headTag.meta("property", "og:description", seo.description),
    headTag.meta("property", "og:url", canonicalUrl),
    ...(ogLocale ? [headTag.meta("property", "og:locale", ogLocale)] : []),
    headTag.meta("name", "twitter:title", title),
    headTag.meta("name", "twitter:description", seo.description),
    headTag.canonical(canonicalUrl),
    ...localeConfig.supportedLocales.map((supported: string) =>
      headTag.alternate(supported, url(supported)),
    ),
    headTag.alternate("x-default", url(localeConfig.defaultLocale)),
  ];
};

/**
 * Pages without `seo`: usePageSeo first clears the indexable tags, then
 * Page sets description and og title/description again.
 */
const plainTags = ({
  title,
  description,
  ogTitle,
  ogDescription,
}: Pick<PageProps, "title" | "description" | "ogTitle" | "ogDescription">) => {
  const shareDescription = ogDescription ?? description;
  return [
    removeHeadTag("link:canonical"),
    removeHeadTag("meta:property:og:url"),
    removeHeadTag("meta:property:og:locale"),
    removeHeadTag("meta:name:twitter:title"),
    removeHeadTag("meta:name:twitter:description"),
    description === undefined
      ? removeHeadTag("meta:name:description")
      : headTag.meta("name", "description", description),
    headTag.meta("property", "og:title", ogTitle ?? title),
    shareDescription === undefined
      ? removeHeadTag("meta:property:og:description")
      : headTag.meta("property", "og:description", shareDescription),
  ];
};
