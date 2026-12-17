import type { Config } from "@react-router/dev/config";
import { loadEnv } from "vite";

import { blogPostPath, fetchBuildBlogPosts } from "./src/framework/vite/blogPosts";
import { prerenderPaths, sitemapPaths } from "./src/application/routes";
import { resolveAppUrl, resolveBlogBuildApi } from "./src/application/shared/buildEnv";
import type { SitemapEntry } from "./src/framework/vite/sitemap";
import { writeSitemap } from "./src/framework/vite/sitemap";

/** `react-router build` builds in production mode. */
const env = () => loadEnv(process.env.NODE_ENV === "development" ? "development" : "production", process.cwd(), "REACT_APP_");
const posts = () => fetchBuildBlogPosts(resolveBlogBuildApi(env()));

/** The homes link to each other (en, en-CH) in the sitemap. */
const HOMES = ["/en", "/ch"];

export default {
  appDirectory: "app",
  buildDirectory: "build",
  // Stage 1: a static SPA. Every public page is prerendered at build time;
  // other paths get the SPA fallback (index.html, as before).
  ssr: false,
  // Same list vite-plugin-prerender rendered: every locale's public pages,
  // the Swiss home /ch, and each published blog post.
  async prerender() {
    return [...prerenderPaths, ...(await posts()).map(blogPostPath)];
  },
  async buildEnd({ reactRouterConfig }) {
    const origin = resolveAppUrl(env()).replace(/\/$/, "");
    const homeAlternates = [
      { hreflang: "en", href: `${origin}/en` },
      { hreflang: "en-CH", href: `${origin}/ch` },
      { hreflang: "x-default", href: `${origin}/en` },
    ];
    const entries: SitemapEntry[] = [
      ...sitemapPaths.map((path) =>
        HOMES.includes(path)
          ? { path, priority: "1.0", alternates: homeAlternates }
          : { path, priority: "0.7" },
      ),
      // Posts exist in one language each: no hreflang alternates.
      ...(await posts()).map((post) => ({
        path: blogPostPath(post),
        priority: "0.6",
        lastmod: post.updatedAt,
      })),
    ];
    writeSitemap(`${reactRouterConfig.buildDirectory}/client`, origin, entries);
  },
} satisfies Config;
