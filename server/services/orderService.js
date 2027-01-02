import Order from "../models/orderModel.js";
import OrderDetail from "../models/orderDetailModel.js";
import Product from "../models/productModel.js";
import Cart from "../models/cartModel.js";
import User from "../models/userModel.js";
import { sendEmail } from "../config/email.js";
import * as paymentService from "../services/paymentService.js";
import { deleteCachePattern } from "../utils/cache.js";
import mongoose from "mongoose";
import { cancelCourier } from "./courierService.js";
import { getShippingFee } from "../config/shipping.js";
import { addOrderStatusLog, attachOrderStatusLogs } from "./orderStatusLogService.js";

/*
 * ORDER SERVICE
 * Business logic only. Controllers handle request/response.
 *
 * Functions in this file:
 *   serializeOrder      join Order + OrderDetail into one flat object
 *   createOrderLogic    place an order
 *   getMyOrdersLogic    list my orders
 *   getOrderByIdLogic   one order
 *   cancelOrderLogic    cancel an order
 */

// Create an error with an HTTP status code
const httpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// Populate used in every customer response (same shape everywhere)
const ORDER_POPULATE = {
    path: "detail",
    populate: { path: "items.product", select: "title slug price discount images" },
};

// Put stock back for a list of items [{ product, quantity }] and clear caches.
// Used when an order fails to be created, and when an order is cancelled.
const restoreStock = async (items) => {
    for (const item of items) {
        const product = await Product.findByIdAndUpdate(
            item.product,
            { $inc: { stock: item.quantity } },
            { new: true }
        );
        await deleteCachePattern("getAllProducts:*");
        await deleteCachePattern("searchProducts:*");
        await deleteCachePattern(`getProductBySlug:${product?.slug}`);
    }
};


/* =====================================================
   SERIALIZE ORDER
   Order and OrderDetail are stored separately, but the API returns
   them as ONE flat object, so the frontend never sees the split.
   ===================================================== */
export const serializeOrder = (order, { includePickupCode = false } = {}) => {
    const data = order.toObject ? order.toObject() : order;
    if (!data.detail || typeof data.detail !== "object") return data;

    // Remove the detail's own bookkeeping fields, keep the rest
    const { order: _o, _id: _id, createdAt: _c, updatedAt: _u, ...detail } = data.detail;

    // Timeline sorted oldest to newest
    const statusHistory = [...(data.statusHistory || detail.statusHistory || [])].sort(
        (a, b) => new Date(a.at) - new Date(b.at)
    );

    const serialized = { ...data, ...detail, statusHistory };
    if (!includePickupCode) delete serialized.pickupCode;
    return serialized;
};


/* =====================================================
   CREATE ORDER
   POST /api/v1/orders
   items: [{ product, quantity }]
   Transactions are off, so if something fails we undo by hand:
   put the stock back and delete anything half-created.
   ===================================================== */
export const createOrderLogic = async (userId, items, shippingAddress, paymentMethod) => {
    const shippingFee = getShippingFee();
    // Pre-generate both ids (Order needs detail's id, OrderDetail needs order's id)
    const orderId = new mongoose.Types.ObjectId();
    const detailId = new mongoose.Types.ObjectId();

    const deductedItems = []; // stock we already took, so we can give it back on failure
    let order;

    try {
        // 1. Every product must exist
        const productIds = items.map((item) => item.product);
        const count = await Product.countDocuments({ _id: { $in: productIds } });
        if (count !== productIds.length) {
            throw httpError(404, "Product not found");
        }

        // 2. Deduct stock item by item and calculate totals.
        //    Each deduction is atomic: it only works if enough stock is left.
        const orderItems = [];
        let subtotal = 0;
        let totalAmount = 0;

        for (const item of items) {
            const product = await Product.findOneAndUpdate(
                { _id: item.product, stock: { $gte: item.quantity } },
                { $inc: { stock: -item.quantity } },
                { new: true }
            );
            if (!product) {
                throw httpError(400, `Insufficient stock for product ID: ${item.product}`);
            }
            deductedItems.push({ product: product._id, quantity: item.quantity });

            await deleteCachePattern("getAllProducts:*");
            await deleteCachePattern("searchProducts:*");
            await deleteCachePattern(`getProductBySlug:${product.slug}`);

            // Price always comes from the database, never from the request
            const finalPrice = product.discountPrice ?? product.price;
            orderItems.push({
                product: product._id,
                quantity: item.quantity,
                price: product.price,
                discount: finalPrice,
            });
            subtotal += product.price * item.quantity;
            totalAmount += finalPrice * item.quantity;
        }
        totalAmount += shippingFee;

        // 3. Create the Order and its OrderDetail
        order = await Order.create({
            _id: orderId,
            user: userId,
            paymentMethod: paymentMethod.trim(),
            subtotal,
            shippingFee,
            totalAmount,
            detail: detailId,
        });
        await OrderDetail.create({
            _id: detailId,
            order: orderId,
            items: orderItems,
            shippingAddress,
        });
        await addOrderStatusLog(orderId, "placed", "customer", { at: order.createdAt });
    } catch (error) {
        // Undo: give the stock back and remove anything half-created
        try {
            await restoreStock(deductedItems);
            await Order.deleteOne({ _id: orderId });
            await OrderDetail.deleteOne({ _id: detailId });
        } catch (undoError) {
            console.error("Order undo failed:", undoError);
        }
        throw error;
    }

    // 4. The order is saved. Nothing below may fail the order.
    await order.populate(ORDER_POPULATE);

    // Confirmation email (not critical)
    const user = await User.findById(userId);
    if (user && user.email) {
        sendEmail(
            user.email,
            "Order Confirmation - E-Store",
            `Hi ${user.name},\n\nYour order has been placed successfully!\nOrder ID: ${order._id}\nTotal: ₹${order.totalAmount}\n\nThank you for shopping with us!\n\n- E-Store Team`
        ).catch((err) => console.error("Order confirmation email failed:", err));
    }

    // Empty the cart (the order already exists, so just log a failure)
    try {
        await Cart.findOneAndUpdate(
            { user: userId },
            { $set: { items: [], totalPrice: 0, totalDiscountPrice: 0 } }
        );
    } catch (err) {
        console.error("Clearing cart failed:", err);
    }

    return serializeOrder(await attachOrderStatusLogs(order));
};


