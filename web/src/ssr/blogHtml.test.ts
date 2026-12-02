import {
  applyIndexHead,
  applyNotFoundHead,
  applyPostHead,
  buildSitemap,
  cspNonce,
  readJsonLd,
  replaceBlogContent,
  setMeta,
} from "./blogHtml";
import { describe, expect, it } from "vitest";
import { SHELL, post } from "./testFixtures";

const ORIGIN = "https://www.aodit.ai";
const count = (html: string, text: string) => html.split(text).length - 1;

describe("replaceBlogContent", () => {
  it("replaces everything inside blog-content, nested divs included, and keeps the page around it", () => {
    const html = replaceBlogContent(SHELL, "<article>New</article>");
    expect(html).toContain('<div class="blog-content"><article>New</article></div></main><footer>');
    expect(html).not.toContain("No posts yet.");
    expect(html).toContain('<div class="nav"><a href="/en">aodit</a></div>');
  });

  it("fails loudly on a shell without the content element", () => {
    expect(() => replaceBlogContent("<html><body></body></html>", "x")).toThrow(/blog-content/);
  });
});

describe("setMeta", () => {
  it("replaces, adds and removes tags", () => {
    expect(setMeta(SHELL, "name", "description", "New")).toContain('<meta name="description" content="New">');
    expect(count(setMeta(SHELL, "name", "description", "New"), 'name="description"')).toBe(1);
    expect(setMeta(SHELL, "property", "article:author", "A")).toContain('<meta property="article:author" content="A"></head>');
    expect(setMeta(SHELL, "name", "description")).not.toContain('name="description"');
  });
});

describe("applyPostHead", () => {
  const html = applyPostHead(SHELL, { origin: ORIGIN, post: post(), path: "/en/blog/testing-ai-agents", nonce: cspNonce(SHELL), publisher: { "@type": "Organization", name: "SwissLI" } });

  it("sets the title, description, canonical and Open Graph of the post", () => {
    expect(html).toContain("<title>Testing AI agents under pressure</title>");
    expect(html).toContain('<meta name="description" content="A plan to stress-test AI agents.">');
    expect(html).toContain('<link rel="canonical" href="https://www.aodit.ai/en/blog/testing-ai-agents">');
    expect(html).toContain('<meta property="og:url" content="https://www.aodit.ai/en/blog/testing-ai-agents">');
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<meta property="article:published_time" content="2026-12-01T09:00:00.000Z">');
    expect(html).toContain('<meta name="twitter:title" content="Testing AI agents under pressure">');
    expect(count(html, 'rel="canonical"')).toBe(1);
  });

  it("drops the hreflang alternates and the index JSON-LD", () => {
    expect(html).not.toContain("hreflang");
    expect(readJsonLd(html, "blog-schema")).toBeUndefined();
    expect(readJsonLd(html, "blog-breadcrumb-schema")).toBeUndefined();
  });

  it("adds BlogPosting and breadcrumb JSON-LD with the ids the app uses, and the page nonce", () => {
    expect(readJsonLd(html, "blog-post-schema")).toMatchObject({
      "@type": "BlogPosting",
      headline: "Testing AI agents",
      keywords: "ai, testing",
      url: "https://www.aodit.ai/en/blog/testing-ai-agents",
      publisher: { name: "SwissLI" },
    });
    expect(readJsonLd<{ itemListElement: { name: string; position: number }[] }>(html, "blog-post-breadcrumb-schema")?.itemListElement.map((item) => item.name)).toEqual([
      "Home",
      "Blog",
      "Testing AI agents",
    ]);
    expect(html).toContain('<script id="blog-post-schema" type="application/ld+json" nonce="abc123==">');
  });

  it("escapes text from the post", () => {
    const hostile = applyPostHead(SHELL, {
      origin: ORIGIN,
      post: post({ title: 'Bad </script><script>alert(1)</script>', seoTitle: '"><img src=x onerror=alert(1)>', seoDescription: "</title>" }),
      path: "/en/blog/testing-ai-agents",
      publisher: {},
    });
    expect(hostile).not.toContain("<script>alert(1)");
    expect(hostile).not.toContain("<img src=x");
    expect(hostile).toContain("<title>&quot;&gt;&lt;img src=x onerror=alert(1)&gt;</title>");
  });
});

describe("applyIndexHead", () => {
  it("keeps the shell's head and fills the Blog JSON-LD with the posts", () => {
    const html = applyIndexHead(SHELL, { origin: ORIGIN, language: "en", posts: [post()] });
    expect(html).toContain("<title>Blog | aodit</title>");
    expect(html).toContain('hreflang="de"');
    expect(readJsonLd<{ blogPost: { url: string }[] }>(html, "blog-schema")?.blogPost).toEqual([
      expect.objectContaining({ url: "https://www.aodit.ai/en/blog/testing-ai-agents", headline: "Testing AI agents" }),
    ]);
  });
});

describe("applyNotFoundHead", () => {
  it("is noindex, without canonical, description or alternates", () => {
    const html = applyNotFoundHead(SHELL, "Post not found");
    expect(html).toContain("<title>Post not found</title>");
    expect(html).toContain('<meta name="robots" content="noindex, follow">');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('name="description"');
    expect(html).not.toContain("hreflang");
  });
});

describe("buildSitemap", () => {
  it("lists the site's pages, then every post, like the build's sitemap", () => {
    const xml = buildSitemap(ORIGIN, ["/en", "/en/pricing", "/ch"], [post(), { language: "en", slug: "BAD slug", updatedAt: "x" }], "2026-12-02T00:00:00.000Z");
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset /);
    expect(xml).toContain("<loc>https://www.aodit.ai/en/pricing</loc>\n    <lastmod>2026-12-02T00:00:00.000Z</lastmod>\n    <priority>0.7</priority>");
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="en-CH" href="https://www.aodit.ai/ch" />');
    expect(xml).toContain("<loc>https://www.aodit.ai/en/blog/testing-ai-agents</loc>\n    <lastmod>2026-12-01T09:00:00.000Z</lastmod>\n    <priority>0.6</priority>");
    expect(xml).not.toContain("BAD slug");
  });
});
