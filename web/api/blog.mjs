/**
 * On-demand blog pages: /<language>/blog, /<language>/blog/<slug> and
 * /sitemap.xml (vercel.json rewrites them here). Rendered from the blog API,
 * cached by the CDN, purged by tag when a post is published. See src/ssr.
 */
// Built by `vite build --config vite.ssr.config.ts` (package.json postbuild).
import { handleBlogRequest } from "../server-dist/blog.mjs";

export default {
  fetch: (request) => handleBlogRequest(request),
};
