import { type RouteConfig, route } from "@react-router/dev/routes";

/**
 * Stage 1: one catch-all route renders the existing app, whose declarative
 * <Routes> (src/application/AppContent.tsx) still do the matching. Pages can
 * move into this file one by one later.
 */
export default [route("*", "routes/app.tsx")] satisfies RouteConfig;
