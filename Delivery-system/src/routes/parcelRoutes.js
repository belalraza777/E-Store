import express from "express";
import {
    createParcel,
    listMyParcels,
    listParcels,
    updateParcelStatus,
} from "../controllers/parcelController.js";
import {
    requireAdmin,
    requireApiKey,
    requireBoy,
} from "../middleware/authMiddleware.js";

const router = express.Router();

//Post /parcels - Assign a new parcel to a delivery boy (Requires API Key)
router.post("/parcels", requireApiKey, createParcel);
//Get /parcels/mine - Get parcels assigned to the authenticated delivery boy
router.get("/parcels/mine", requireBoy, listMyParcels);
//Get /parcels - Get a list of all parcels (Admin only)
router.get("/parcels", requireAdmin, listParcels);
//Patch /parcels/:id/status - Update the status of a parcel (Delivery Boy)
router.patch("/parcels/:id/status", requireBoy, updateParcelStatus);

export default router;
