/** The meta the prerender writes with the path a page was rendered for. */
export const PRERENDER_PATH_META = "x-prerender-path";

export const prerenderPathMeta = (pathname: string): string =>
  `<meta name="${PRERENDER_PATH_META}" content="${pathname.replace(/"/g, "&quot;")}" />`;

/**
 * True when the browser URL differs from the path the HTML was prerendered
 * for (an edge rewrite served another page's HTML), so a hydration mismatch
 * is expected and React's client re-render is the intended outcome.
 */
export const isPrerenderMismatch = (): boolean => {
  const meta = document.querySelector<HTMLMetaElement>(
    `meta[name="${PRERENDER_PATH_META}"]`,
  );
  const strip = (path: string) => path.replace(/\/+$/, "") || "/";
  return !!meta && strip(meta.content) !== strip(window.location.pathname);
};
