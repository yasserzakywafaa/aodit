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
  return (body: Record<string, unknown> = { ok: true }) =>
    fetch(`${base}/start`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.status);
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

  it("invalid bodies and failed checks don't use up the daily cap", async () => {
    const hit = await start({ perIpPerHour: 10, dailyCap: 1, isValidRequest: (body) => body.ok === true });
    expect(await hit({ ok: false })).toBe(200); // passed on to the controller's 400
    expect(await hit({ ok: false })).toBe(200);
    expect(await hit()).toBe(200);
    expect(await hit()).toBe(429);
  });

  it("ignores spoofed forwarding headers for the per-IP limit", async () => {
    const app = express();
    app.use(express.json());
    app.post("/start", createPublicDemoGuard({ getDb: () => ({}) as never, store: createMemoryRateLimitStore(), perIpPerHour: 1 }), (_req, res) => res.json({ ok: true }));
    const server = app.listen(0);
    servers.push(server);
    await new Promise((r) => server.once("listening", r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/start`;
    const post = (ip: string) => fetch(url, { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: "{}" }).then((r) => r.status);
    expect(await post("1.1.1.1")).toBe(200);
    expect(await post("2.2.2.2")).toBe(429);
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
