import type { Config } from "@react-router/dev/config";
import { loadEnv } from "vite";
import { vercelPreset } from "@vercel/react-router/vite";

import { blogPostPath, fetchBlogPosts } from "@yasserzakywafaa/client-core/web/framework";
import { viteMode } from "@yasserzakywafaa/client-core/web/framework/vite";
import { prerenderPaths } from "./src/application/routes";
import { resolveBlogBuildApi } from "./src/application/shared/buildEnv";

const env = loadEnv(viteMode(), process.cwd(), "REACT_APP_");

/**
 * On Vercel the public pages are prerendered and the blog and sitemap are
 * rendered on request (CDN-cached), so a new post is live without a
 * redeploy. On-prem builds are static files served by the API server:
 * everything public is prerendered, posts included.
 */
const ssr = env.REACT_APP_ON_PREM !== "true";

export default {
  appDirectory: "app",
  buildDirectory: "build",
  ssr,
  presets: ssr ? [vercelPreset()] : [],
  async prerender() {
    if (ssr) return prerenderPaths.filter((path) => !/\/blog$/.test(path));
    const { posts } = await fetchBlogPosts(resolveBlogBuildApi(env));
    return [...prerenderPaths, ...posts.map(blogPostPath), "/sitemap.xml"];
  },
} satisfies Config;
