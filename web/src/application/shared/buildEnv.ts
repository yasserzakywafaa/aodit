/**
 * Build-time settings shared by react-router.config.ts (Vite env) and the
 * prerender entry (import.meta.env). Node-safe: no browser globals.
 */
type BuildEnv = Record<string, string | undefined>;

export const resolveAppUrl = (env: BuildEnv): string => {
  const isDev =
    env.REACT_APP_ENV === "local" || env.REACT_APP_ENV === "development";
  return isDev ? "https://dev.aodit.ai" : "https://www.aodit.ai";
};

/**
 * API the build reads published blog posts from. None for local and on-prem
 * builds unless REACT_APP_BLOG_BUILD_API_URL is set.
 */
export const resolveBlogBuildApi = (env: BuildEnv): string =>
  env.REACT_APP_BLOG_BUILD_API_URL ||
  (env.REACT_APP_ON_PREM === "true"
    ? ""
    : env.REACT_APP_ENV === "production"
      ? env.REACT_APP_PROD_API_URL || "https://api.aodit.ai"
      : env.REACT_APP_ENV === "development"
        ? env.REACT_APP_DEV_API_URL || ""
        : "");
