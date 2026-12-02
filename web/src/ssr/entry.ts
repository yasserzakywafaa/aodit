/**
 * The blog handler of this deployment: the API and site URL of the build's
 * environment, and the prerendered blog shells (read from dist/ at build time,
 * see vite.ssr.config.ts). BLOG_API_URL / BLOG_SITE_URL override them.
 */
import { PUBLIC_API_URL } from "src/application/shared/endpoints";
import { createBlogHandler } from "./handler";
import { getBaseUrl } from "src/shared/utils/schemaOrg";
import shells from "virtual:blog-shells";
import { sitemapPaths } from "src/application/routes";

// Node at runtime; the app's tsconfig only has the browser types.
declare const process: { env: Record<string, string | undefined> };

export const handleBlogRequest = createBlogHandler({
  apiUrl: process.env.BLOG_API_URL || PUBLIC_API_URL,
  siteUrl: process.env.BLOG_SITE_URL || getBaseUrl(),
  shells,
  sitemapPaths,
});
