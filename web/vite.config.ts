import { defineConfig, loadEnv } from "vite";

import path from "node:path";
import {
  REACT_ROUTER_DOM_ALIAS,
  prerenderGlobals,
} from "@yasserzakywafaa/client-core/web/framework/vite";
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
      // Bundled into the server build (prerenderGlobals adds client-core):
      // react-syntax-highlighter's "esm" files aren't marked as ES modules
      // for Node.
      noExternal: ["react-syntax-highlighter"],
    },
    server: {
      port: Number(env.REACT_APP_PORT),
    },
    envPrefix: "REACT_APP_",
    resolve: {
      alias: {
        src: path.resolve(__dirname, "src"),
        // Vercel's file tracing misses react-router-dom's CommonJS deps.
        ...REACT_ROUTER_DOM_ALIAS,
      },
    },
  };
});
