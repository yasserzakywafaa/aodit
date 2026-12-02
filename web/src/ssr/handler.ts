/**
 * On-demand blog pages for Vercel (api/blog.ts): /<language>/blog,
 * /<language>/blog/<slug> and /sitemap.xml are rendered from the API when
 * asked for, then cached by Vercel's CDN until a publish purges the "blog"
 * tag (server: BLOG_CACHE_PURGE=vercel). A new post needs no build.
 */
import type { BlogPost, BlogPostSummary } from "@yasserzakywafaa/client-core/web/blog";
import {
  addStyles,
  applyIndexHead,
  applyNotFoundHead,
  applyPostHead,
  buildSitemap,
  cspNonce,
  replaceBlogContent,
} from "./blogHtml";
import { BlogLanguage, isBlogLanguage, publisher, renderBlog } from "./render";

/** CDN: a day fresh, then a week served stale while it refreshes; a publish purges the tag at once. */
export const BLOG_CACHE_CONTROL = "public, s-maxage=86400, stale-while-revalidate=604800";
/** Unknown posts: short, so a post published at that URL shows quickly even without a purge. */
export const NOT_FOUND_CACHE_CONTROL = "public, s-maxage=60";
/** Every blog response carries this tag; the server purges it when a published post changes. */
export const BLOG_CACHE_TAG = "blog";

const SLUG = /^[a-z0-9-]{1,80}$/;

export interface BlogHandlerOptions {
  /** API origin that serves /api/v1/blog/posts. */
  apiUrl: string;
  /** Public site origin for canonical URLs, JSON-LD and the sitemap. */
  siteUrl: string;
  /** Prerendered /<language>/blog/index.html of this deployment, per language. */
  shells: Partial<Record<BlogLanguage, string>>;
  /** The site's own sitemap pages (routes.ts sitemapPaths). */
  sitemapPaths: readonly string[];
  fetchImpl?: typeof fetch;
  logger?: Pick<Console, "error">;
}

class UpstreamError extends Error {}

export const createBlogHandler = ({ apiUrl, siteUrl, shells, sitemapPaths, fetchImpl = fetch, logger = console }: BlogHandlerOptions) => {
  const api = apiUrl.replace(/\/$/, "");
  const origin = siteUrl.replace(/\/$/, "");

  const getJson = async <T,>(path: string): Promise<T | null> => {
    const response = await fetchImpl(`${api}/api/v1/blog${path}`, { signal: AbortSignal.timeout(10_000), headers: { accept: "application/json" } });
    if (response.status === 404) return null;
    if (!response.ok) throw new UpstreamError(`blog API ${path}: HTTP ${response.status}`);
    return (await response.json()) as T;
  };
  const listPosts = async (query: string) => (await getJson<{ posts: BlogPostSummary[] }>(`/posts?${query}`))?.posts ?? [];

  const headers = (contentType: string, cacheControl: string, tags: string[]) => ({
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    "Vercel-Cache-Tag": tags.join(","),
  });

  const page = async (language: BlogLanguage, slug?: string): Promise<Response> => {
    const shell = shells[language];
    if (!shell) throw new Error(`no blog shell for ${language}`);
    const nonce = cspNonce(shell);
    const [post, posts] = await Promise.all([
      slug ? getJson<{ post: BlogPost }>(`/posts/${language}/${slug}`).then((found) => found?.post ?? null) : Promise.resolve(undefined),
      // The index lists what the app would fetch (the API default); a post only shows three more.
      listPosts(`language=${language}${slug ? "&limit=4" : ""}`),
    ]);
    const rendered = renderBlog({ language, slug, post, posts, nonce });
    let html = replaceBlogContent(shell, rendered.html);
    html = addStyles(html, rendered.styles);
    const tags = [BLOG_CACHE_TAG, slug ? `blog-post-${language}-${slug}` : `blog-index-${language}`];

    if (slug && !post) {
      html = applyNotFoundHead(html, rendered.page.title);
      return new Response(html, { status: 404, headers: headers("text/html; charset=utf-8", NOT_FOUND_CACHE_CONTROL, tags) });
    }
    html = post
      ? applyPostHead(html, { origin, post, path: `/${language}/blog/${post.slug}`, nonce, publisher: publisher() })
      : applyIndexHead(html, { origin, language, posts, nonce });
    return new Response(html, { status: 200, headers: headers("text/html; charset=utf-8", BLOG_CACHE_CONTROL, tags) });
  };

  const sitemap = async (): Promise<Response> => {
    const posts = await listPosts("limit=500");
    return new Response(buildSitemap(origin, sitemapPaths, posts), {
      status: 200,
      headers: headers("application/xml; charset=utf-8", BLOG_CACHE_CONTROL, [BLOG_CACHE_TAG, "sitemap"]),
    });
  };

  /**
   * vercel.json rewrites /<language>/blog[/<slug>] to ?lang=&slug= and /sitemap.xml to ?sitemap=1.
   * Anything else is a 404 (the app's own routes never reach here).
   */
  return async (request: Request): Promise<Response> => {
    const params = new URL(request.url).searchParams;
    const language = params.get("lang");
    const slug = params.get("slug") ?? undefined;
    try {
      if (params.get("sitemap") === "1") return await sitemap();
      if (isBlogLanguage(language) && (slug === undefined || SLUG.test(slug))) return await page(language, slug);
      return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    } catch (error) {
      logger.error("❌ Blog render failed:", (error as Error).message);
      // Not cached: the CDN keeps serving the last good page (stale-while-revalidate) and retries.
      // The bare shell without its (empty) list, so the app loads the posts from the API itself.
      const fallback = isBlogLanguage(language) ? shells[language]?.replace(/<script\b[^>]*\bid="blog-data"[^>]*>[\s\S]*?<\/script>/i, "") : undefined;
      return new Response(fallback ?? "The blog is unavailable, try again shortly.", {
        status: 503,
        headers: { "Content-Type": fallback ? "text/html; charset=utf-8" : "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "60" },
      });
    }
  };
};
