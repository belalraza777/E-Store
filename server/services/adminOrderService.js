import Order from "../models/orderModel.js";
import OrderDetail from "../models/orderDetailModel.js";
import User from "../models/userModel.js";
import mongoose from "mongoose";
import { serializeOrder } from "./orderService.js";
import { sendToCourier } from "./courierService.js";
import { addOrderStatusLog, attachOrderStatusLogs } from "./orderStatusLogService.js";

// Constants for order filtering and pagination
const ITEM_POPULATE = {
    path: "detail",
    populate: { path: "items.product", select: "title slug price discount" },
};
const ORDER_STATUSES = ["placed", "shipped", "delivered", "cancelled"];
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


// ADMIN: Get order by ID with details and status logs
export const getOrderByIdAdminLogic = async (orderId) => {
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
        const error = new Error("Invalid order ID");
        error.statusCode = 400;
        throw error;
    }

    const order = await Order.findById(orderId)
        .populate(ITEM_POPULATE)
        .populate("user", "name email");
    if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
    }
    return serializeOrder(await attachOrderStatusLogs(order), { includePickupCode: true });
};

// ADMIN: Update order status/payment status
export const updateOrderStatusLogic = async (orderId, orderStatus, paymentStatus) => {
    const order = await Order.findById(orderId).populate("detail");
    if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
    }

    const nextOrderStatus = orderStatus.trim();
    if (nextOrderStatus === "cancelled") {
        const error = new Error("Use the cancel order API to cancel an order");
        error.statusCode = 400;
        throw error;
    }
    if (
        ["shipped", "delivered"].includes(nextOrderStatus) &&
        order.detail.shipmentStatus
    ) {
        const error = new Error("Orders sent to Logistics cannot be marked shipped or delivered manually");
        error.statusCode = 400;
        throw error;
    }
    const orderStatusChanged = order.orderStatus !== nextOrderStatus;
    order.orderStatus = nextOrderStatus;
    if (order.orderStatus === "shipped") {
        order.detail.deliveryStatus = "out_for_delivery";
    }
    if (order.orderStatus === "delivered") {
        order.detail.deliveryStatus = "delivered";
    }
    if (paymentStatus && paymentStatus.trim() !== order.paymentStatus) {
        // An online payment can only be changed by the verified Razorpay flow
        // (or its signed webhook). Otherwise an admin edit could make an
        // unpaid order look paid in invoices and reporting.
        if (order.paymentMethod === "Online") {
            const error = new Error("Online payment status is managed by the payment provider");
            error.statusCode = 400;
            throw error;
        }

        order.paymentStatus = paymentStatus.trim();
    }

    await Promise.all([order.save(), order.detail.save()]);
    if (orderStatusChanged) await addOrderStatusLog(order._id, nextOrderStatus, "admin");
    await order.populate(ITEM_POPULATE);
    await order.populate("user", "name email");

    return serializeOrder(await attachOrderStatusLogs(order), { includePickupCode: true });
};

// ADMIN: Send order to courier
export const sendOrderToCourierLogic = async (orderId) => {
    const order = await Order.findById(orderId);

    if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
    }

    if (
        order.orderStatus !== "placed" ||
        (order.paymentMethod !== "COD" && order.paymentStatus !== "paid")
    ) {
        const error = new Error("Order is not ready to send to courier");
        error.statusCode = 400;
        throw error;
    }

    const detailExists = await OrderDetail.exists({ order: orderId });

    if (!detailExists) {
        const error = new Error("Order details not found");
        error.statusCode = 404;
        throw error;
    }

    try {
        const shipment = await sendToCourier(orderId);

        // Save shipment details without overwriting a newer webhook status.
        await OrderDetail.updateOne(
            { order: orderId },
            {
                $set: {
                    pickupCode: shipment.pickupCode,
                    courierId: shipment.shipmentId,
                    shipmentSendStatus: "sent",
                },
            }
        );

        // Set initial status only if the webhook hasn't already set it.
        await OrderDetail.updateOne(
            { order: orderId, shipmentStatus: null },
            { $set: { shipmentStatus: shipment.status || "created" } }
        );
    } catch (error) {
        // Do not mark as failed if the webhook already confirmed the shipment.
        await OrderDetail.updateOne(
            { order: orderId, shipmentStatus: null },
            { $set: { shipmentSendStatus: "failed" } }
        );

        error.statusCode = error.statusCode || 500;
        throw error;
    }

    const updated = await Order.findById(orderId)
        .populate(ITEM_POPULATE)
        .populate("user", "name email");

    return serializeOrder(
        await attachOrderStatusLogs(updated),
        { includePickupCode: true }
    );
};

