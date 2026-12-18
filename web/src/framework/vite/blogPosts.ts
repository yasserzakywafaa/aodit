export interface BuildBlogPost {
  language: string;
  slug: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  /** The article (HTML); the list pages leave it out. */
  body?: string;
}

const CACHE_KEY = Symbol.for("framework.blogPosts");

interface Cached {
  at: number;
  posts: Promise<BuildBlogPost[]>;
}

/**
 * Published blog posts (with bodies) from the API, shared by every caller in
 * the process: the prerender list, the sitemap and the page render read the
 * same fetch. `maxAgeMs` (default: the whole build) lets a server refresh
 * them. Without an API, or if it can't be reached, callers get the last
 * posts it had (none on a first failure): pages still load in the browser.
 */
export const fetchBlogPosts = (
  api: string,
  { maxAgeMs = Number.POSITIVE_INFINITY }: { maxAgeMs?: number } = {},
): Promise<BuildBlogPost[]> => {
  const store = globalThis as unknown as Record<symbol, Cached | undefined>;
  const cached = store[CACHE_KEY];
  if (cached && Date.now() - cached.at < maxAgeMs) return cached.posts;
  const previous = cached?.posts ?? Promise.resolve([]);
  const posts = load(api).then((loaded) => loaded ?? previous);
  store[CACHE_KEY] = { at: Date.now(), posts };
  return posts;
};

const load = async (api: string): Promise<BuildBlogPost[] | null> => {
  if (!api) {
    console.log("[blog] No blog API configured: no posts");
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
    console.log(`[blog] ${safe.length} published post(s)`);
    return safe;
  } catch (error) {
    console.warn(
      `[blog] Couldn't load posts from ${api} (${(error as Error).message})`,
    );
    return null;
  }
};

export const blogPostPath = (post: Pick<BuildBlogPost, "language" | "slug">) =>
  `/${post.language}/blog/${post.slug}`;

/** "/en/blog" or "/en/blog/some-post": the pages rendered with fresh posts. */
export const isBlogPath = (pathname: string) =>
  /^\/[a-z]{2}\/blog(\/[a-z0-9-]+)?\/?$/.test(pathname);
