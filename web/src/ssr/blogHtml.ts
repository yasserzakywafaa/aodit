/**
 * String work for the server-rendered blog pages: the prerendered blog index
 * (`/<language>/blog`) is the shell (header, footer, fonts, scripts, head), the
 * blog's own content goes inside its `<div class="blog-content">`, and the head
 * gets the tags the app would set in the browser (client-core usePageSeo,
 * useArticleHead, useSchemaOrg), so crawlers read the same page without JS.
 * No React here: see render.tsx for that.
 */

import type { BlogPost, BlogPostSummary } from "@yasserzakywafaa/client-core/web/blog";

export const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** JSON for a <script> block: `<` escaped so text can't close the tag. */
export const scriptJson = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");

const CONTENT_OPEN = '<div class="blog-content">';

/** Index right after the `</div>` that closes the element opened at `openStart` (divs counted). */
const closingDivEnd = (html: string, openStart: number): number => {
  let depth = 0;
  const tag = /<div[\s>]|<\/div>/gi;
  tag.lastIndex = openStart;
  for (let match = tag.exec(html); match; match = tag.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return match.index + match[0].length;
  }
  return -1;
};

/** Puts `content` inside the shell's `<div class="blog-content">`, replacing what the shell had there. */
export const replaceBlogContent = (shell: string, content: string): string => {
  const start = shell.indexOf(CONTENT_OPEN);
  if (start === -1) throw new Error("blog shell has no blog-content element");
  const end = closingDivEnd(shell, start);
  if (end === -1) throw new Error("blog shell's blog-content element isn't closed");
  return `${shell.slice(0, start)}${CONTENT_OPEN}${content}</div>${shell.slice(end)}`;
};

export const cspNonce = (shell: string): string | undefined =>
  shell.match(/<meta name="csp-nonce" content="([^"]*)"/)?.[1];

const nonceAttr = (nonce?: string) => (nonce ? ` nonce="${escapeHtml(nonce)}"` : "");

const metaPattern = (attribute: "name" | "property", key: string) =>
  new RegExp(`<meta\\s+${attribute}="${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`, "gi");

/** Sets one meta tag (adds it before </head> when missing); `undefined` removes it. */
export const setMeta = (html: string, attribute: "name" | "property", key: string, content?: string): string => {
  const tag = content === undefined ? "" : `<meta ${attribute}="${key}" content="${escapeHtml(content)}">`;
  let found = false;
  const replaced = html.replace(metaPattern(attribute, key), () => {
    const out = found ? "" : tag;
    found = true;
    return out;
  });
  return found || !tag ? replaced : html.replace("</head>", `${tag}</head>`);
};

export const setTitle = (html: string, title: string): string => html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);

export const setCanonical = (html: string, href?: string): string => {
  const without = html.replace(/<link\s+rel="canonical"[^>]*>/gi, "");
  return href === undefined ? without : without.replace("</head>", `<link rel="canonical" href="${escapeHtml(href)}"></head>`);
};

export const removeHreflangAlternates = (html: string): string => html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"[^>]*>/gi, "");

const scriptById = (id: string) => new RegExp(`<script\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/script>`, "i");

export const readJsonLd = <T = Record<string, unknown>>(html: string, id: string): T | undefined => {
  const body = html.match(scriptById(id))?.[1];
  if (!body) return undefined;
  try {
    return JSON.parse(body) as T;
  } catch {
    return undefined;
  }
};

/** Replaces (or adds) a JSON-LD block with the id useSchemaOrg uses, so the app swaps it rather than duplicating it; `null` removes it. */
export const setJsonLd = (html: string, id: string, data: unknown | null, nonce?: string): string => {
  const without = html.replace(new RegExp(scriptById(id).source, "gi"), "");
  if (data === null) return without;
  return without.replace("</head>", `<script id="${id}" type="application/ld+json"${nonceAttr(nonce)}>${scriptJson(data)}</script></head>`);
};

/** Server-rendered Emotion styles go last in the head, after the shell's own. */
export const addStyles = (html: string, styleTags: string): string => (styleTags ? html.replace("</head>", `${styleTags}</head>`) : html);

export interface PostHead {
  origin: string;
  post: BlogPost;
  /** Path of the post, e.g. /en/blog/my-post. */
  path: string;
  nonce?: string;
  /** The publisher in the BlogPosting JSON-LD (blogConfig.publisher()). */
  publisher: unknown;
}

