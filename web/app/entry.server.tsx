import { AsyncLocalStorage } from "node:async_hooks";
import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { CacheProvider } from "@emotion/react";
import { I18nextProvider } from "react-i18next";

import i18n from "src/i18n/init";
import { createEmotionSsr } from "src/framework/react-router/emotionServer";
import {
  HeadCollector,
  renderHeadTags,
  type HeadTags,
} from "src/framework/react-router/serverHead";
import {
  insertIntoHead,
  renderDocumentToString,
} from "src/framework/react-router/renderDocument";
import { prerenderPathMeta } from "src/framework/react-router/prerenderPath";
import {
  type BuildBlogPost,
  fetchBlogPosts,
  isBlogPath,
} from "src/framework/vite/blogPosts";
import { resolveBlogBuildApi } from "src/application/shared/buildEnv";
import { isPrerenderedPath } from "src/application/routes";
import { languageForPath } from "src/i18n/languageForPath";
import { defaultHead } from "./document/defaultHead";
import staticHead from "./document/staticHead.html?raw";

/**
 * Blog pages at the CDN: fresh for 5 min, then up to 10 more served stale
 * while one request refreshes, so a removed post is gone within 15 min.
 */
const BLOG_CACHE_CONTROL =
  "public, max-age=0, s-maxage=300, stale-while-revalidate=600";

/**
 * Data browser code reads from window.__PRERENDER_INJECTED (globalThis on
 * the server, see the prerenderGlobals Vite plugin), kept per request so
 * concurrent renders never see each other's posts.
 */
const injected = new AsyncLocalStorage<Record<string, unknown>>();
Object.defineProperty(globalThis, "__PRERENDER_INJECTED", {
  configurable: true,
  get: () => injected.getStore(),
});

/**
 * Renders a page to complete HTML: the prerendered public pages at build
 * time, and the blog on request (Vercel). Other paths render the app shell.
 */
export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  // Prerender requests come as /en/ (a folder's index.html).
  const pathname = new URL(request.url).pathname.replace(/(.)\/+$/, "$1");
  const isBlog = isBlogPath(pathname);

  const { posts, ok } = isBlog
    ? await fetchBlogPosts(resolveBlogBuildApi(import.meta.env), {
        maxAgeMs: 60_000,
      })
    : { posts: [], ok: true };
  const language = isPrerenderedPath(pathname)
    ? languageForPath(pathname)
    : "en";
  // Hooks read the per-request instance; the global one serves non-hook reads.
  const i18nForRequest = i18n.cloneInstance({ lng: language });
  await i18n.changeLanguage(language);

  const emotion = createEmotionSsr({ key: "css" });
  const pageHead: HeadTags = new Map();
  const html = await injected.run(
    { isPrerendering: true, blog: { posts } },
    () =>
      renderDocumentToString(
        <I18nextProvider i18n={i18nForRequest}>
          <CacheProvider value={emotion.cache}>
            <HeadCollector tags={pageHead}>
              <ServerRouter context={routerContext} url={request.url} />
            </HeadCollector>
          </CacheProvider>
        </I18nextProvider>,
      ),
  );

  // Styles right after the viewport meta (charset stays first); page tags,
  // static head and the prerender path before </head>.
  const viewport = /<meta name="viewport"[^>]*>/;
  let document = insertIntoHead(html, emotion.styleTags(html), viewport);
  document = insertIntoHead(
    document,
    [
      renderHeadTags(defaultHead(), pageHead),
      staticHead.trim(),
      prerenderPathMeta(pathname),
      morePostsScript(pathname, posts),
    ].join("\n"),
  );

  responseHeaders.set("Content-Type", "text/html; charset=utf-8");
  // A post that doesn't exist (yet) is a 404; neither it nor a page rendered
  // without the API is kept by the CDN, so they show up once published.
  const [, postLanguage, slug] =
    /^\/([a-z]{2})\/blog\/([a-z0-9-]+)$/.exec(pathname) ?? [];
  const missing =
    ok &&
    !!slug &&
    !posts.some(
      (post) => post.language === postLanguage && post.slug === slug,
    );
  if (isBlog) {
    responseHeaders.set(
      "Cache-Control",
      ok && !missing ? BLOG_CACHE_CONTROL : "no-store",
    );
  }
  return new Response(document, {
    headers: responseHeaders,
    status: missing ? 404 : responseStatusCode,
  });
}

/**
 * A post's page also shows "More posts" from the post list, which its
 * #blog-data embed doesn't carry: hand the browser the few summaries it needs
 * so the page hydrates as rendered. Only on that page: the blog index and
 * other posts still load the full list. Remove when client-core embeds them.
 */
const morePostsScript = (pathname: string, posts: BuildBlogPost[]): string => {
  const [, language, slug] =
    /^\/([a-z]{2})\/blog\/([a-z0-9-]+)$/.exec(pathname) ?? [];
  if (!slug) return "";
  const more = posts
    .filter((post) => post.language === language)
    .slice(0, 4)
    .map(({ body: _body, ...summary }) => summary);
  const data = JSON.stringify({ blog: { posts: more } }).replace(
    /</g,
    "\\u003c",
  );
  return `<script>Object.defineProperty(window,"__PRERENDER_INJECTED",{configurable:true,get:()=>location.pathname.replace(/\\/$/,"")===${JSON.stringify(pathname)}?${data}:undefined})</script>`;
};
