import { defineConfig, loadEnv } from "vite";

import path from "node:path";
import { prerenderGlobals } from "./src/framework/vite/prerenderGlobals";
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
      // Bundled into the prerender build so prerenderGlobals can rewrite it
      // and its CSS/asset imports resolve.
      noExternal: ["@yasserzakywafaa/client-core"],
    },
    server: {
      port: Number(env.REACT_APP_PORT),
    },
    envPrefix: "REACT_APP_",
    resolve: {
      alias: {
        src: path.resolve(__dirname, "src"),
      },
    },
  };
});
