/**
 * True while React Router prerenders a page at build time (Node, no window).
 *
 * Replaces client-core's isPrerendering(), which reads
 * window.__PRERENDER_INJECTED: only vite-plugin-prerender's Puppeteer set it,
 * so in framework mode it is always false.
 */
export const isPrerendering = (): boolean => typeof window === "undefined";
