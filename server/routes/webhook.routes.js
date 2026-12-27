import express from "express";
import { logisticsWebhook } from "../controllers/webhook.controller.js";
import { verifyLogisticsWebhook } from "../middlewares/verifyWebhook.js";
import asyncWrapper from "../utils/asyncWrapper.js";

const router = express.Router();

router.post("/courier", verifyLogisticsWebhook, asyncWrapper(logisticsWebhook));

export default router;
