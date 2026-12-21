import express from "express";
import adminController from "../controllers/admin/adminController.js";
import adminOrderController from "../controllers/admin/adminOrderController.js";
import asyncWrapper from "../utils/asyncWrapper.js";
import verifyAuth from "../middlewares/verifyAuth.js";
import verifyAdmin from "../middlewares/verifyAdmin.js";

const router = express.Router();

router.get(
    "/dashboard",
    verifyAuth,
    verifyAdmin,
    asyncWrapper(adminController.getDashboard)
);

router.get(
    "/orders/:id",
    verifyAuth,
    verifyAdmin,
    asyncWrapper(adminOrderController.getOrderById)
);

export default router;
