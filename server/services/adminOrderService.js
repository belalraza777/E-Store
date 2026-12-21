import Order from "../models/orderModel.js";
import OrderDetail from "../models/orderDetailModel.js";
import User from "../models/userModel.js";
import mongoose from "mongoose";
import { serializeOrder } from "./orderService.js";
import { sendToCourier } from "./courierService.js";

const ITEM_POPULATE = {
    path: "detail",
    populate: { path: "items.product", select: "title slug price discount" },
};
const ORDER_STATUSES = ["placed", "shipped", "delivered", "cancelled"];
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
    return serializeOrder(order);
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
    if (["shipped", "delivered"].includes(nextOrderStatus) && order.detail.courierStatus !== "none") {
        const error = new Error("Courier orders cannot be marked shipped or delivered manually");
        error.statusCode = 400;
        throw error;
    }
    if (order.orderStatus !== nextOrderStatus) {
        order.detail.statusHistory.push({ status: nextOrderStatus, at: new Date() });
    }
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
    await order.populate(ITEM_POPULATE);
    await order.populate("user", "name email");

    return serializeOrder(order);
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

    const detail = await OrderDetail.findOneAndUpdate(
        { order: orderId, courierStatus: { $in: ["none", "failed"] } },
        {
            $set: { courierStatus: "received" },
            $push: { statusHistory: { status: "sent_to_courier", at: new Date() } },
        }
    );

    if (!detail) {
        const error = new Error("Already sent");
        error.statusCode = 409;
        throw error;
    }

    try {
        await sendToCourier(orderId);
    } catch (error) {
        await OrderDetail.findOneAndUpdate(
            { order: orderId, courierStatus: "received" },
            {
                $set: { courierStatus: "failed" },
                $pull: { statusHistory: { status: "sent_to_courier" } },
            }
        );
        error.statusCode = error.statusCode || 500;
        throw error;
    }

    const updated = await Order.findById(orderId)
        .populate(ITEM_POPULATE)
        .populate("user", "name email");

    return serializeOrder(updated);
};

// ADMIN: Search and return one page of orders plus list metadata.
export const filterOrdersLogic = async ({
    status = "",
    city = "",
    postalCode = "",
    search = "",
    page: requestedPage,
    limit: requestedLimit,
} = {}) => {
    if ([status, city, postalCode, search].some((value) => typeof value !== "string")) {
        const error = new Error("Search and filter values must be strings");
        error.statusCode = 400;
        throw error;
    }

    const normalizedStatus = status.trim();
    if (normalizedStatus && !ORDER_STATUSES.includes(normalizedStatus)) {
        const error = new Error("Invalid order status");
        error.statusCode = 400;
        throw error;
    }

    const normalizedCity = city.trim();
    const normalizedPostalCode = postalCode.trim();
    const normalizedSearch = search.trim();
    if (normalizedStatus.length > 20 || normalizedCity.length > 100 ||
        normalizedPostalCode.length > 30 || normalizedSearch.length > 100) {
        const error = new Error("Search and filter values are too long");
        error.statusCode = 400;
        throw error;
    }

    const page = requestedPage === undefined ? 1 : Number(requestedPage);
    const limit = requestedLimit === undefined ? DEFAULT_PAGE_SIZE : Number(requestedLimit);
    if (
        (requestedPage !== undefined && !/^\d+$/.test(String(requestedPage))) ||
        !Number.isSafeInteger(page) ||
        page < 1 ||
        (requestedLimit !== undefined && !/^\d+$/.test(String(requestedLimit))) ||
        !Number.isSafeInteger(limit) ||
        limit < 1
    ) {
        const error = new Error("Page and limit must be positive integers");
        error.statusCode = 400;
        throw error;
    }
    if (limit > MAX_PAGE_SIZE) {
        const error = new Error(`limit cannot exceed ${MAX_PAGE_SIZE}`);
        error.statusCode = 400;
        throw error;
    }
    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
        const error = new Error("Requested page is too large");
        error.statusCode = 400;
        throw error;
    }

    const pipeline = [];
    if (normalizedStatus) pipeline.push({ $match: { orderStatus: normalizedStatus } });
    pipeline.push({ $sort: { createdAt: -1, _id: -1 } });

    if (normalizedCity || normalizedPostalCode) {
        pipeline.push(
            {
                $lookup: {
                    from: OrderDetail.collection.name,
                    localField: "detail",
                    foreignField: "_id",
                    as: "orderDetail",
                },
            },
            { $unwind: "$orderDetail" }
        );

        const detailFilter = {};
        if (normalizedCity) {
            detailFilter["orderDetail.shippingAddress.city"] = {
                $regex: `^${escapeRegex(normalizedCity)}$`,
                $options: "i",
            };
        }
        if (normalizedPostalCode) {
            detailFilter["orderDetail.shippingAddress.postalCode"] = {
                $regex: escapeRegex(normalizedPostalCode),
                $options: "i",
            };
        }
        pipeline.push({ $match: detailFilter });
    }

    if (normalizedSearch) {
        const pattern = escapeRegex(normalizedSearch);
        pipeline.push(
            {
                $lookup: {
                    from: User.collection.name,
                    localField: "user",
                    foreignField: "_id",
                    as: "customer",
                },
            },
            { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },
            {
                $match: {
                    $or: [
                        { "customer.name": { $regex: pattern, $options: "i" } },
                        { "customer.email": { $regex: pattern, $options: "i" } },
                        {
                            $expr: {
                                $regexMatch: {
                                    input: { $toString: "$_id" },
                                    regex: pattern,
                                    options: "i",
                                },
                            },
                        },
                    ],
                },
            }
        );
    }

    pipeline.push({
        $facet: {
            orders: [
                { $skip: offset },
                { $limit: limit },
                { $project: { _id: 1 } },
            ],
            total: [{ $count: "count" }],
        },
    });

    const [pageResults, statusCounts, cities] = await Promise.all([
        Order.aggregate(pipeline),
        Order.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
        OrderDetail.distinct("shippingAddress.city", {
            "shippingAddress.city": { $nin: [null, ""] },
        }),
    ]);
    const pageResult = pageResults[0] || { orders: [], total: [] };

    const ids = pageResult.orders.map(({ _id }) => _id);
    const orders = ids.length
        ? await Order.find({ _id: { $in: ids } })
            .populate(ITEM_POPULATE)
            .populate("user", "name email")
            .sort({ createdAt: -1, _id: -1 })
        : [];
    const counts = Object.fromEntries(statusCounts.map(({ _id, count }) => [_id, count]));
    const total = pageResult.total[0]?.count || 0;

    return {
        data: orders.map(serializeOrder),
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
