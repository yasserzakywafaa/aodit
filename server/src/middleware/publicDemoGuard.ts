/**
 * Abuse protection for POST /api/v1/public/demo/start (each start runs AI
 * calls): per-IP hourly limit + global daily cap in MongoDB (holds across
 * instances), then Cloudflare Turnstile when DEMO_TURNSTILE_REQUIRED=true and
 * TURNSTILE_SECRET_KEY is set (the web app must then send `turnstileToken`).
 */
import {
  createMongoRateLimitStore,
  createRateLimiter,
  createTurnstileVerifier,
  type RateLimitStore,
} from "@yasserzakywafaa/server-core";
import type { RequestHandler } from "express";
import type { Db } from "mongodb";

import CONFIG from "../config";
import { database } from "../models/mongoDb";
import { isValidDemoStartBody } from "../controllers/PublicDemoController";

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

export interface PublicDemoGuardOptions {
  getDb: () => Db | Promise<Db>;
  /** Starts per IP per hour (default 5). */
  perIpPerHour?: number;
  /** Starts per day across all visitors (default 200). */
  dailyCap?: number;
  turnstileSecretKey?: string;
  requireTurnstile?: boolean;
  /** Tests: swap MongoDB for memory. */
  store?: RateLimitStore;
  /** Only valid bodies count toward the daily cap (default: all). */
  isValidRequest?: (body: Record<string, unknown>) => boolean;
}

const errorBody = (message: string, code: string) => ({ error: message, message, code });

export const createPublicDemoGuard = ({
  getDb,
  perIpPerHour = 5,
  dailyCap = 200,
  turnstileSecretKey,
  requireTurnstile = false,
  store,
  isValidRequest = () => true,
}: PublicDemoGuardOptions): RequestHandler => {
  const counters = store ?? createMongoRateLimitStore({ getDb, collectionName: "rateLimits" });
  const perIp = createRateLimiter({ store: counters, windowMs: HOUR_MS, max: perIpPerHour, prefix: "demo-start:ip:" });
  const global = createRateLimiter({ store: counters, windowMs: DAY_MS, max: dailyCap, prefix: "demo-start:all:" });
  const verify =
    requireTurnstile && turnstileSecretKey
      ? createTurnstileVerifier({ secretKey: turnstileSecretKey })
      : undefined;
  if (requireTurnstile && !turnstileSecretKey) {
    console.warn("⚠️ DEMO_TURNSTILE_REQUIRED is on but TURNSTILE_SECRET_KEY is empty; demo starts are refused.");
  }

  /** false = over the limit (429 sent). Store errors allow the request. */
  const consume = async (limiter: typeof perIp, key: string, response: Parameters<RequestHandler>[1]) => {
    try {
      const result = await limiter.hit(key);
      if (!result.allowed) {
        response.setHeader("Retry-After", String(result.retryAfterSeconds));
        response.status(429).json(errorBody("Too many demo requests. Please try again later.", "rate-limited"));
        return false;
      }
    } catch (error) {
      // Store down: the express-rate-limit burst limit on the route still applies.
      console.warn("⚠️ Demo rate-limit store failed; allowing request.", (error as Error)?.message);
    }
    return true;
  };

  return async (request, response, next) => {
    // request.ip honours `trust proxy` (set in server.ts); raw forwarding
    // headers are not trusted, a client could send a new one per request.
    const ip = request.ip || request.socket?.remoteAddress || "unknown";
    if (!(await consume(perIp, ip, response))) return;

    if (requireTurnstile) {
      if (!verify) {
        response.status(503).json(errorBody("Demo is temporarily unavailable.", "verification-unavailable"));
        return;
      }
      const result = await verify((request.body ?? {}).turnstileToken, { remoteIp: ip });
      if (!result.success) {
        response.status(403).json(errorBody("Verification failed. Please try again.", "verification-failed"));
        return;
      }
    }

    // The shared daily cap only counts starts that will run: invalid bodies go
    // on to the controller's 400 without using up everyone's quota.
    if (isValidRequest(request.body ?? {}) && !(await consume(global, "all", response))) return;
    next();
  };
};

let cached: RequestHandler | undefined;

/** Lazily built so the DB handle exists by the first request. */
export const publicDemoGuard: RequestHandler = (request, response, next) => {
  cached ??= createPublicDemoGuard({
    getDb: () => database,
    perIpPerHour: Number(process.env.DEMO_STARTS_PER_IP_PER_HOUR) || 5,
    dailyCap: Number(process.env.DEMO_STARTS_PER_DAY) || 200,
    turnstileSecretKey: CONFIG.TURNSTILE_SECRET_KEY,
    requireTurnstile: process.env.DEMO_TURNSTILE_REQUIRED === "true",
    isValidRequest: isValidDemoStartBody,
  });
  return cached(request, response, next);
};
