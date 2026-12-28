import Order from "../models/orderModel.js";
import OrderDetail from "../models/orderDetailModel.js";
import mongoose from "mongoose";
import { sendEmail } from "../config/email.js";
import { addOrderStatusLog } from "../services/orderStatusLogService.js";

//Template for delivery status emails
const DELIVERY_EMAILS = {
    out_for_delivery: ["Your order is out for delivery", "Your order is out for delivery today."],
    delivered: ["Your order was delivered", "Your order has been marked as delivered."],
    failed: ["We could not deliver your order", "A delivery attempt was unsuccessful."],
};

// Notify the user about the delivery status change via email
const notifyDeliveryStatus = (order, status, details = {}) => {
    const notification = DELIVERY_EMAILS[status];
    const email = order.user?.email;
    if (!notification || !email) return;

    const name = order.user.name ? `Hi ${order.user.name},\n\n` : "";
    const reason = status === "failed" && details.failReason
        ? `\nReason: ${details.failReason}`
        : "";
    sendEmail(
        email,
        `${notification[0]} — order ${order._id}`,
        `${name}${notification[1]}${reason}\n\nYou can view your order status from your E-Store account.\n\n- E-Store Team`
    ).catch((error) => console.error(`Delivery status email failed for order ${order._id}:`, error));
};

// Parse the raw webhook body from the request
const parseWebhookBody = (req) => {
    try {
        return JSON.parse(req.rawBody.toString("utf8")) || {};
    } catch {
        const error = new Error("Invalid webhook payload");
        error.statusCode = 400;
        throw error;
    }
};

const getEventTime = (at) => {
    const eventAt = typeof at === "string" || typeof at === "number" ? new Date(at) : null;
    return eventAt && !Number.isNaN(eventAt.getTime()) ? eventAt : new Date();
};

const VALID_STATUSES = new Set([
    "created",
    "pickup_assigned",
    "picked_up",
    "at_warehouse",
    "packed",
    "delivery_assigned",
    "out_for_delivery",
    "failed",
    "delivered",
    "cancelled",
]);
const previousStatuses = (status) => {
    const sources = {
        created: [null],
        pickup_assigned: ["created"],
        picked_up: ["pickup_assigned"],
        at_warehouse: ["picked_up"],
        packed: ["at_warehouse"],
        delivery_assigned: ["packed", "failed", "delivery_assigned"],
        out_for_delivery: ["delivery_assigned"],
        failed: ["out_for_delivery"],
        delivered: ["out_for_delivery"],
        cancelled: ["created", "pickup_assigned"],
    };
    return sources[status] || [];
};

// Apply the shipment event to the order and order detail, updating statuses and notifying the user
const applyShipmentEvent = async (req, res) => {
    const payload = parseWebhookBody(req);
    const { reference, at, deliveryBoyName, deliveryBoyPhone, failReason, codCollected } = payload;
    const status = payload.status;

    if (!mongoose.isValidObjectId(reference)) {
        return res.status(404).json({ success: false, message: "Order not found" });
    }
    if (!VALID_STATUSES.has(status)) return res.status(200).json({ success: true });

    const order = await Order.findById(reference).populate("user", "name email");
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    if (order.orderStatus === "cancelled") return res.status(200).json({ success: true });
    if (status === "delivered" && order.paymentMethod === "COD" && codCollected !== true) {
        return res.status(400).json({ success: false, message: "COD delivery must confirm cash collection" });
    }

    const eventAt = getEventTime(at);
    const from = previousStatuses(status);
    const update = {
        $set: {
            shipmentStatus: status,
            ...(status === "created" && typeof payload.pickupCode === "string"
                ? { pickupCode: payload.pickupCode, shipmentSendStatus: "sent" }
                : {}),
            ...(typeof deliveryBoyName === "string" ? { deliveryBoyName } : {}),
            ...(typeof deliveryBoyPhone === "string" ? { deliveryBoyPhone } : {}),
            ...(status === "delivered" ? { deliveryStatus: "delivered" } : {}),
            ...(status === "out_for_delivery" ? { deliveryStatus: "out_for_delivery" } : {}),
            ...(status === "failed" ? { deliveryStatus: "failed" } : {}),
            ...(status === "delivery_assigned" ? { deliveryStatus: "pending" } : {}),
        },
    };

    const detail = await OrderDetail.findOneAndUpdate(
        {
            order: reference,
            shipmentStatus: { $in: from },
        },
        update,
        { new: true }
    );

    if (!detail) {
        // A repeated or out-of-order event is acknowledged without changing state.
        return res.status(200).json({ success: true });
    }

    try {
        await addOrderStatusLog(reference, status, "logistics", {
            at: eventAt,
            ...(typeof payload.eventId === "string" ? { eventId: payload.eventId } : {}),
            ...(typeof failReason === "string" ? { details: { failReason } } : {}),
        });
    } catch (error) {
        if (error?.code !== 11000) throw error;
    }

    if (status === "out_for_delivery") {
        await Order.findOneAndUpdate(
            { _id: reference, orderStatus: "placed" },
            { $set: { orderStatus: "shipped" } }
        );
    } else if (status === "delivered") {
        await Order.findOneAndUpdate(
            { _id: reference, orderStatus: { $in: ["placed", "shipped"] } },
            {
                $set: {
                    orderStatus: "delivered",
                    ...(order.paymentMethod === "COD" && codCollected === true
                        ? { paymentStatus: "paid" }
                        : {}),
                },
            }
        );
    }

    notifyDeliveryStatus(order, status, { failReason });
    return res.status(200).json({ success: true });
};

export const logisticsWebhook = (req, res) => applyShipmentEvent(req, res);