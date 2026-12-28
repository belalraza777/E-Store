import express from "express";
import {
    createClient,
    listClients,
    updateClientStatus,
} from "../controllers/clientController.js";
import verifyStaff from "../middleware/verifyStaff.js";

const router = express.Router();

// Client routes
router.use(verifyStaff);
// GET /clients - List all clients
router.get("/", listClients);
// POST /clients - Create a new client
router.post("/", createClient);
// PATCH /clients/:id/status - Update client status
router.patch("/:id/status", updateClientStatus);

export default router;
