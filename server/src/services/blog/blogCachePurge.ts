/**
 * After a published post changes, the website must show it. Two ways:
 * - "deploy-hook" (default): rebuild the site through VERCEL_DEPLOY_HOOK_URL
 *   (server-core schedules it), as before on-demand blog pages.
 * - "vercel": the blog pages are rendered on demand and cached by Vercel's
 *   CDN (web/api/blog.mjs); purge their "blog" cache tag instead, no build.
 * Rollback: BLOG_CACHE_PURGE=deploy-hook (or unset) brings the rebuild back.
 */
export type BlogPurgeMode = "deploy-hook" | "vercel";

export interface BlogPurgeLogger {
  info: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

export interface VercelPurgeOptions {
  token: string;
  projectId: string;
  teamId?: string;
  /** Cache tags to invalidate; the blog function tags every response "blog". */
  tags?: string[];
  /** Wait after the last change, so a burst of edits makes one purge (default 5 s). */
  delayMs?: number;
  fetchImpl?: typeof fetch;
  logger?: BlogPurgeLogger;
}

export const BLOG_CACHE_TAG = "blog";

/**
 * Invalidates the blog's CDN cache tag (Vercel REST: POST /v1/edge-cache/invalidate-by-tags).
 * Cached pages turn stale: the next visit gets the new page (refreshed in the background).
 */
export const createVercelBlogPurge = ({ token, projectId, teamId, tags = [BLOG_CACHE_TAG], delayMs = 5_000, fetchImpl = fetch, logger = console }: VercelPurgeOptions) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reasons = new Set<string>();

  const purgeNow = async (why: string): Promise<boolean> => {
    const query = new URLSearchParams({ projectIdOrName: projectId, ...(teamId && { teamId }) });
    try {
      const response = await fetchImpl(`https://api.vercel.com/v1/edge-cache/invalidate-by-tags?${query}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      logger.info(`🧹 Blog: CDN cache purged, tags ${tags.join(",")} (${why})`);
      return true;
    } catch (error) {
      logger.error(`❌ Blog: CDN cache purge failed (${why}):`, (error as Error).message);
      return false;
    }
  };

  const schedule = (reason: string): void => {
    reasons.add(reason);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      const why = [...reasons].join(", ");
      reasons.clear();
      void purgeNow(why);
    }, delayMs);
    (timer as { unref?: () => void }).unref?.();
  };

  return { schedule, purgeNow };
};

type Env = Record<string, string | undefined>;

/**
 * The createBlogMcp options for the chosen mode. In "vercel" mode the deploy
 * hook is turned off and published changes purge the cache; if the Vercel
 * settings are missing, it stays on the deploy hook and says so.
 */
export const blogPublishOptions = (env: Env = process.env, logger: BlogPurgeLogger = console): { deployHookUrl?: string; onPublishedChange?: (reason: string) => void } => {
  const mode = (env.BLOG_CACHE_PURGE || "deploy-hook").trim().toLowerCase() as BlogPurgeMode;
  if (mode !== "vercel") {
    if (mode !== "deploy-hook") logger.error(`❌ Blog: unknown BLOG_CACHE_PURGE "${mode}", using the deploy hook`);
    return {};
  }
  const token = env.VERCEL_API_TOKEN;
  const projectId = env.VERCEL_PROJECT_ID;
  if (!token || !projectId) {
    logger.error("❌ Blog: BLOG_CACHE_PURGE=vercel needs VERCEL_API_TOKEN and VERCEL_PROJECT_ID; using the deploy hook");
    return {};
  }
  const purge = createVercelBlogPurge({ token, projectId, teamId: env.VERCEL_TEAM_ID || undefined, logger });
  logger.info("ℹ️  Blog: published changes purge the Vercel CDN cache (no site rebuild)");
  // An empty hook URL turns server-core's rebuild off.
  return { deployHookUrl: "", onPublishedChange: purge.schedule };
};
