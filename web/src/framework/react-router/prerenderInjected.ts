/**
 * Data the prerender hands to browser code through
 * window.__PRERENDER_INJECTED (globalThis in Node; see the prerenderGlobals
 * Vite plugin). Same shape vite-plugin-prerender's `inject` option had.
 */
export const setPrerenderInjected = (data: Record<string, unknown>) => {
  (globalThis as unknown as { __PRERENDER_INJECTED?: unknown }).__PRERENDER_INJECTED =
    data;
};
