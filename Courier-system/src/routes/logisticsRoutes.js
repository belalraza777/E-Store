import express from "express";
import {
    adminAssignDelivery,
    adminAssignPickup,
    adminAvailableBoys,
    adminListShipments,
    adminOutboxFailures,
    adminPackShipment,
    adminReceiveShipment,
    adminRetryOutbox,
    cancelClientShipment,
    createClientShipment,
    deliveryServiceWebhook,
    getClientShipment,
    pickupServiceWebhook,
} from "../controllers/logisticsController.js";
import verifyClientApiKey from "../middleware/verifyClientApiKey.js";
import verifyStaff from "../middleware/verifyStaff.js";
import { verifyDeliveryWebhook, verifyPickupWebhook } from "../middleware/verifyServiceWebhook.js";

const router = express.Router();

router.post("/shipments", verifyClientApiKey, createClientShipment);
router.get("/shipments/:reference", verifyClientApiKey, getClientShipment);
router.post("/shipments/:reference/cancel", verifyClientApiKey, cancelClientShipment);

router.post("/webhooks/pickup", verifyPickupWebhook, pickupServiceWebhook);
router.post("/webhooks/delivery", verifyDeliveryWebhook, deliveryServiceWebhook);

router.get("/admin/shipments", verifyStaff, adminListShipments);
router.get("/admin/available-boys", verifyStaff, adminAvailableBoys);
router.put("/admin/shipments/:id/pickup-assignment", verifyStaff, adminAssignPickup);
router.post("/admin/warehouse/receive", verifyStaff, adminReceiveShipment);
router.post("/admin/shipments/:id/pack", verifyStaff, adminPackShipment);
router.put("/admin/shipments/:id/delivery-assignment", verifyStaff, adminAssignDelivery);
router.get("/admin/outbox", verifyStaff, adminOutboxFailures);
router.post("/admin/outbox/:id/retry", verifyStaff, adminRetryOutbox);

export default router;
