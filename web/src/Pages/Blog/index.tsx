import { Box } from "@mui/material";
import { Palette, Theme, alpha } from "@mui/material/styles";
import { getBaseUrl, getImageUrl } from "src/shared/utils/schemaOrg";

import { PUBLIC_API_URL } from "src/application/shared/endpoints";
import { BlogPageShellProps, createBlogPages } from "@yasserzakywafaa/client-core/web/blog";

import Page from "src/components/shared/Page/Page";
import { routes } from "src/application/routes";
import { useBlogPrerenderHead } from "./useBlogPrerenderHead";

/*
 * The blog's list and post pages come from client-core; this is aodit's part.
 * Text: the package has it in every language, and the `blog.*` keys in
 * src/i18n/locales/<language>/page.json replace it (titles, SEO, call to action).
 */
/** The site's page shell; `blog-content` keeps the global link style (App.scss) off the blog's own links. */
const BlogPage = ({ children, ...props }: BlogPageShellProps) => (
  <Page {...props} prerenderHead={useBlogPrerenderHead(props.seo?.segment, publisher)}>
    <Box className="blog-content" sx={blogFrameSx}>
      {children}
    </Box>
  </Page>
);

/** The blog's CSS variables per scheme (client-core's frame, as CSS variables). */
const frameVars = (palette: Palette, isDark: boolean) => ({
  "--line": palette.divider,
  "--red": palette.primary.main,
  "--surface-panel": alpha(palette.text.primary, isDark ? 0.06 : 0.04),
  "--surface-hover": alpha(palette.text.primary, isDark ? 0.05 : 0.03),
  "--block-bg": isDark ? alpha(palette.primary.main, 0.12) : palette.text.primary,
  "--block-fg": isDark ? palette.text.primary : palette.background.default,
  "--block-body": isDark ? palette.text.secondary : alpha(palette.background.default, 0.72),
});

const blogFrameSx = (theme: Theme) => ({
  ...frameVars(theme.colorSchemes.dark!.palette, true),
  "--header-h": "64px",
  "--pad": { xs: "20px", md: "32px" },
  "--pad-cell": { xs: "20px", md: "28px" },
  border: "1px solid var(--line)",
  borderRadius: 1,
  overflow: "hidden",
  my: { xs: 2, md: 4 },
  ...theme.applyStyles("light", frameVars(theme.colorSchemes.light!.palette, false)),
});

/** The publisher in the posts' JSON-LD. */
const publisher = () => ({
  "@type": "Organization",
  name: "Swiss Lab of Intelligence (SwissLI AG)",
  url: getBaseUrl(),
  logo: getImageUrl("/icons/icon_512x512.png"),
});

export const { BlogIndexPage, BlogPostPage } = createBlogPages({
  apiUrl: PUBLIC_API_URL,
  siteUrl: getBaseUrl(),
  Page: BlogPage,
  homePath: routes.features,
  blogPath: routes.blog,
  // The call to action under each post books a demo.
  ctaPath: (localizedPath) => localizedPath(routes.demo),
  publisher,
  // The frame's colours are set above for both schemes.
  frame: false,
});
