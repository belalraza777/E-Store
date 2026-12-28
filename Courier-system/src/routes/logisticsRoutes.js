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

// Client Routes

//Create a shipment 
router.post("/shipments", verifyClientApiKey, createClientShipment);
// Get shipment details by reference
router.get("/shipments/:reference", verifyClientApiKey, getClientShipment);
// Cancel a shipment by reference
router.post("/shipments/:reference/cancel", verifyClientApiKey, cancelClientShipment);

// Webhook Routes for pickup and delivery services
router.post("/webhooks/pickup", verifyPickupWebhook, pickupServiceWebhook);
router.post("/webhooks/delivery", verifyDeliveryWebhook, deliveryServiceWebhook);

// Admin Routes
// List all shipments
router.get("/admin/shipments", verifyStaff, adminListShipments);
// Get available delivery boys
router.get("/admin/available-boys", verifyStaff, adminAvailableBoys);
// Assign a delivery boy to a shipment
router.put("/admin/shipments/:id/pickup-assignment", verifyStaff, adminAssignPickup);
// Receive a shipment at the warehouse
router.post("/admin/warehouse/receive", verifyStaff, adminReceiveShipment);
// Pack a shipment for delivery
router.post("/admin/shipments/:id/pack", verifyStaff, adminPackShipment);
// Assign a delivery boy to a shipment for delivery
router.put("/admin/shipments/:id/delivery-assignment", verifyStaff, adminAssignDelivery);
// Get outbox failures
router.get("/admin/outbox", verifyStaff, adminOutboxFailures);
// Retry sending a failed outbox message
router.post("/admin/outbox/:id/retry", verifyStaff, adminRetryOutbox);

export default router;
