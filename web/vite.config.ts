import { defineConfig, loadEnv } from "vite";

import path from "node:path";
import { prerenderGlobals } from "@yasserzakywafaa/client-core/web/framework/vite";
import { reactRouter } from "@react-router/dev/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "REACT_APP_");

  return {
    plugins: [
      prerenderGlobals(["@yasserzakywafaa/client-core"]),
      reactRouter(),
    ],
    // Emotion's css prop (was @vitejs/plugin-react's jsxImportSource).
    oxc: {
      jsx: { importSource: "@emotion/react" },
    },
    optimizeDeps: {
      include: ["@emotion/styled", "@emotion/react", "buffer"],
    },
    ssr: {
      // Bundled into the server build: client-core so prerenderGlobals can
      // rewrite it and its CSS/asset imports resolve; react-syntax-highlighter
      // because its "esm" files aren't marked as ES modules for Node.
      noExternal: ["@yasserzakywafaa/client-core", "react-syntax-highlighter"],
    },
    server: {
      port: Number(env.REACT_APP_PORT),
    },
    envPrefix: "REACT_APP_",
    resolve: {
      alias: {
        src: path.resolve(__dirname, "src"),
        // In v7 react-router-dom only re-exports react-router. Its CommonJS
        // build requires react-router/dom, which Vercel's file tracing leaves
        // out, so the server function crashed on every request.
        "react-router-dom": "react-router",
      },
    },
  };
});
