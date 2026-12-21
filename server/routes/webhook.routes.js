import express from "express";
import { courierWebhook, deliveryWebhook } from "../controllers/webhook.controller.js";
import verifyWebhook from "../middlewares/verifyWebhook.js";
import asyncWrapper from "../utils/asyncWrapper.js";

const router = express.Router();

// Courier Webhook [used for courier status updates]
router.post("/courier", verifyWebhook, asyncWrapper(courierWebhook));
// Delivery Webhook [used for delivery status updates]
router.post("/delivery", verifyWebhook, asyncWrapper(deliveryWebhook));

export default router;
