import { Plugin, defineConfig } from "vite";

import fs from "node:fs";
import path from "path";
import react from "@vitejs/plugin-react";

const BLOG_LANGUAGES = ["en", "de", "fr", "ar"];

/**
 * `virtual:blog-shells`: the prerendered blog index of each language, read from
 * dist/ after the client build and its postbuild (nonce) step. The server
 * render puts the blog content into them, so they ship inside the bundle.
 */
function blogShells(): Plugin {
  const id = "virtual:blog-shells";
  return {
    name: "blog-shells",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return undefined;
      const shells: Record<string, string> = {};
      for (const language of BLOG_LANGUAGES) {
        const file = path.join(__dirname, "dist", language, "blog", "index.html");
        if (fs.existsSync(file)) shells[language] = fs.readFileSync(file, "utf8");
      }
      if (!Object.keys(shells).length) {
        throw new Error("[blog-ssr] No prerendered dist/<language>/blog/index.html: run the client build first");
      }
      console.log(`[blog-ssr] Blog shells: ${Object.keys(shells).join(", ")}`);
      return `export default ${JSON.stringify(shells)};`;
    },
  };
}

/**
 * Server bundle for the on-demand blog pages (api/blog.ts): one ES module with
 * every dependency inside, written to server-dist/blog.mjs. Runs after
 * `vite build` (see package.json postbuild).
 */
export default defineConfig({
  plugins: [react({ jsxImportSource: "@emotion/react" }), blogShells()],
  envPrefix: "REACT_APP_",
  resolve: {
    alias: {
      src: path.resolve(__dirname, "src"),
    },
  },
  ssr: {
    noExternal: true,
    target: "node",
  },
  build: {
    ssr: "src/ssr/entry.ts",
    outDir: "server-dist",
    emptyOutDir: true,
    copyPublicDir: false,
    target: "node20",
    minify: false,
    sourcemap: false,
    rollupOptions: {
      output: { entryFileNames: "blog.mjs", format: "es", inlineDynamicImports: true },
    },
  },
});
