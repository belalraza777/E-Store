import express from "express";
import {
    createDeliveryBoy,
    getAvailableDeliveryBoys,
    getMe,
    listDeliveryBoys,
    updateDeliveryBoy,
    updateDuty,
} from "../controllers/deliveryBoyController.js";
import {
    requireAdmin,
    requireApiKey,
    requireBoy,
} from "../middleware/authMiddleware.js";

const router = express.Router();

//GET /delivery-boys/available - Get available delivery boys 
router.get("/delivery-boys/available", requireApiKey, getAvailableDeliveryBoys);
//POST /delivery-boys - Create a new delivery boy (Admin only)
router.post("/delivery-boys", requireAdmin, createDeliveryBoy);
//GET /delivery-boys - List all delivery boys (Admin only)
router.get("/delivery-boys", requireAdmin, listDeliveryBoys);
//PATCH /delivery-boys/:id - Update a delivery boy's details (Admin only)
router.patch("/delivery-boys/:id", requireAdmin, updateDeliveryBoy);
//GET /delivery-boys/me - Get the authenticated delivery boy's details
router.get("/me", requireBoy, getMe);
//PATCH /delivery-boys/me/duty - Update the authenticated delivery boy's duty status
router.patch("/me/duty", requireBoy, updateDuty);


export default router;
