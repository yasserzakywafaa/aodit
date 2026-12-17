import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { CacheProvider } from "@emotion/react";

import i18n from "src/i18n/init";
import { createEmotionSsr } from "src/framework/react-router/emotionServer";
import { HeadCollector, renderHeadTags, type HeadTags } from "src/framework/react-router/serverHead";
import { insertIntoHead, renderDocumentToString } from "src/framework/react-router/renderDocument";
import { prerenderPathMeta } from "src/framework/react-router/prerenderPath";
import { setPrerenderInjected } from "src/framework/react-router/prerenderInjected";
import { fetchBuildBlogPosts } from "src/framework/vite/blogPosts";
import { resolveBlogBuildApi } from "src/application/shared/buildEnv";
import { isPrerenderedPath } from "src/application/routes";
import { languageForPath } from "src/i18n/languageForPath";
import { defaultHead } from "./document/defaultHead";
import staticHead from "./document/staticHead.html?raw";

/** Replaced per response by public/scripts/generate-nonce.js (postbuild). */
const NONCE_PLACEHOLDER = "%NONCE_PLACEHOLDER%";

/**
 * Build-time prerender (ssr: false): renders each page in
 * react-router.config.ts to static HTML. Not used at runtime.
 */
export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  // Prerender requests come as /en/ (a folder's index.html).
  const pathname = new URL(request.url).pathname.replace(/(.)\/+$/, "$1");

  // Same data vite-plugin-prerender injected: the blog reads posts from it.
  const posts = await fetchBuildBlogPosts(resolveBlogBuildApi(import.meta.env));
  setPrerenderInjected({ isPrerendering: true, blog: { posts } });
  await i18n.changeLanguage(isPrerenderedPath(pathname) ? languageForPath(pathname) : "en");

  const emotion = createEmotionSsr({ key: "css", nonce: NONCE_PLACEHOLDER });
  const pageHead: HeadTags = new Map();
  const html = await renderDocumentToString(
    <CacheProvider value={emotion.cache}>
      <HeadCollector tags={pageHead}>
        <ServerRouter context={routerContext} url={request.url} />
      </HeadCollector>
    </CacheProvider>,
  );

  // Styles right after the viewport meta (charset stays first); page tags,
  // static head and the prerender path before </head>.
  const viewport = /<meta name="viewport"[^>]*>/;
  let document = insertIntoHead(html, emotion.styleTags(html), viewport);
  document = insertIntoHead(
    document,
    [renderHeadTags(defaultHead(), pageHead), staticHead.trim(), prerenderPathMeta(pathname)].join("\n"),
  );

  responseHeaders.set("Content-Type", "text/html; charset=utf-8");
  return new Response(document, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}
