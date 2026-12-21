import express from "express";
import { deliveryWebhook } from "../controllers/webhookController.js";
import verifyWebhook from "../middleware/verifyWebhook.js";

const router = express.Router();

// Read the unparsed body so the signature can be checked before JSON parsing.
router.post(
    "/webhooks/delivery",
    express.raw({ type: "application/json" }),
    verifyWebhook,
    deliveryWebhook
);

export default router;