/// ADMIN: Search and filter orders, one page at a time
export const filterOrdersLogic = async ({
    status = "",
    city = "",
    postalCode = "",
    search = "",
    page: requestedPage,
    limit: requestedLimit,
} = {}) => {
    // 1. Check the inputs. We look for the first problem and throw once at the end.
    let problem = "";

    // Text values must be strings (blocks tricks like ?status[$ne]=x) and not too long
    const maxLength = { status: 20, city: 100, postalCode: 30, search: 100 };
    const text = {};
    for (const [name, value] of Object.entries({ status, city, postalCode, search })) {
        if (typeof value !== "string") {
            problem = "Search and filter values must be strings";
            break;
        }
        if (value.trim().length > maxLength[name]) {
            problem = "Search and filter values are too long";
            break;
        }
        text[name] = value.trim();
    }

    if (!problem && text.status && !ORDER_STATUSES.includes(text.status)) {
        problem = "Invalid order status";
    }

    // Page and limit must be whole numbers like "1" or "20"
    const page = requestedPage === undefined ? 1 : Number(requestedPage);
    const limit = requestedLimit === undefined ? DEFAULT_PAGE_SIZE : Number(requestedLimit);
    const pageIsNumber = requestedPage === undefined || /^\d+$/.test(String(requestedPage));
    const limitIsNumber = requestedLimit === undefined || /^\d+$/.test(String(requestedLimit));

    if (
        !problem &&
        (!pageIsNumber || !limitIsNumber ||
            !Number.isSafeInteger(page) || !Number.isSafeInteger(limit) ||
            page < 1 || limit < 1)
    ) {
        problem = "Page and limit must be positive integers";
    }
    if (!problem && limit > MAX_PAGE_SIZE) {
        problem = `limit cannot exceed ${MAX_PAGE_SIZE}`;
    }

    const offset = (page - 1) * limit;
    if (!problem && !Number.isSafeInteger(offset)) {
        problem = "Requested page is too large";
    }

    if (problem) {
        const error = new Error(problem);
        error.statusCode = 400;
        throw error;
    }

    // 2. Build the filter
    const filter = {};

    if (text.status) {
        filter.orderStatus = text.status;
    }

    // City and postal code are saved in OrderDetail, so find those orders first
    if (text.city || text.postalCode) {
        const detailFilter = {};
        if (text.city) {
            // exact city, any letter case
            detailFilter["shippingAddress.city"] = {
                $regex: `^${escapeRegex(text.city)}$`,
                $options: "i",
            };
        }
        if (text.postalCode) {
            // postal code can match in part
            detailFilter["shippingAddress.postalCode"] = {
                $regex: escapeRegex(text.postalCode),
                $options: "i",
            };
        }
        filter._id = { $in: await OrderDetail.distinct("order", detailFilter) };
    }

    // Search: customer name, customer email, or part of the order id
    if (text.search) {
        const pattern = escapeRegex(text.search);
        const customers = await User.find({
            $or: [
                { name: { $regex: pattern, $options: "i" } },
                { email: { $regex: pattern, $options: "i" } },
            ],
        }).select("_id");

        filter.$or = [
            { user: { $in: customers.map((customer) => customer._id) } },
            { $expr: { $regexMatch: { input: { $toString: "$_id" }, regex: pattern, options: "i" } } },
        ];
    }

    // 3. Load the page, the total, the status counts and the city list together
    const [orders, total, statusCounts, cities] = await Promise.all([
        Order.find(filter)
            .populate(ITEM_POPULATE)
            .populate("user", "name email")
            .sort({ createdAt: -1, _id: -1 })
            .skip(offset)
            .limit(limit),
        Order.countDocuments(filter),
        Order.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
        OrderDetail.distinct("shippingAddress.city", {
            "shippingAddress.city": { $nin: [null, ""] },
        }),
    ]);

    const counts = Object.fromEntries(statusCounts.map(({ _id, count }) => [_id, count]));

    // 4. Response (same shape as before)
    return {
        data: (await attachOrderStatusLogs(orders)).map((order) =>
            serializeOrder(order, { includePickupCode: true })
        ),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        stats: {
            total: ORDER_STATUSES.reduce((sum, orderStatus) => sum + (counts[orderStatus] || 0), 0),
            placed: counts.placed || 0,
            shipped: counts.shipped || 0,
            delivered: counts.delivered || 0,
            cancelled: counts.cancelled || 0,
        },
        cities: cities.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    };
};
