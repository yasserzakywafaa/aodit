import { AsyncLocalStorage } from "node:async_hooks";
import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { CacheProvider } from "@emotion/react";
import { I18nextProvider } from "react-i18next";

import i18n from "src/i18n/init";
import {
  createEmotionSsr,
  insertIntoHead,
  renderDocumentToString,
} from "@yasserzakywafaa/client-core/web/framework/server";
import {
  HeadCollector,
  blogMorePostsScript,
  blogPageResponse,
  fetchBlogPosts,
  isBlogPath,
  prerenderPathMeta,
  renderHeadTags,
  type HeadTags,
} from "@yasserzakywafaa/client-core/web/framework";
import { resolveBlogBuildApi } from "src/application/shared/buildEnv";
import { isPrerenderedPath } from "src/application/routes";
import { languageForPath } from "src/i18n/languageForPath";
import { defaultHead } from "./document/defaultHead";
import staticHead from "./document/staticHead.html?raw";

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

  const blog = isBlog
    ? await fetchBlogPosts(resolveBlogBuildApi(import.meta.env), {
        maxAgeMs: 60_000,
      })
    : { posts: [], ok: true };
  const { posts } = blog;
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
      blogMorePostsScript(pathname, posts),
    ].join("\n"),
  );

  responseHeaders.set("Content-Type", "text/html; charset=utf-8");
  const { status, cacheControl } = blogPageResponse(pathname, blog);
  if (isBlog) responseHeaders.set("Cache-Control", cacheControl);
  return new Response(document, {
    headers: responseHeaders,
    status: status === 404 ? 404 : responseStatusCode,
  });
}
