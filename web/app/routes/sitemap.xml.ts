import { blogPostPath, fetchBlogPosts } from "src/framework/vite/blogPosts";
import { buildSitemapXml, type SitemapEntry } from "src/framework/vite/sitemap";
import {
  resolveAppUrl,
  resolveBlogBuildApi,
} from "src/application/shared/buildEnv";
import { sitemapPaths } from "src/application/routes";

/** The homes link to each other (en, en-CH). */
const HOMES = ["/en", "/ch"];

/**
 * /sitemap.xml: the public pages and every published post. Rendered on
 * request and cached at the CDN for up to an hour, so a new post shows up
 * without a redeploy (prerendered once at build time for on-prem). Not cached
 * when the blog API couldn't be reached, so it never sticks without posts.
 */
export async function loader() {
  const origin = resolveAppUrl(import.meta.env).replace(/\/$/, "");
  const homeAlternates = [
    { hreflang: "en", href: `${origin}/en` },
    { hreflang: "en-CH", href: `${origin}/ch` },
    { hreflang: "x-default", href: `${origin}/en` },
  ];
  const { posts, ok } = await fetchBlogPosts(resolveBlogBuildApi(import.meta.env), {
    maxAgeMs: 60_000,
  });
  const entries: SitemapEntry[] = [
    ...sitemapPaths.map((path) =>
      HOMES.includes(path)
        ? { path, priority: "1.0", alternates: homeAlternates }
        : { path, priority: "0.7" },
    ),
    // Posts exist in one language each: no hreflang alternates.
    ...posts.map((post) => ({
      path: blogPostPath(post),
      priority: "0.6",
      lastmod: post.updatedAt,
    })),
  ];
  return new Response(buildSitemapXml(origin, entries), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": ok
        ? "public, max-age=0, s-maxage=1800, stale-while-revalidate=1800"
        : "no-store",
    },
  });
}
