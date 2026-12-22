import express from "express";
import type { AddressInfo } from "node:net";
import { createMemoryRateLimitStore } from "@yasserzakywafaa/server-core";
import { afterEach, describe, expect, it } from "vitest";
import { createPublicDemoGuard } from "../publicDemoGuard";

const servers: Array<{ close: () => void }> = [];
afterEach(() => servers.splice(0).forEach((s) => s.close()));

const start = async (options: Partial<Parameters<typeof createPublicDemoGuard>[0]>) => {
  const app = express();
  app.use(express.json());
  app.post("/start", createPublicDemoGuard({ getDb: () => ({}) as never, store: createMemoryRateLimitStore(), ...options }), (_req, res) => res.json({ ok: true }));
  const server = app.listen(0);
  servers.push(server);
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return () => fetch(`${base}/start`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then((r) => r.status);
};

describe("public demo guard", () => {
  it("limits starts per IP", async () => {
    const hit = await start({ perIpPerHour: 2 });
    expect(await hit()).toBe(200);
    expect(await hit()).toBe(200);
    expect(await hit()).toBe(429);
  });

  it("applies the global daily cap", async () => {
    const hit = await start({ perIpPerHour: 10, dailyCap: 1 });
    expect(await hit()).toBe(200);
    expect(await hit()).toBe(429);
  });

  it("refuses when Turnstile is required but not configured", async () => {
    const hit = await start({ requireTurnstile: true, turnstileSecretKey: "" });
    expect(await hit()).toBe(503);
  });

  it("rejects a missing Turnstile token when required", async () => {
    const hit = await start({ requireTurnstile: true, turnstileSecretKey: "2x0000000000000000000000000000000AA" });
    expect(await hit()).toBe(403);
  });
});
