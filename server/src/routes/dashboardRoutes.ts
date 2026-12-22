import DashboardController from "../controllers/DashboardController";
import END_POINTS from "../models/endpoints";
import { Router } from "express";
import { DBCollectionsEnum } from "../models/mongoDb";
import {
  bindBodyUserId,
  requireOwnedDocument,
  requireSelfOrAdmin,
  reportAgentOwned,
} from "../middleware/ownershipMiddleware";

const dashboardRoutes = Router();

// Auth for every /api/v1/dashboard/* route, and admin/super_admin for the
// admin, overview and users sections, are applied by the prefix guard in
// server.ts (dashboardGuard). The checks below add per-user ownership.
const ownsAgent = (source: "params" | "query" | "body", key = "agentId", optional = false) =>
  requireOwnedDocument(DBCollectionsEnum.agents, source, key, { optional });
const ownsReport = (source: "params" | "query" | "body", key = "reportId") =>
  requireOwnedDocument(DBCollectionsEnum.reports, source, key);

// Define API routes
dashboardRoutes.get(
  END_POINTS.DASHBOARD.OVERVIEW.GET_USERS_COUNT,
  DashboardController.getUsersCount,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.OVERVIEW.GET_REPORTS_COUNT,
  DashboardController.getReportsCount,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.USERS.GET_ALL_USERS,
  DashboardController.getAllUsers,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.USERS.GET_USER_BY_ID(":userId"),
  DashboardController.getUserById,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.USERS.GET_USER_REPORTS_COUNT(":userId"),
  requireSelfOrAdmin("params"),
  DashboardController.getUserReportsCount,
);

dashboardRoutes.put(
  END_POINTS.DASHBOARD.USERS.UPDATE_USER_INFO(":userId"),
  DashboardController.updateUserInfo,
);

// Admin-only routes — require authenticated admin/super_admin
dashboardRoutes.get(
  END_POINTS.DASHBOARD.ADMIN.USERS.GET_ALL_USERS,
  DashboardController.getAllUsers,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.ADMIN.USERS.CREATE_USER,
  DashboardController.createUser,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.ADMIN.USERS.BLOCK_USER(":userId"),
  DashboardController.blockUser,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.ADMIN.USERS.UNBLOCK_USER(":userId"),
  DashboardController.unblockUser,
);

dashboardRoutes.delete(
  END_POINTS.DASHBOARD.USERS.DELETE_USER(":userId"),
  DashboardController.deleteUser,
);

// Agent Routes
dashboardRoutes.post(
  END_POINTS.DASHBOARD.AGENTS.CREATE_AGENT,
  bindBodyUserId,
  DashboardController.createAgent,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.AGENTS.GET_USER_AGENTS,
  requireSelfOrAdmin("query"),
  DashboardController.getUserAgents,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.AGENTS.GET_AGENT_BY_ID,
  ownsAgent("query"),
  DashboardController.getAgentById,
);

dashboardRoutes.put(
  END_POINTS.DASHBOARD.AGENTS.UPDATE_AGENT(":agentId"),
  ownsAgent("params"),
  DashboardController.updateAgent,
);

dashboardRoutes.delete(
  END_POINTS.DASHBOARD.AGENTS.DELETE_AGENT(":agentId"),
  ownsAgent("params"),
  DashboardController.deleteAgent,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.AGENTS.TEST_EVALUATOR_CONNECTION(":agentId"),
  ownsAgent("params"),
  DashboardController.testAgentEvaluatorConnection,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.AGENTS.GET_EVALUATOR_MODELS(":agentId"),
  ownsAgent("params"),
  DashboardController.getAgentEvaluatorModels,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.AGENTS.GET_REPORTS_BY_AGENT_ID(":agentId"),
  ownsAgent("params"),
  DashboardController.getReportsByAgentId,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.ADMIN.AGENTS.GET_ALL_AGENTS,
  DashboardController.getAllAgents,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.ADMIN.REPORTS.GET_ALL_REPORTS,
  DashboardController.getAllReports,
);

// Admin Demos routes — admin-only
dashboardRoutes.get(
  END_POINTS.DASHBOARD.OVERVIEW.GET_DEMOS_COUNT,
  DashboardController.getDemosCount,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.ADMIN.DEMOS.GET_ALL_DEMOS,
  DashboardController.getAllDemos,
);

dashboardRoutes.delete(
  END_POINTS.DASHBOARD.ADMIN.DEMOS.DELETE_DEMO(":demoId"),
  DashboardController.deleteDemo,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.ADMIN.DEMOS.GET_DEMO_BY_ID(":demoId"),
  DashboardController.getDemoById,
);

// Report Routes
dashboardRoutes.post(
  END_POINTS.DASHBOARD.REPORTS.CREATE_REPORT,
  bindBodyUserId,
  ownsAgent("body", "agentId", true),
  DashboardController.createReport,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.REPORTS.GET_USER_REPORTS,
  requireSelfOrAdmin("query"),
  DashboardController.getUserReports,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.REPORTS.GET_REPORT_BY_ID,
  ownsReport("query"),
  DashboardController.getReportById,
);

dashboardRoutes.put(
  END_POINTS.DASHBOARD.REPORTS.UPDATE_REPORT(":reportId"),
  ownsReport("params"),
  ownsAgent("body", "agentId", true),
  DashboardController.updateReport,
);

dashboardRoutes.delete(
  END_POINTS.DASHBOARD.REPORTS.DELETE_REPORT(":reportId"),
  ownsReport("params"),
  DashboardController.deleteReport,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.REPORTS.LAUNCH_REPORT(":reportId"),
  ownsReport("params"),
  reportAgentOwned(),
  DashboardController.launchReport,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.REPORTS.TEST_AGENT_CONNECTION(":reportId"),
  ownsReport("params"),
  ownsAgent("body", "agentId", true),
  reportAgentOwned({ bodyAgentOverrides: true }),
  DashboardController.testReportAgentConnection,
);

dashboardRoutes.post(
  END_POINTS.DASHBOARD.REPORTS.STOP_REPORT(":reportId"),
  ownsReport("params"),
  DashboardController.stopReport,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.REPORTS.GET_REPORT_RUNS(":reportId"),
  ownsReport("params"),
  DashboardController.getReportRuns,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.REPORTS.GET_RUN_STATUS(":reportId"),
  ownsReport("params"),
  DashboardController.getRunStatus,
);

dashboardRoutes.get(
  END_POINTS.DASHBOARD.REPORTS.GET_SCENARIO_RESULTS(":reportId"),
  ownsReport("params"),
  DashboardController.getScenarioResults,
);

export default dashboardRoutes;
