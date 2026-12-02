import { BlogPageShellProps, createBlogPages } from "@yasserzakywafaa/client-core/web/blog";

import Page from "src/components/shared/Page/Page";
import { blogConfig } from "./blogConfig";

/*
 * The blog's list and post pages come from client-core; this is aodit's part.
 * Text: the package has it in every language, and the `blog.*` keys in
 * src/i18n/locales/<language>/page.json replace it (titles, SEO, call to action).
 * On Vercel the pages are also rendered on the server (api/blog.ts, src/ssr).
 */
/** The site's page shell; `blog-content` keeps the global link style (App.scss) off the blog's own links. */
const BlogPage = ({ children, ...props }: BlogPageShellProps) => (
  <Page {...props}>
    <div className="blog-content">{children}</div>
  </Page>
);

export const { BlogIndexPage, BlogPostPage } = createBlogPages({
  ...blogConfig,
  Page: BlogPage,
});
