export interface BuildBlogPost {
  language: string;
  slug: string;
  title: string;
  excerpt: string;
  updatedAt: string;
}

const CACHE_KEY = Symbol.for("framework.buildBlogPosts");

/**
 * Published blog posts (with bodies) from the API, once per build process:
 * the prerender list, the sitemap and the page render all read the same
 * fetch. Without an API, or if it can't be reached, the build goes on
 * without posts (their pages still load from the API in the browser).
 */
export const fetchBuildBlogPosts = (api: string): Promise<BuildBlogPost[]> => {
  const store = globalThis as unknown as Record<symbol, Promise<BuildBlogPost[]>>;
  store[CACHE_KEY] ??= load(api);
  return store[CACHE_KEY];
};

const load = async (api: string): Promise<BuildBlogPost[]> => {
  if (!api) {
    console.log("[blog] No API for this build: no posts prerendered");
    return [];
  }
  try {
    const response = await fetch(
      `${api.replace(/\/$/, "")}/api/v1/blog/posts?limit=500&includeBody=1`,
      { signal: AbortSignal.timeout(20_000) },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { posts } = (await response.json()) as { posts: BuildBlogPost[] };
    const safe = posts.filter(
      (post) =>
        /^[a-z]{2}$/.test(post.language) && /^[a-z0-9-]{1,80}$/.test(post.slug),
    );
    console.log(`[blog] ${safe.length} published post(s) to prerender`);
    return safe;
  } catch (error) {
    console.warn(
      `[blog] Couldn't load posts from ${api} (${(error as Error).message}); building without them`,
    );
    return [];
  }
};

export const blogPostPath = (post: Pick<BuildBlogPost, "language" | "slug">) =>
  `/${post.language}/blog/${post.slug}`;
