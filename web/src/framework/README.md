# framework

Generic React Router 7 framework-mode helpers (SPA mode + build-time prerender).
Nothing in here knows about aodit: these files are written to move into
`@yasserzakywafaa/client-core` subpath exports later.

| Folder | Future export | Runs |
|--------|---------------|------|
| `react-router/` | `client-core/react-router` | browser + prerender (Node) |
| `vite/` | `client-core/vite` | build time (Node) |

`react-router`, `react-dom/server`, `@emotion/server` and `@react-router/dev`
would be optional peers there, since the Next.js apps also use client-core.
