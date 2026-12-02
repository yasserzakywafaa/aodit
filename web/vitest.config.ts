import { defineConfig } from "vitest/config";

import path from "path";
import react from "@vitejs/plugin-react";

/** Unit tests (yarn test). Node only: they cover the server-rendered blog (src/ssr). */
export default defineConfig({
  plugins: [react({ jsxImportSource: "@emotion/react" })],
  envPrefix: "REACT_APP_",
  resolve: {
    alias: {
      src: path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    server: { deps: { inline: [/@yasserzakywafaa\/client-core/, /@mui\//] } },
  },
});
