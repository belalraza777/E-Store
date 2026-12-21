import Order from "../models/orderModel.js";
import OrderDetail from "../models/orderDetailModel.js";
import mongoose from "mongoose";

//Helper functions to parse webhook payloads and extract event timestamps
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


// Handle incoming courier webhooks [Update courierStatus in OrderDetail and statusHistory]
export const courierWebhook = async (req, res) => {
    const { orderId, status, at } = parseWebhookBody(req);
    if (!mongoose.isValidObjectId(orderId)) {
        return res.status(404).json({ success: false, message: "Order not found" });
    }
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    if (order.orderStatus === "cancelled") return res.status(200).json({ success: true });
    // Unknown courier events are acknowledged but never applied.
    if (!["packed", "handed_over"].includes(status)) return res.status(200).json({ success: true });

    // Accept a webhook only when it advances the courier's ranked state.
    const lowerStatuses = status === "packed"
        ? ["none", "received"]
        : ["none", "received", "packed"];
    await OrderDetail.findOneAndUpdate(
        { order: orderId, courierStatus: { $in: lowerStatuses } },
        {
            $set: { courierStatus: status },
            $push: { statusHistory: { status, at: getEventTime(at) } },
        }
    );

    return res.status(200).json({ success: true });
};


// Handle incoming delivery webhooks [Update deliveryStatus in OrderDetail and statusHistory, update Order status and paymentStatus]
export const deliveryWebhook = async (req, res) => {
    const {
        orderId, status, at, codCollected, deliveryBoyName, deliveryBoyPhone,
    } = parseWebhookBody(req);
    if (!mongoose.isValidObjectId(orderId)) {
        return res.status(404).json({ success: false, message: "Order not found" });
    }
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    if (order.orderStatus === "cancelled") return res.status(200).json({ success: true });
    // Unknown delivery events are acknowledged but never applied.
    if (!["out_for_delivery", "delivered", "failed"].includes(status)) {
        return res.status(200).json({ success: true });
    }

    // A terminal delivery result can only replace pending or in-progress states.
    const lowerStatuses = status === "out_for_delivery"
        ? ["pending"]
        : ["pending", "out_for_delivery"];
    const historyStatus = status === "failed" ? "delivery_failed" : status;
    await OrderDetail.findOneAndUpdate(
        { order: orderId, deliveryStatus: { $in: lowerStatuses } },
        {
            $set: { deliveryStatus: status, deliveryBoyName, deliveryBoyPhone },
            $push: { statusHistory: { status: historyStatus, at: getEventTime(at) } },
        }
    );

    // Update order state independently so retries can repair a partial prior update.
    if (status === "out_for_delivery") {
        await Order.findOneAndUpdate(
            { _id: orderId, orderStatus: "placed" },
            { $set: { orderStatus: "shipped" } }
        );
    } else if (status === "delivered") {
        const update = { orderStatus: "delivered" };
        // COD is only marked paid when delivery confirms cash collection.
        if (order.paymentMethod === "COD" && codCollected === true) {
            update.paymentStatus = "paid";
        } else if (order.paymentMethod === "COD") {
            console.warn(`COD delivery for order ${orderId} was not marked as collected`);
        }
        await Order.findOneAndUpdate(
            { _id: orderId, orderStatus: { $in: ["placed", "shipped"] } },
            { $set: update }
        );
    }
    // Failed deliveries stay shipped so an admin can decide the next action.

    return res.status(200).json({ success: true });
};
