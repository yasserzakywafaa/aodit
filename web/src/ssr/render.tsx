/**
 * Server render of the blog pages with the same client-core components the app
 * uses (createBlogPages), so the HTML a crawler gets is the page users see.
 * Built by vite.ssr.config.ts into server-dist/ and used by api/blog.ts.
 */
import { BlogPageShellProps, BlogPost, BlogPostSummary, createBlogPages } from "@yasserzakywafaa/client-core/web/blog";
import { Route, Routes, StaticRouter } from "react-router-dom";

import { CacheProvider } from "@emotion/react";
import { I18nextProvider } from "react-i18next";
import { LocaleProvider } from "@yasserzakywafaa/client-core/web/i18n";
import { ALL_PUBLIC_SEGMENTS, routes } from "src/application/routes";
import { ThemeProvider } from "@mui/material/styles";
import arPage from "src/i18n/locales/ar/page.json";
import { blogConfig } from "src/Pages/Blog/blogConfig";
import createCache from "@emotion/cache";
import createEmotionServer from "@emotion/server/create-instance";
import dePage from "src/i18n/locales/de/page.json";
import enPage from "src/i18n/locales/en/page.json";
import frPage from "src/i18n/locales/fr/page.json";
import { getThemedTheme } from "src/application/shared/themes";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { renderToString } from "react-dom/server";

export const BLOG_LANGUAGES = ["en", "de", "fr", "ar"] as const;
export type BlogLanguage = (typeof BLOG_LANGUAGES)[number];
export const isBlogLanguage = (value: unknown): value is BlogLanguage => (BLOG_LANGUAGES as readonly string[]).includes(value as string);

const PAGE_TEXT: Record<BlogLanguage, object> = { en: enPage, de: dePage, fr: frPage, ar: arPage };

/** What the blog page handed its page shell: the app sets the head from this (Page → usePageSeo). */
export interface RenderedPage {
  title: string;
  noIndex: boolean;
  seo?: BlogPageShellProps["seo"];
}

export interface RenderResult {
  /** Goes inside the shell's <div class="blog-content">. */
  html: string;
  /** Emotion <style> tags for that HTML. */
  styles: string;
  page: RenderedPage;
}

export interface RenderInput {
  language: BlogLanguage;
  /** Omit for the blog index. */
  slug?: string;
  /** The post with its body; `null` when it doesn't exist (404). */
  post?: BlogPost | null;
  /** Published posts in this language, newest first (no bodies needed). */
  posts: BlogPostSummary[];
  nonce?: string;
}

const createI18n = (language: BlogLanguage) => {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: "en",
    resources: Object.fromEntries(BLOG_LANGUAGES.map((lang) => [lang, { page: PAGE_TEXT[lang] }])),
    ns: ["page"],
    defaultNS: "page",
    interpolation: { escapeValue: false },
    initAsync: false,
    react: { useSuspense: false },
  });
  return instance;
};

/**
 * client-core's blog reads its data the way the build's prerender hands it
 * over (window.__PRERENDER_INJECTED.blog.posts; see client-core blog/data.ts).
 * renderToString is synchronous, so the stand-in only exists for this call.
 */
const withInjectedPosts = <T,>(posts: (BlogPost | BlogPostSummary)[], render: () => T): T => {
  const scope = globalThis as { window?: unknown };
  if (scope.window !== undefined) return render();
  scope.window = { __PRERENDER_INJECTED: { blog: { posts } } };
  try {
    return render();
  } finally {
    delete scope.window;
  }
};

export const renderBlog = ({ language, slug, post, posts, nonce }: RenderInput): RenderResult => {
  let page: RenderedPage = { title: "", noIndex: false };
  // The shell already has the site's page around the blog; the server only draws the blog part.
  const CapturePage = ({ children, title, noIndex = false, seo }: BlogPageShellProps) => {
    page = { title, noIndex, seo };
    return <>{children}</>;
  };
  const { BlogIndexPage, BlogPostPage } = createBlogPages({ ...blogConfig, Page: CapturePage });

  const cache = createCache({ key: "css", nonce });
  const { extractCriticalToChunks, constructStyleTagsFromChunks } = createEmotionServer(cache);
  const i18n = createI18n(language);
  const path = slug ? `/${language}/${routes.blogPost(slug)}` : `/${language}/${routes.blog}`;
  const injected = [...(post ? [post] : []), ...posts.filter((other) => other.slug !== post?.slug)];

  const html = withInjectedPosts(injected, () =>
    renderToString(
      <CacheProvider value={cache}>
        <ThemeProvider theme={getThemedTheme("light", language === "ar" ? "rtl" : "ltr")}>
          <I18nextProvider i18n={i18n}>
            <StaticRouter location={path}>
              <LocaleProvider publicSegments={ALL_PUBLIC_SEGMENTS} i18n={i18n}>
                <Routes>
                  <Route path={`/:locale/${routes.blog}`} element={<BlogIndexPage />} />
                  <Route path={`/:locale/${routes.blog}/:slug`} element={<BlogPostPage />} />
                </Routes>
              </LocaleProvider>
            </StaticRouter>
          </I18nextProvider>
        </ThemeProvider>
      </CacheProvider>,
    ),
  );
  const styles = constructStyleTagsFromChunks(extractCriticalToChunks(html));
  return { html, styles, page };
};

export const publisher = () => blogConfig.publisher?.();
