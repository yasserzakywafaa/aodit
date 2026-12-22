/**
 * Prefix guards for the whole API, mounted in server.ts before the routers:
 * every route under a protected prefix needs auth (and a role where noted)
 * unless it is listed as a public exception here.
 */
import END_POINTS from "../models/endpoints";
import { UserRole } from "../models/types";
import { authMiddleware } from "./authMiddleware";
import { createPrefixGuard, requireRole } from "@yasserzakywafaa/server-core";

const PUBLIC_PAYMENT_READS = new Set([
  END_POINTS.PAYMENTS.CONFIG,
  END_POINTS.PAYMENTS.GET_PRICES_LIST,
  END_POINTS.PAYMENTS.GET_PRODUCTS_LIST_WITH_PRICES,
]);

const adminOnly = requireRole(UserRole.admin, UserRole.super_admin);

export const apiGuard = createPrefixGuard([
  // Signed in for everything under /api/v1/dashboard.
  { prefix: "/api/v1/dashboard", handlers: [authMiddleware] },
  // Admin sections.
  { prefix: "/api/v1/dashboard/admin", handlers: [adminOnly] },
  { prefix: "/api/v1/dashboard/overview", handlers: [adminOnly] },
  {
    prefix: "/api/v1/dashboard/users",
    handlers: [adminOnly],
    // A user's own report count (dashboard overview); the route checks self-or-admin.
    except: [/^\/api\/v1\/dashboard\/users\/[^/]+\/reports\/count\/?$/i],
    exceptMethods: ["GET"],
  },
  // Payments: signed in, except the public pricing reads and the Stripe webhook (signature-verified).
  {
    prefix: "/api/v1/payments",
    handlers: [authMiddleware],
    except: [
      (request) => request.method === "GET" && PUBLIC_PAYMENT_READS.has(request.path.toLowerCase()),
      (request) => request.method === "POST" && request.path.toLowerCase() === END_POINTS.PAYMENTS.WEBHOOK,
    ],
  },
  { prefix: END_POINTS.PAYMENTS.GET_SUBSCRIPTION_DETAILS, handlers: [authMiddleware] },
  // Scheduling: admin only.
  { prefix: END_POINTS.SCHEDULE.GET_ALL_SCHEDULED_REPORTS, handlers: [authMiddleware, adminOnly] },
  { prefix: "/api/v1/test-schedule", handlers: [authMiddleware, adminOnly] },
]);
