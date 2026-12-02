import { getBaseUrl, getImageUrl } from "src/shared/utils/schemaOrg";

import type { BlogConfig } from "@yasserzakywafaa/client-core/web/blog";
import { PUBLIC_API_URL } from "src/application/shared/endpoints";
import { routes } from "src/application/routes";

/**
 * aodit's blog settings, shared by the app (Blog/index.tsx) and the server
 * render of the blog pages (src/ssr), so both draw the same pages.
 */
export const blogConfig: Omit<BlogConfig, "Page"> = {
  apiUrl: PUBLIC_API_URL,
  siteUrl: getBaseUrl(),
  homePath: routes.features,
  blogPath: routes.blog,
  // The call to action under each post books a demo.
  ctaPath: (localizedPath) => localizedPath(routes.demo),
  // The publisher in the posts' JSON-LD.
  publisher: () => ({
    "@type": "Organization",
    name: "Swiss Lab of Intelligence (SwissLI AG)",
    url: getBaseUrl(),
    logo: getImageUrl("/icons/icon_512x512.png"),
  }),
};
