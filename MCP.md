# MCP connector: AI tools publish the blog

Claude, ChatGPT and other AI tools connect to the API over MCP and publish blog
posts. The AI writes the post; the app only checks it and saves it in the
`blogPosts` collection. The web app shows it at `/<language>/blog/<slug>`.

## Set up a new project

1. **Server env** (Railway or `.env`):
   - `MCP_KEYS="<key>"`: at least 32 characters (`openssl rand -hex 32`). With the SwissLII MCP Gateway one key is enough: the gateway is the only caller, and who may use which tool, and the post author, are set in the dashboard. With no author set, posts are signed with `MCP_SITE_NAME`. (`name:<key>` entries still work; the name is then the default byline.)
   - `MCP_SITE_NAME` and `MCP_SITE_ABOUT`: how the tools describe the site to the AI, so posts stay on topic.
   - How a published post reaches the site (`BLOG_CACHE_PURGE`):
     - `vercel` (recommended): blog pages and `/sitemap.xml` are rendered on demand on Vercel and cached by its CDN; a published change purges the `blog` cache tag, with no build. Needs `VERCEL_API_TOKEN` (a token with access to the team), `VERCEL_PROJECT_ID` and `VERCEL_TEAM_ID`. If one is missing, the server says so and uses the deploy hook.
     - `deploy-hook` (default, and the rollback): `VERCEL_DEPLOY_HOOK_URL` (Vercel → Project → Settings → Git → Deploy Hooks, branch `master`) rebuilds the site a few minutes after a published post changes.
   - Optional: `MCP_DAILY_POSTS` (default 20).
2. **Web env** (Vercel): `REACT_APP_PROD_API_URL` must point at the API; the blog function (`web/api/blog.mjs`) reads the posts from it on each uncached request. See "On-demand blog pages" below.
3. **Languages**: `BLOG_LANGUAGES=en,de,fr,ar` in the server env, same as the web locales.
4. **Look and links**: `web/src/Pages/Blog/blogConfig.ts` is the only project-specific blog file (API and site URLs, page shell, routes, and optionally where the call to action goes and the publisher). The look follows the MUI theme. Text the project changes (titles, SEO, call to action) is under `blog` in `web/src/i18n/locales/*/page.json`; the rest comes from client-core.

Everything else (server and pages) comes from server-core and client-core: upgrade the packages to get updates.

## On-demand blog pages (Vercel)

The build doesn't prerender posts, so it doesn't grow with the blog. Instead:

- `web/vercel.json` sends `/<language>/blog`, `/<language>/blog/<slug>` and `/sitemap.xml` to `web/api/blog.mjs`.
- The function reads the post(s) from the blog API and renders client-core's blog pages on the server (`web/src/ssr`, built into `web/server-dist/blog.mjs` by `yarn build:ssr` after the client build). The content goes into the prerendered `/<language>/blog` page, so the header, footer and head match the rest of the site, and the head gets the post's title, description, canonical, Open Graph and JSON-LD.
- Responses: `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` and `Vercel-Cache-Tag: blog,…`. Unknown posts are a real 404 (cached 60 s). If the API is down: 503, not cached, and the CDN keeps serving the last good page.
- On publish (`BLOG_CACHE_PURGE=vercel`) the server invalidates the `blog` tag: the next visit gets the new page.
- Tests: `cd web && yarn test`; `cd server && yarn test`.

## Connect (no code)

Recommended: paste `https://<api-domain>/mcp/<key>` once in the SwissLII dashboard (Products → AODIT → Blog tools) and connect AI tools to the gateway. Connecting directly also still works; the link works like a password.

- **Claude** (claude.ai or desktop): Settings → Connectors → Add custom connector → paste the link.
- **ChatGPT**: Settings → Apps & Connectors → Advanced → Developer mode → Create → paste the link, Authentication "No authentication".
- **Claude Code**: `claude mcp add --transport http <name> https://<api-domain>/mcp/<key>`

Then ask, for example: *"Write a 1,200-word post about … and publish it on the blog."*

## Tools

| Tool | What it does |
|---|---|
| `create_post` | Saves a new post (Markdown). Published unless `publish: false`. |
| `update_post` | Changes fields; `publish` true/false publishes or hides it. |
| `list_posts` | Newest posts (no body), to avoid repeating topics. |
| `get_post` | One post with its body. |
| `delete_post` | Deletes a post for good. |

### GA4 reports

GA4 numbers now come from the SwissLII MCP Gateway (property and Google key set in the dashboard), so this server needs no GA4 settings.

Titles not in Latin letters (e.g. Arabic) need a `slug` in Latin letters; the tool tells the AI so.

## Protection

- Unknown or missing key → 401. Remove someone's entry from `MCP_KEYS` and redeploy to revoke them.
- 300 requests per 15 minutes per key; `MCP_DAILY_POSTS` new posts per key per 24 hours.
- Every post stores `author` and `updatedBy`; the server log records each change.
- Scripts, iframes, forms, inline event handlers and `javascript:` links are refused; the page drops raw HTML when it renders.

## Where the code is

- **Server: `@yasserzakywafaa/server-core` ≥ 0.8.0** (`createBlogMcp`): MCP endpoint, keys, rate limit (in MongoDB), tools, storage, checks, the Vercel rebuild and the public read API. The app adds one line: `app.use(createBlogMcp({ getDb: () => database, siteUrl: CONFIG.APP_URL }))`, plus `@modelcontextprotocol/sdk` and `zod`. See the server-core README for every option.
- **Web: `@yasserzakywafaa/client-core` ≥ 0.10.0** (`/web/blog`, `createBlogPages`): list and post pages, Markdown rendering (tables, code, quotes, task lists). The app's only file is `web/src/Pages/Blog/index.tsx` (API and site URLs, page shell, routes); its `blog.*` keys in `page.json` replace the package's default text.
- `web/vite.config.ts`: prerenders each post and adds it to the sitemap.
