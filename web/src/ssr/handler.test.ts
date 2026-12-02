import type { BlogPost, BlogPostSummary } from "@yasserzakywafaa/client-core/web/blog";
import { BLOG_CACHE_CONTROL, NOT_FOUND_CACHE_CONTROL, createBlogHandler } from "./handler";
import { SHELL, post } from "./testFixtures";
import { describe, expect, it, vi } from "vitest";

import { readJsonLd } from "./blogHtml";

const summary = ({ body: _body, ...rest }: BlogPost): BlogPostSummary => rest;

/** The blog API (server-core createBlogMcp) over a list of published posts. */
const fakeApi = (posts: BlogPost[]) =>
  vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    const one = url.pathname.match(/^\/api\/v1\/blog\/posts\/([a-z]{2})\/([^/]+)$/);
    if (one) {
      const found = posts.find((p) => p.language === one[1] && p.slug === one[2]);
      return found ? Response.json({ post: found }) : Response.json({ error: "not found" }, { status: 404 });
    }
    if (url.pathname === "/api/v1/blog/posts") {
      const language = url.searchParams.get("language");
      const limit = Number(url.searchParams.get("limit") ?? 50);
      return Response.json({ posts: posts.filter((p) => !language || p.language === language).slice(0, limit).map(summary) });
    }
    return new Response("nope", { status: 500 });
  });

const setup = (posts: BlogPost[], fetchImpl: typeof fetch = fakeApi(posts) as unknown as typeof fetch) =>
  createBlogHandler({
    apiUrl: "https://api.aodit.ai",
    siteUrl: "https://www.aodit.ai",
    shells: { en: SHELL },
    sitemapPaths: ["/en", "/en/blog", "/ch"],
    fetchImpl,
    logger: { error: () => undefined },
  });

const get = (handler: ReturnType<typeof setup>, query: string) => handler(new Request(`https://www.aodit.ai/api/blog?${query}`));

const second = post({ slug: "second-post", title: "Second post", seoTitle: undefined, publishedAt: "2026-11-30T09:00:00.000Z", updatedAt: "2026-11-30T09:00:00.000Z" });

describe("blog post", () => {
  it("is server-rendered HTML with the post's head, its text, and CDN cache headers", async () => {
    const response = await get(setup([post(), second]), "lang=en&slug=testing-ai-agents");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(BLOG_CACHE_CONTROL);
    expect(response.headers.get("vercel-cache-tag")).toBe("blog,blog-post-en-testing-ai-agents");
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const html = await response.text();
    // Head, in the raw HTML.
    expect(html).toContain("<title>Testing AI agents under pressure</title>");
    expect(html).toContain('<link rel="canonical" href="https://www.aodit.ai/en/blog/testing-ai-agents">');
    expect(html).toContain('<meta name="description" content="A plan to stress-test AI agents.">');
    expect(readJsonLd(html, "blog-post-schema")).toMatchObject({ headline: "Testing AI agents", wordCount: expect.any(Number) });
    // Body, drawn by client-core's components inside the site's shell.
    expect(html).toMatch(/<h1[^>]*>Testing AI agents<\/h1>/);
    expect(html).toMatch(/<h2[^>]*id="why-test"[^>]*>/);
    expect(html).toContain("Agents <strong");
    expect(html).toContain('href="/en/blog/second-post"');
    expect(html).toContain('<header><div class="nav">');
    expect(html).toContain("<footer>");
    // Emotion styles for that markup, with the page's nonce.
    expect(html).toMatch(/<style data-emotion="css [^"]+" nonce="abc123==">/);
    // The app starts from the same data (no API call before first paint).
    expect(html).toContain('id="blog-data"');
    expect(html).toContain('"key":"post:en/testing-ai-agents"');
  });

  it("is a real 404, noindex, for an unknown slug", async () => {
    const response = await get(setup([post()]), "lang=en&slug=no-such-post");
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe(NOT_FOUND_CACHE_CONTROL);
    const html = await response.text();
    expect(html).toContain('<meta name="robots" content="noindex, follow">');
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain("404");
  });

  it("shows a post published after the deploy without a build", async () => {
    const posts = [post()];
    const handler = setup(posts);
    expect((await get(handler, "lang=en&slug=new-post")).status).toBe(404);
    posts.unshift(post({ slug: "new-post", title: "Brand new post", seoTitle: undefined }));
    const response = await get(handler, "lang=en&slug=new-post");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("<title>Brand new post</title>");
  });

  it("answers 503, not cached, when the API is down, with the bare shell", async () => {
    const response = await get(setup([], vi.fn(async () => new Response("down", { status: 502 })) as unknown as typeof fetch), "lang=en&slug=testing-ai-agents");
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const html = await response.text();
    expect(html).toContain('<div class="nav">');
    expect(html).not.toContain('id="blog-data"');
  });

  it("rejects languages and slugs the routes never send", async () => {
    const handler = setup([post()]);
    expect((await get(handler, "lang=xx&slug=testing-ai-agents")).status).toBe(404);
    expect((await get(handler, "lang=en&slug=..%2Fsecret")).status).toBe(404);
    expect((await get(handler, "lang=de")).status).toBe(503); // no shell for de in this test
  });
});

describe("blog index", () => {
  it("lists the posts, newest first, with the shell's head", async () => {
    const response = await get(setup([post(), second]), "lang=en");
    expect(response.status).toBe(200);
    expect(response.headers.get("vercel-cache-tag")).toBe("blog,blog-index-en");
    const html = await response.text();
    expect(html).toContain("<title>Blog | aodit</title>");
    expect(html.indexOf('href="/en/blog/testing-ai-agents"')).toBeLessThan(html.indexOf('href="/en/blog/second-post"'));
    expect(readJsonLd<{ blogPost: unknown[] }>(html, "blog-schema")?.blogPost).toHaveLength(2);
    expect(html).not.toContain("No posts yet.");
  });
});

describe("sitemap", () => {
  it("lists every published post from the API", async () => {
    const response = await get(setup([post(), second]), "sitemap=1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(response.headers.get("vercel-cache-tag")).toBe("blog,sitemap");
    const xml = await response.text();
    expect(xml).toContain("<loc>https://www.aodit.ai/en/blog</loc>");
    expect(xml).toContain("<loc>https://www.aodit.ai/en/blog/testing-ai-agents</loc>");
    expect(xml).toContain("<loc>https://www.aodit.ai/en/blog/second-post</loc>");
  });
});
