/**
 * Ownership checks for the user-owned dashboard routes (agents, reports).
 * Admins and super admins pass; everyone else may only touch their own data.
 */
import { NextFunction, Request, RequestHandler, Response } from "express";
import { ObjectId } from "mongodb";

import { DBCollectionsEnum, readDocument } from "../models/mongoDb";
import { UserRole } from "../models/types";

type AuthedUser = { _id?: unknown; role?: string };

const getUser = (request: Request): AuthedUser | undefined =>
  (request as Request & { user?: AuthedUser }).user;

export const isAdminUser = (user: AuthedUser | undefined): boolean =>
  user?.role === UserRole.admin || user?.role === UserRole.super_admin;

export const userIdOf = (request: Request): string =>
  String(getUser(request)?._id ?? "");

type Source = "params" | "query" | "body";

const read = (request: Request, source: Source, key: string): unknown =>
  (request[source] as Record<string, unknown> | undefined)?.[key];

/**
 * `?userId=` (or `:userId`) must be the signed-in user unless admin.
 * Missing → filled with the signed-in user's id.
 */
export const requireSelfOrAdmin =
  (source: Source, key = "userId"): RequestHandler =>
  (request, response, next) => {
    const user = getUser(request);
    if (!user) {
      response.status(401).json({ message: "Unauthorized" });
      return;
    }
    if (isAdminUser(user)) return next();
    const value = read(request, source, key);
    const own = userIdOf(request);
    if (value === undefined || value === "") {
      if (source !== "params") {
        (request[source] as Record<string, unknown>)[key] = own;
      }
      return next();
    }
    if (String(value) !== own) {
      response.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  };

/** Non-admins can only create records for themselves: forces `body.userId`. */
export const bindBodyUserId: RequestHandler = (request, response, next) => {
  const user = getUser(request);
  if (!user) {
    response.status(401).json({ message: "Unauthorized" });
    return;
  }
  if (!isAdminUser(user)) {
    request.body = { ...(request.body ?? {}), userId: userIdOf(request) };
  }
  next();
};

/**
 * The record `<source>.<key>` in `collection` must belong to the user unless
 * admin. 400 for a malformed id, 404 when missing or not owned (no existence leak).
 */
export const requireOwnedDocument =
  (
    collection: DBCollectionsEnum,
    source: Source,
    key: string,
    { optional = false } = {},
  ): RequestHandler =>
  async (request: Request, response: Response, next: NextFunction) => {
    const user = getUser(request);
    if (!user) {
      response.status(401).json({ message: "Unauthorized" });
      return;
    }
    const id = read(request, source, key);
    if (id === undefined || id === null || id === "") {
      if (optional) return next();
      response.status(400).json({ message: `'${key}' is required` });
      return;
    }
    if (typeof id !== "string" || !ObjectId.isValid(id)) {
      response.status(400).json({ message: `Invalid '${key}'` });
      return;
    }
    if (isAdminUser(user)) return next();
    try {
      const doc = (await readDocument(new ObjectId(id), collection)) as {
        userId?: unknown;
      } | null;
      if (!doc || String(doc.userId ?? "") !== userIdOf(request)) {
        response.status(404).json({ message: "Not found" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };

/**
 * The agent stored on report `params.reportId` (used when the request names
 * no agent) must belong to the user unless admin. Pair after `ownsReport`.
 * 404 when it doesn't, so a report can't be used to reach someone else's agent.
 */
export const reportAgentOwned =
  ({
    bodyAgentOverrides = false,
  }: { bodyAgentOverrides?: boolean } = {}): RequestHandler =>
  async (request, response, next) => {
    const user = getUser(request);
    if (!user) {
      response.status(401).json({ message: "Unauthorized" });
      return;
    }
    if (isAdminUser(user)) return next();
    // Only where the handler uses `body.agentId` instead of the stored agent
    // (that one is checked by ownsAgent); elsewhere the body is ignored.
    if (bodyAgentOverrides && request.body?.agentId) return next();
    const reportId = request.params.reportId;
    if (!reportId || !ObjectId.isValid(reportId)) {
      response.status(400).json({ message: "Invalid 'reportId'" });
      return;
    }
    try {
      const report = (await readDocument(
        new ObjectId(reportId),
        DBCollectionsEnum.reports,
      )) as {
        agentId?: unknown;
      } | null;
      const agentId = report?.agentId ? String(report.agentId) : "";
      if (!agentId) return next();
      const agent = ObjectId.isValid(agentId)
        ? ((await readDocument(
            new ObjectId(agentId),
            DBCollectionsEnum.agents,
          )) as { userId?: unknown } | null)
        : null;
      if (!agent || String(agent.userId ?? "") !== userIdOf(request)) {
        response.status(404).json({ message: "Not found" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
