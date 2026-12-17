import type { Plugin } from "vite";

/**
 * Lets browser code that reads `window.__PRERENDER_INJECTED` (data injected
 * for prerendering, e.g. client-core's blog posts) run while React Router
 * prerenders in Node: rewrites it to `globalThis.__PRERENDER_INJECTED`, which
 * is the same object in the browser. The prerender sets the global before
 * rendering (see setPrerenderInjected).
 *
 * Applies to the given packages only, and only to the server build.
 */
export const prerenderGlobals = (packages: string[]): Plugin => ({
  name: "prerender-globals",
  enforce: "pre",
  applyToEnvironment: (environment) => environment.name === "ssr",
  transform(code, id) {
    if (!packages.some((name) => id.includes(`/node_modules/${name}/`))) return;
    if (!code.includes("window.__PRERENDER_INJECTED")) return;
    return {
      code: code.replace(
        /window\.__PRERENDER_INJECTED/g,
        "globalThis.__PRERENDER_INJECTED",
      ),
      map: null,
    };
  },
});