/** The post's head, as the app sets it (Page title + seo, useArticleHead, BlogPosting and breadcrumb JSON-LD). */
export const applyPostHead = (shell: string, { origin, post, path, nonce, publisher }: PostHead): string => {
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt;
  const url = `${origin}${path}`;
  const indexBreadcrumb = readJsonLd<{ itemListElement?: { name: string; item: string }[] }>(shell, "blog-breadcrumb-schema");
  const trail = (indexBreadcrumb?.itemListElement ?? []).slice(0, 2).map(({ name, item }) => ({ name, item }));

  let html = setTitle(shell, title);
  html = setMeta(html, "name", "robots", "index, follow");
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "property", "og:type", "article");
  html = setMeta(html, "property", "article:published_time", post.publishedAt);
  html = setMeta(html, "property", "article:modified_time", post.updatedAt);
  html = setMeta(html, "property", "article:author", post.author);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  html = setCanonical(html, url);
  // A post exists in one language: no alternates.
  html = removeHreflangAlternates(html);
  html = setJsonLd(html, "blog-schema", null);
  html = setJsonLd(html, "blog-breadcrumb-schema", null);
  html = setJsonLd(
    html,
    "blog-post-schema",
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      inLanguage: post.language,
      keywords: post.tags.join(", ") || undefined,
      wordCount: post.body.split(/\s+/).filter(Boolean).length,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
      author: { "@type": "Person", name: post.author },
      publisher,
    },
    nonce,
  );
  html = setJsonLd(
    html,
    "blog-post-breadcrumb-schema",
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [...trail, { name: post.title, item: url }].map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
        item: entry.item,
      })),
    },
    nonce,
  );
  return html;
};

/** The blog index keeps the shell's head; only the post list in its Blog JSON-LD is new. */
export const applyIndexHead = (shell: string, { origin, language, posts, nonce }: { origin: string; language: string; posts: BlogPostSummary[]; nonce?: string }): string => {
  const schema = readJsonLd(shell, "blog-schema");
  if (!schema) return shell;
  return setJsonLd(
    shell,
    "blog-schema",
    {
      ...schema,
      blogPost: posts.slice(0, 20).map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        url: `${origin}/${language}/blog/${post.slug}`,
        datePublished: post.publishedAt,
        author: { "@type": "Person", name: post.author },
      })),
    },
    nonce,
  );
};

/** A page without `seo` (the 404): title, noindex, and the indexable tags removed (usePageSeo's clearIndexableSeoTags). */
export const applyNotFoundHead = (shell: string, title: string): string => {
  let html = setTitle(shell, title);
  html = setMeta(html, "name", "robots", "noindex, follow");
  for (const [attribute, key] of [
    ["name", "description"],
    ["property", "og:title"],
    ["property", "og:description"],
    ["property", "og:url"],
    ["property", "og:locale"],
    ["name", "twitter:title"],
    ["name", "twitter:description"],
  ] as const) {
    html = setMeta(html, attribute, key);
  }
  html = setCanonical(html);
  html = removeHreflangAlternates(html);
  html = setJsonLd(html, "blog-schema", null);
  return setJsonLd(html, "blog-breadcrumb-schema", null);
};

export interface SitemapPost {
  language: string;
  slug: string;
  updatedAt: string;
}

/**
 * The sitemap: the site's pages (with the Swiss/English home alternates, as the
 * build wrote them) and every published post. Same output as the build's
 * sitemap plugin, so search engines see no change but new posts.
 */
export const buildSitemap = (siteUrl: string, pagePaths: readonly string[], posts: SitemapPost[], lastmod = new Date().toISOString()): string => {
  const origin = siteUrl.replace(/\/$/, "");
  const hreflang = (lang: string, href: string) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href}" />`;
  const homeAlternates = [hreflang("en", `${origin}/en`), hreflang("en-CH", `${origin}/ch`), hreflang("x-default", `${origin}/en`)];
  const pages = pagePaths.map((pathname) => {
    const home = pathname === "/en" || pathname === "/ch";
    const extra = home ? `\n${homeAlternates.join("\n")}` : "";
    return `  <url>\n    <loc>${origin}${pathname}</loc>${extra}\n    <lastmod>${lastmod}</lastmod>\n    <priority>${home ? "1.0" : "0.7"}</priority>\n  </url>`;
  });
  // Posts exist in one language each: no hreflang alternates.
  const postUrls = posts
    .filter((post) => /^[a-z]{2}$/.test(post.language) && /^[a-z0-9-]{1,80}$/.test(post.slug))
    .map(
      (post) =>
        `  <url>\n    <loc>${origin}/${post.language}/blog/${post.slug}</loc>\n    <lastmod>${escapeHtml(post.updatedAt)}</lastmod>\n    <priority>0.6</priority>\n  </url>`,
    );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...pages, ...postUrls].join("\n")}\n</urlset>\n`;
};
