import { createContext, useContext, type ReactNode } from "react";

/**
 * Head tags collected while prerendering.
 *
 * Pages set their title, meta tags and JSON-LD in effects (document.head),
 * which never run on the server. They also report them here during render;
 * the server entry writes them into the prerendered <head>. On the client
 * there is no collector, so this is a no-op and the effects work as before.
 *
 * Keys decide what replaces what: a page's "meta:name:description" replaces
 * the default one.
 */
export type HeadTags = Map<string, string>;

const HeadCollectorContext = createContext<HeadTags | null>(null);

export const HeadCollector = ({
  tags,
  children,
}: {
  tags: HeadTags;
  children: ReactNode;
}) => (
  <HeadCollectorContext.Provider value={tags}>
    {children}
  </HeadCollectorContext.Provider>
);

/**
 * Reports head tags (key → HTML) during a server render. An empty HTML
 * string removes the default with that key.
 */
export const useServerHead = (entries: Array<[string, string]> | null) => {
  const tags = useContext(HeadCollectorContext);
  if (!tags || !entries) return;
  entries.forEach(([key, html]) => tags.set(key, html));
};

const escapeAttribute = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const escapeText = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const attributes = (attrs: Record<string, string>) =>
  Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join("");

/** Removes a default tag (see renderHeadTags). */
export const removeHeadTag = (key: string): [string, string] => [key, ""];

export const headTag = {
  title: (text: string): [string, string] => [
    "title",
    `<title>${escapeText(text)}</title>`,
  ],
  meta: (
    attribute: "name" | "property",
    key: string,
    content: string,
  ): [string, string] => [
    `meta:${attribute}:${key}`,
    `<meta${attributes({ [attribute]: key, content })} />`,
  ],
  canonical: (href: string): [string, string] => [
    "link:canonical",
    `<link${attributes({ rel: "canonical", href })} />`,
  ],
  alternate: (
    hreflang: string,
    href: string,
    extra: Record<string, string> = {},
  ): [string, string] => [
    `link:alternate:${hreflang}:${Object.keys(extra).join(",")}`,
    `<link${attributes({ rel: "alternate", hreflang, href, ...extra })} />`,
  ],
  jsonLd: (id: string, data: object): [string, string] => [
    `script:${id}`,
    `<script${attributes({ id, type: "application/ld+json" })}>${JSON.stringify(
      data,
    ).replace(/</g, "\\u003c")}</script>`,
  ],
};

/** Defaults first, page tags replace defaults with the same key. */
export const renderHeadTags = (defaults: HeadTags, page: HeadTags): string => {
  const merged = new Map(defaults);
  page.forEach((html, key) => merged.set(key, html));
  return [...merged.values()].filter(Boolean).join("\n");
};
