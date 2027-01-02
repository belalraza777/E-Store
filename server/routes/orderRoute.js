import express from "express";
import userOrderController from "../controllers/orderController.js";
import adminOrderController from "../controllers/adminOrderController.js";
import asyncWrapper from "../utils/asyncWrapper.js";
import verifyAuth from "../middlewares/verifyAuth.js";
import verifyAdmin from "../middlewares/verifyAdmin.js";
import { createOrderValidation, updateOrderStatusValidation } from "../middlewares/joiValidation.js";
import { orderCreateLimiter, orderCancelLimiter } from "../middlewares/rateLimit.js";

const router = express.Router();

// USER ROUTES

// Create order (direct buy or from cart)
router.post(
    "/",
    verifyAuth,
    orderCreateLimiter,
    createOrderValidation,
    asyncWrapper(userOrderController.createOrder)
);

// Get current user's orders
router.get(
    "/my",
    verifyAuth,
    asyncWrapper(userOrderController.getMyOrders)
);

// ADMIN ROUTES

// ADMIN: paginated order list
router.get(
    "/",
    verifyAuth,
    verifyAdmin,
    asyncWrapper(adminOrderController.getOrdersPage)
);

// ADMIN: Paginated search by status, city, postalCode, or customer/order ID.
router.get(
    "/filter",
    verifyAuth,
    verifyAdmin,
    asyncWrapper(adminOrderController.getOrdersPage)
);

// ADMIN: create a Logistics shipment for an eligible order
router.post(
    "/:id/send-to-courier",
    verifyAuth,
    verifyAdmin,
    asyncWrapper(adminOrderController.sendOrderToCourier)
);

// Get single order by ID (user)
router.get(
    "/:id",
    verifyAuth,
    asyncWrapper(userOrderController.getOrderById)
);

// Cancel order by user
router.put(
    "/:id/cancel",
    verifyAuth,
    orderCancelLimiter,
    asyncWrapper(userOrderController.cancelOrder)
);

// ADMIN: update order status/payment status
router.put(
    "/:id/status",
    verifyAuth,
    verifyAdmin,
    updateOrderStatusValidation,
    asyncWrapper(adminOrderController.updateOrderStatus)
);



export default router;