/* =====================================================
   GET MY ORDERS (newest first)
   ===================================================== */
export const getMyOrdersLogic = async (userId) => {
    const orders = await Order.find({ user: userId })
        .populate(ORDER_POPULATE)
        .sort({ createdAt: -1 });

    const ordersWithLogs = await attachOrderStatusLogs(orders);
    return ordersWithLogs.map(serializeOrder);
};


/* =====================================================
   GET ONE ORDER (only its owner can see it)
   ===================================================== */
export const getOrderByIdLogic = async (orderId, userId) => {
    const order = await Order.findById(orderId)
        .populate(ORDER_POPULATE)
        .populate("user", "name email");

    if (!order) throw httpError(404, "Order not found");

    // user may be populated (object) or not (id)
    const orderUserId = order.user._id ? order.user._id.toString() : order.user.toString();
    if (orderUserId !== userId) {
        throw httpError(403, "Not authorized to view this order");
    }

    return serializeOrder(await attachOrderStatusLogs(order));
};


/* =====================================================
   CANCEL ORDER (by the customer)
   Steps: Checks -> Claim cancellation -> Cancel Logistics shipment -> Complete cancellation -> Restore stock -> Refund if needed -> Send email
   ===================================================== */
export const cancelOrderLogic = async (orderId, userId, reason) => {
    // 1. Checks
    const cancelReason = reason?.trim();
    if (!cancelReason) throw httpError(400, "Cancel Reason is Required");

    const order = await Order.findById(orderId).populate("detail");
    if (!order) throw httpError(404, "Order not found");

    if (order.user.toString() !== userId) {
        throw httpError(403, "Not authorized to cancel this order");
    }

    if (order.orderStatus === "cancelled") {
        throw httpError(400, "Order is already cancelled");
    }

    if (order.orderStatus === "delivered") {
        throw httpError(400, "Cannot cancel delivered order");
    }

    if (!order.detail) {
        throw httpError(404, "Order details not found");
    }

    const shipmentStatus = order.detail.shipmentStatus;

    // A parcel already collected cannot be cancelled.
    if (
        [
            "picked_up",
            "at_warehouse",
            "packed",
            "delivery_assigned",
            "out_for_delivery",
            "failed",
            "delivered",
        ].includes(shipmentStatus)
    ) {
        throw httpError(400, "Cannot cancel order after the pickup person has collected it");
    }

    // 2. Claim cancellation (only one request can win).
    const claimed = await Order.findOneAndUpdate(
        {
            _id: orderId,
            user: userId,
            orderStatus: { $nin: ["cancelled", "delivered"] },
        },
        { $set: { orderStatus: "cancellation_pending" } },
        { new: true }
    );

    if (!claimed) {
        throw httpError(400, "Order cancellation is already in progress or unavailable");
    }

    // 3. Cancel the Logistics shipment first.
    try {
        if (
            shipmentStatus ||
            order.detail.shipmentSendStatus !== "pending"
        ) {
            await cancelCourier(order._id);
        }
    } catch (error) {
        // Restore original order status if Logistics cancellation fails.
        await Order.updateOne(
            { _id: orderId, orderStatus: "cancellation_pending" },
            { $set: { orderStatus: order.orderStatus } }
        );

        throw error;
    }

    // 4. Complete cancellation.
    const cancelled = await Order.findOneAndUpdate(
        { _id: orderId, orderStatus: "cancellation_pending" },
        { $set: { orderStatus: "cancelled" } },
        { new: true }
    );

    if (!cancelled) {
        throw httpError(409, "Could not complete order cancellation");
    }

    // 5. Save reason and timeline.
    const detailUpdate = { cancelReason };

    if (
        shipmentStatus ||
        order.detail.shipmentSendStatus !== "pending"
    ) {
        detailUpdate.shipmentStatus = "cancelled";
    }

    await OrderDetail.updateOne(
        { order: orderId },
        { $set: detailUpdate }
    );

    await addOrderStatusLog(order._id, "cancelled", "customer");

    // 6. Restore stock.
    await restoreStock(order.detail.items);

    await cancelled.populate(ORDER_POPULATE);
    const response = serializeOrder(
        await attachOrderStatusLogs(cancelled)
    );

    // 7. Refund online paid orders in the background.
    const needsRefund =
        order.paymentMethod === "Online" &&
        order.paymentStatus === "paid";

    if (needsRefund) {
        paymentService.processRefundService(cancelled).catch((err) =>
            console.error(`Refund failed for order ${order._id}:`, err)
        );
    }

    // 8. Cancellation email.
    const user = await User.findById(userId);

    if (user?.email) {
        sendEmail(
            user.email,
            "Order Cancelled - E-Store",
            `Hi ${user.name},\n\nYour order (ID: ${order._id}) has been cancelled.\nReason: ${cancelReason}${needsRefund ? "\n\nYour refund has been initiated and will reflect in 5-7 business days." : ""}\n\nIf you have questions, contact support.\n\n- E-Store Team`
        ).catch((err) =>
            console.error("Order cancellation email failed:", err)
        );
    }

    return response;
};
