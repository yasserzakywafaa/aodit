import {
  createFormGuard,
  createMongoRateLimitStore,
  createRateLimiter,
  createTurnstileVerifier,
  getClientIp,
  type RateLimitStore,
} from "@yasserzakywafaa/server-core";
import type { Db } from "mongodb";
import type { RequestHandler } from "express";

import CONFIG from "../config";
import type { ContactGuardOptions } from "./contactGuard";

/** Keep lead-magnet requests small; this endpoint only needs an email and security fields. */
const MAX_BODY_BYTES = 8 * 1024;
const DAY_MS = 24 * 60 * 60_000;
const DB_TIMEOUT_MS = 3000;
const SITE_HOSTS = ["www.aodit.ai", "aodit.ai", "dev.aodit.ai"];

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
    promise.then(
      (value) => (clearTimeout(timer), resolve(value)),
      (error) => (clearTimeout(timer), reject(error)),
    );
  });

const allowedHostnames = (): string[] => {
  const hosts = new Set<string>(SITE_HOSTS);
  try {
    hosts.add(new URL(CONFIG.APP_URL).hostname);
  } catch {
    // Ignore a malformed APP_URL.
  }
  return [...hosts];
};

const errorBody = (message: string, code: string) => ({ error: message, message, code });

/**
 * Anti-spam for lead-magnet subscriptions. Uses the same server-core checks
 * as the contact form, but has its own MongoDB counters and Turnstile action.
 * A failed check never reaches the controller, so no email is sent.
 */
export const createLeadMagnetGuard = (
  options: ContactGuardOptions,
): RequestHandler => {
  const {
    secretKey,
    isProd = false,
    isLocal = false,
    max = CONFIG.LEAD_MAGNET_RATE_LIMIT_MAX,
    windowMs = CONFIG.LEAD_MAGNET_RATE_LIMIT_WINDOW_MS,
  } = options;

  if (!secretKey && isProd) {
    console.error("[lead-magnet] TURNSTILE_SECRET_KEY is not set; refusing subscriptions.");
    return (_req, res) => {
      res.status(503).json(errorBody("Subscription is temporarily unavailable", "verification-unavailable"));
    };
  }
  if (!secretKey) {
    console.warn("[lead-magnet] TURNSTILE_SECRET_KEY not set; Turnstile skipped (non-production only).");
  }

  const mongoStore = options.store ?? createMongoRateLimitStore({
    getDb: options.getDb,
    collectionName: "leadMagnetRateLimits",
  });
  const store: RateLimitStore = {
    hit: (key, ms, now) => withTimeout(mongoStore.hit(key, ms, now), DB_TIMEOUT_MS),
  };

  const guard = createFormGuard({
    maxBodyBytes: MAX_BODY_BYTES,
    honeypot: { minFillMs: 2000 },
    rateLimits: [
      { limiter: createRateLimiter({ store, prefix: "lead-magnet:short:", windowMs, max }) },
      { limiter: createRateLimiter({ store, prefix: "lead-magnet:day:", windowMs: DAY_MS, max: max * 4 }) },
    ],
    // Keep the contact-form policy: a database outage doesn't block real users,
    // but Turnstile still has to pass in production.
    onStoreError: "allow",
    turnstile: secretKey
      ? {
          verify: createTurnstileVerifier({
            secretKey,
            ...(isLocal ? {} : {
              expectedAction: "lead-magnet",
              expectedHostnames: allowedHostnames(),
            }),
          }),
        }
      : undefined,
  });

  return (req, res, next) => {
    const declared = Number(req.headers["content-length"]);
    const parsed = Buffer.byteLength(JSON.stringify(req.body ?? {}));
    const bodyBytes = Math.max(Number.isFinite(declared) ? declared : 0, parsed);

    guard({
      body: req.body,
      bodyBytes,
      ip: getClientIp(req.headers, req.socket?.remoteAddress),
    })
      .then((result) => {
        if (result.ok) return next();
        if (!result.silent) console.warn("[lead-magnet] blocked", result.code, result.details ?? "");
        if (result.retryAfterSeconds) res.setHeader("Retry-After", String(result.retryAfterSeconds));
        res.status(result.status).json(
          result.silent ? { success: true } : errorBody(result.message, result.code),
        );
      })
      .catch(next);
  };
};
