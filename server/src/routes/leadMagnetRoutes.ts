import LeadMagnetController from "../controllers/LeadMagnetController";
import CONFIG from "../config";
import { createLeadMagnetGuard } from "../middleware/leadMagnetGuard";
import { database } from "../models/mongoDb";
import END_POINTS from "../models/endpoints";
import { Router } from "express";

const leadMagnetRouter = Router();

leadMagnetRouter.post(
  END_POINTS.LEAD_MAGNET.SUBSCRIBE,
  createLeadMagnetGuard({
    getDb: () => database,
    secretKey: CONFIG.TURNSTILE_SECRET_KEY,
    isProd: CONFIG.IS_PROD,
    isLocal: CONFIG.IS_LOCAL,
    max: CONFIG.LEAD_MAGNET_RATE_LIMIT_MAX,
    windowMs: CONFIG.LEAD_MAGNET_RATE_LIMIT_WINDOW_MS,
  }),
  LeadMagnetController.subscribe
);

export default leadMagnetRouter;
