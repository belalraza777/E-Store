import express from "express";
import {
    cancelParcel,
    createParcel,
    getAvailableDeliveryBoys,
    listParcels,
    updateParcelStatus,
} from "../controllers/parcelController.js";
import verifyApiKey from "../middleware/verifyApiKey.js";
import verifyStaff from "../middleware/verifyStaff.js";

const router = express.Router();

// Parcel Routes

// Create a new parcel
router.post("/parcels", verifyApiKey, createParcel);
// Cancel a parcel by order ID
router.post("/parcels/:orderId/cancel", verifyApiKey, cancelParcel);
// Get a list of all parcels (for staff)
router.get("/parcels", verifyStaff, listParcels);
// Get a list of available delivery boys (for staff)
router.get("/delivery-boys/available", verifyStaff, getAvailableDeliveryBoys);
// Update the status of a parcel by ID (for staff)
//Or Assign a delivery boy to a parcel
router.patch("/parcels/:id/status", verifyStaff, updateParcelStatus);

export default router;
