import { type RouteConfig, index, route } from "@react-router/dev/routes";

/**
 * Stage 1: "/" redirects to the visitor's locale; every other path renders
 * the existing app, whose declarative <Routes> (src/application/AppContent.tsx)
 * still do the matching. Pages can move into this file one by one later.
 */
export default [
  index("routes/localeRedirect.tsx"),
  route("*", "routes/app.tsx"),
] satisfies RouteConfig;
