import type { BlogPost } from "@yasserzakywafaa/client-core/web/blog";

/** A cut-down prerendered /en/blog, in the shape vite-plugin-prerender writes it. */
export const SHELL = `<!DOCTYPE html><html lang="en" dir="ltr"><head><meta charset="utf-8">
<title>Blog | aodit</title>
<meta name="description" content="Blog description">
<meta name="robots" content="index, follow">
<meta property="og:url" content="https://www.aodit.ai/en/blog">
<meta property="og:type" content="website">
<meta property="og:title" content="Blog | aodit">
<meta property="og:description" content="Blog description">
<meta name="twitter:title" content="Blog | aodit">
<meta name="twitter:description" content="Blog description">
<link rel="canonical" href="https://www.aodit.ai/en/blog">
<meta name="csp-nonce" content="abc123==">
<style data-emotion="css" nonce="abc123==">.css-shell{color:red}</style>
<link rel="alternate" hreflang="en" href="https://www.aodit.ai/en/blog"><link rel="alternate" hreflang="de" href="https://www.aodit.ai/de/blog"><link rel="alternate" hreflang="x-default" href="https://www.aodit.ai/en/blog">
<meta property="og:locale" content="en_US">
<script id="blog-breadcrumb-schema" type="application/ld+json" nonce="abc123==">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://www.aodit.ai/en"},{"@type":"ListItem","position":2,"name":"Blog","item":"https://www.aodit.ai/en/blog"}]}</script>
<script id="blog-schema" type="application/ld+json" nonce="abc123==">{"@context":"https://schema.org","@type":"Blog","name":"Blog","url":"https://www.aodit.ai/en/blog","inLanguage":"en","blogPost":[]}</script>
</head><body><div id="root"><header><div class="nav"><a href="/en">aodit</a></div></header><main><div class="blog-content"><div class="frame"><div><p>No posts yet.</p></div></div><script type="application/json" id="blog-data" nonce="abc123==">{"key":"list:en","data":[]}</script></div></main><footer><div>Footer</div></footer></div></body></html>`;

export const post = (overrides: Partial<BlogPost> = {}): BlogPost => ({
  language: "en",
  slug: "testing-ai-agents",
  title: "Testing AI agents",
  excerpt: "How to stress-test an AI agent.",
  tags: ["ai", "testing"],
  author: "Aodit",
  publishedAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
  readingMinutes: 4,
  seoTitle: "Testing AI agents under pressure",
  seoDescription: "A plan to stress-test AI agents.",
  body: "## Why test\n\nAgents **fail** under pressure.\n\n- one\n- two\n\n```ts\nconst a = 1;\n```\n",
  ...overrides,
});
