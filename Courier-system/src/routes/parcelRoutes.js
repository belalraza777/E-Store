import express from "express";
import {
    cancelParcel,
    createParcel,
    getAvailableDeliveryBoys,
    listParcels,
    retryFailedDelivery,
    updateParcelStatus,
} from "../controllers/parcelController.js";
import verifyApiKey from "../middleware/verifyApiKey.js";
import verifyStaff from "../middleware/verifyStaff.js";

const router = express.Router();

// Parcel Routes

// Create a new parcel and send by e-store admin
router.post("/parcels", verifyApiKey, createParcel);
// Cancel a parcel by order ID
router.post("/parcels/:orderId/cancel", verifyApiKey, cancelParcel);
// Get a list of all parcels (for staff)
router.get("/parcels", verifyStaff, listParcels);
// Get a list of available delivery boys (for staff)
router.get("/delivery-boys/available", verifyStaff, getAvailableDeliveryBoys);
// Update the status of a parcel by ID (for staff)
router.patch("/parcels/:id/status", verifyStaff, updateParcelStatus);
router.post("/parcels/:id/retry-delivery", verifyStaff, retryFailedDelivery);

export default router;
