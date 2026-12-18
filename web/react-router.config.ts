import type { Config } from "@react-router/dev/config";
import { loadEnv } from "vite";
import { vercelPreset } from "@vercel/react-router/vite";

import { blogPostPath, fetchBlogPosts } from "@yasserzakywafaa/client-core/web/framework";
import { prerenderPaths } from "./src/application/routes";
import { resolveBlogBuildApi } from "./src/application/shared/buildEnv";

/**
 * The Vite mode of this run (`--mode`/`-m`, else Vite's default for the
 * command), so the prerender reads the same env as the app.
 */
const viteMode = (argv = process.argv.slice(2)): string => {
  const i = argv.findIndex((arg) => arg === "--mode" || arg === "-m");
  const inline = argv.find((arg) => arg.startsWith("--mode="));
  return (
    (i >= 0 ? argv[i + 1] : inline?.slice("--mode=".length)) ??
    (argv[0] === "dev" ? "development" : "production")
  );
};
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
