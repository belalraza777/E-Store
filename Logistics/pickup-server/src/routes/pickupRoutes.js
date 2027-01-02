import express from "express";
import {
    assignPickup,
    availableBoys,
    cancelPickup,
    createBoy,
    getMe,
    listBoys,
    listMyPickups,
    updateBoy,
    updateDuty,
    updatePickupStatus,
} from "../controllers/pickupController.js";
import { requireAdmin, requireApiKey, requireBoy } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/pickup-boys/available", requireApiKey, availableBoys);
router.post("/pickups", requireApiKey, assignPickup);
router.post("/pickups/:code/cancel", requireApiKey, cancelPickup);

router.post("/pickup-boys", requireAdmin, createBoy);
router.get("/pickup-boys", requireAdmin, listBoys);
router.patch("/pickup-boys/:id", requireAdmin, updateBoy);
router.get("/me", requireBoy, getMe);
router.patch("/me/duty", requireBoy, updateDuty);
router.get("/pickups/mine", requireBoy, listMyPickups);
router.patch("/pickups/:id/status", requireBoy, updatePickupStatus);

export default router;
