import express from "express";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

// Fake auth: header x-user = "<id>:<role>".
vi.mock("../authMiddleware", () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    const header = req.headers["x-user"];
    if (typeof header !== "string") return res.status(401).json({ message: "No access token provided" });
    const [id, role] = header.split(":");
    req.user = { _id: id, role };
    next();
  },
}));

import { apiGuard } from "../apiGuards";

const servers: Array<{ close: () => void }> = [];
afterEach(() => servers.splice(0).forEach((s) => s.close()));

const start = async () => {
  const app = express();
  app.use(apiGuard);
  app.all("*", (_req, res) => res.json({ ok: true }));
  const server = app.listen(0);
  servers.push(server);
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return (path: string, init: RequestInit & { user?: string } = {}) =>
    fetch(`${base}${path}`, { ...init, headers: init.user ? { "x-user": init.user } : {} }).then((r) => r.status);
};

describe("apiGuard", () => {
  it("requires auth on every /api/v1/dashboard route", async () => {
    const call = await start();
    for (const path of [
      "/api/v1/dashboard/agents/get-user-agents",
      "/api/v1/dashboard/reports/create",
      "/api/v1/dashboard/reports/abc/test-agent-connection",
      "/API/V1/DASHBOARD/reports/get-user-reports",
    ]) {
      expect(await call(path)).toBe(401);
      expect(await call(path, { user: "u1:user" })).toBe(200);
    }
  });

  it("requires admin on admin, overview and users sections", async () => {
    const call = await start();
    for (const path of [
      "/api/v1/dashboard/admin/users",
      "/api/v1/dashboard/overview/users-count",
      "/api/v1/dashboard/users",
      "/api/v1/dashboard/users/abc",
      "/api/v1/dashboard/users/block/abc",
      "/api/v1/dashboard/users/delete/abc",
    ]) {
      expect(await call(path)).toBe(401);
      expect(await call(path, { user: "u1:user" })).toBe(403);
      expect(await call(path, { user: "u1:admin" })).toBe(200);
      expect(await call(path, { user: "u1:super_admin" })).toBe(200);
    }
  });

  it("lets a user read their own report count (route checks self)", async () => {
    const call = await start();
    expect(await call("/api/v1/dashboard/users/u1/reports/count", { user: "u1:user" })).toBe(200);
    expect(await call("/api/v1/dashboard/users/u1/reports/count")).toBe(401);
    expect(await call("/api/v1/dashboard/users/u1/reports/count", { method: "DELETE", user: "u1:user" })).toBe(403);
  });

  it("guards payments except public pricing reads and the webhook POST", async () => {
    const call = await start();
    expect(await call("/api/v1/payments/config")).toBe(200);
    expect(await call("/api/v1/payments/prices-list")).toBe(200);
    expect(await call("/api/v1/payments/products-list-with-prices")).toBe(200);
    expect(await call("/api/v1/payments/webhook", { method: "POST" })).toBe(200);
    expect(await call("/api/v1/payments/webhook")).toBe(401);
    expect(await call("/api/v1/payments/create-checkout-session", { method: "POST" })).toBe(401);
    expect(await call("/api/v1/payments/checkout-session-data")).toBe(401);
    expect(await call("/api/v1/payments/cancel-subscription", { method: "POST" })).toBe(401);
    expect(await call("/api/v1/payments/cancel-subscription", { method: "POST", user: "u1:user" })).toBe(200);
    expect(await call("/api/v1/auth/get-subscription-details")).toBe(401);
  });

  it("makes scheduling admin-only", async () => {
    const call = await start();
    expect(await call("/api/v1/scheduled-reports", { method: "POST" })).toBe(401);
    expect(await call("/api/v1/scheduled-reports", { method: "POST", user: "u1:user" })).toBe(403);
    expect(await call("/api/v1/scheduled-reports", { method: "POST", user: "u1:admin" })).toBe(200);
    expect(await call("/api/v1/test-schedule", { method: "POST", user: "u1:user" })).toBe(403);
  });

  it("leaves public routes alone", async () => {
    const call = await start();
    expect(await call("/api/v1/public/demo/start", { method: "POST" })).toBe(200);
    expect(await call("/api/v1/auth/login/email", { method: "POST" })).toBe(200);
    expect(await call("/api/health")).toBe(200);
  });
});
