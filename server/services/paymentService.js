import Razorpay from "razorpay";
import crypto from "crypto";
import Order from "../models/orderModel.js";
import OrderDetail from "../models/orderDetailModel.js";
import Product from "../models/productModel.js";
import { sendEmail } from "../config/email.js";
import { deleteCachePattern } from "../utils/cache.js";
import { addOrderStatusLog } from "./orderStatusLogService.js";

/*
 * PAYMENT SERVICE (Razorpay)
 * Every function returns { success, statusCode, message }.
 *
 * Client side:
 *   createRazorpayOrderLogic   start an online payment
 *   verifyPaymentLogic         client calls this after paying
 *   markPaymentFailedLogic     client calls this if the payment is cancelled
 * Razorpay side (webhooks):
 *   verifyWebhookSignature, handleWebhookEventLogic,
 *   handlePaymentCapturedWebhookLogic, handlePaymentFailedWebhookLogic
 * Refund:
 *   processRefundService       full refund for a paid online order
 */

// Razorpay instance
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Put stock back for the order items and clear product caches.
// Used by every place that cancels an unpaid order.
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
   CREATE RAZORPAY ORDER
   ===================================================== */
export const createRazorpayOrderLogic = async (orderId, userId) => {
    if (!orderId) {
        return { success: false, statusCode: 400, message: "Order ID is required" };
    }

    const order = await Order.findById(orderId).populate("detail");
    if (!order) {
        return { success: false, statusCode: 404, message: "Order not found" };
    }

    // Only the owner can pay for this order
    if (order.user.toString() !== userId) {
        return { success: false, statusCode: 403, message: "Not authorized to pay for this order" };
    }

    // Prevent double payment
    if (order.paymentStatus === "paid") {
        return { success: false, statusCode: 400, message: "Order already paid" };
    }
    if (order.paymentMethod !== "Online") {
        return { success: false, statusCode: 400, message: "Payment method is not Online" };
    }

    const amount = order.totalAmount;
    if (!amount || isNaN(amount) || amount <= 0) {
        return { success: false, statusCode: 400, message: "Invalid order amount" };
    }

    // Create the order on Razorpay (amount is in paise)
    const razorpayOrder = await razorpay.orders.create({
        amount: Math.round(amount * 100),
        currency: "INR",
        receipt: `order_${order._id}`,
    });

    // Save the Razorpay order id so we can match it later
    order.detail.razorpay = { orderId: razorpayOrder.id };
    order.paymentStatus = "pending";
    await order.save();
    await order.detail.save();

    return { success: true, razorpayOrder };
};


/* =====================================================
   VERIFY PAYMENT (client calls this after paying)
   ===================================================== */
export const verifyPaymentLogic = async (
    { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId },
    userId
) => {
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
        return { success: false, statusCode: 400, message: "Missing payment details" };
    }

    const order = await Order.findById(orderId)
        .populate("user", "email")
        .populate("detail");
    if (!order) {
        return { success: false, statusCode: 404, message: "Order not found" };
    }

    // Only the owner can verify this payment
    if (order.user._id.toString() !== userId) {
        return { success: false, statusCode: 403, message: "Not authorized to verify this payment" };
    }

    // Already handled (for example by the webhook)
    if (order.paymentStatus === "paid") {
        return { success: true, statusCode: 200, message: "Payment already verified" };
    }

    // Already cancelled because of a failure: do not restore stock again
    if (order.paymentStatus === "failed" && order.orderStatus === "cancelled") {
        return { success: false, statusCode: 400, message: "Order already cancelled due to payment failure" };
    }

    // The Razorpay order id must be the one we saved for this order
    if (order.detail.razorpay?.orderId !== razorpay_order_id) {
        return { success: false, statusCode: 400, message: "Order mismatch" };
    }

    // Check the signature: HMAC of "razorpayOrderId|paymentId" with our secret
    const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(razorpay_order_id + "|" + razorpay_payment_id)
        .digest("hex");

    if (expectedSignature !== razorpay_signature) {
        // Bad signature: cancel the order and put the stock back
        order.paymentStatus = "failed";
        order.orderStatus = "cancelled";
        order.detail.cancelReason = "Payment verification failed";
        await Promise.all([order.save(), order.detail.save()]);
        await addOrderStatusLog(order._id, "cancelled", "payment");

        await restoreStock(order.detail.items);

        // Email is not critical
        if (order.user?.email) {
            sendEmail(
                order.user.email,
                "Order Cancelled - E-Store",
                `Your order (ID: ${order._id}) has been cancelled due to payment verification failure. If you have questions, contact support.\n\n- E-Store Team`
            ).catch((err) => console.error("Order cancellation email failed:", err));
        }

        return { success: false, statusCode: 400, message: "Invalid payment signature" };
    }

    // Signature is valid: mark the order as paid
    order.paymentStatus = "paid";
    order.detail.razorpay.paymentId = razorpay_payment_id;
    order.detail.razorpay.signature = razorpay_signature;
    await order.save();
    await order.detail.save();

    if (order.user?.email) {
        sendEmail(
            order.user.email,
            "Payment Confirmation - E-Store",
            `Your payment for order ${order._id} has been successfully processed. Thank you for shopping with us!`
        ).catch((err) => console.error("Payment confirmation email failed:", err));
    }

    return { success: true, statusCode: 200, message: "Payment verified successfully" };
};


/* =====================================================
   MARK PAYMENT FAILED (user closed the payment window / timeout)
   ===================================================== */
export const markPaymentFailedLogic = async (orderId, reason, userId) => {
    if (!orderId) {
        return { success: false, statusCode: 400, message: "Order ID is required" };
    }

    const order = await Order.findById(orderId)
        .populate("user", "email")
        .populate("detail");
    if (!order) {
        return { success: false, statusCode: 404, message: "Order not found" };
    }

    // Only the owner can update this payment
    if (order.user._id.toString() !== userId) {
        return { success: false, statusCode: 403, message: "Not authorized to update this payment" };
    }
    if (order.paymentMethod !== "Online") {
        return { success: false, statusCode: 400, message: "Payment method is not Online" };
    }
    if (order.paymentStatus === "paid") {
        return { success: false, statusCode: 400, message: "Order already paid" };
    }

    // Duplicate callback: already cancelled, nothing more to do
    if (order.paymentStatus === "failed" && order.orderStatus === "cancelled") {
        return { success: true, statusCode: 200, message: "Order already cancelled" };
    }

    // Mark the order failed/cancelled
    order.paymentStatus = "failed";
    order.orderStatus = "cancelled";
    order.detail.cancelReason = reason || "Payment cancelled by user";
    await Promise.all([order.save(), order.detail.save()]);
    await addOrderStatusLog(order._id, "cancelled", "payment");

    await restoreStock(order.detail.items);

    if (order.user?.email) {
        sendEmail(
            order.user.email,
            "Order Cancelled - E-Store",
            `Your order (ID: ${order._id}) has been cancelled. Reason: ${order.detail.cancelReason}. If you have questions, contact support.\n\n- E-Store Team`
        ).catch((err) => console.error("Order cancellation email failed:", err));
    }

    return { success: true, statusCode: 200, message: "Order cancelled successfully" };
};


/* =====================================================
   WEBHOOKS (Razorpay calls us directly)
   ===================================================== */

// Check that the webhook really came from Razorpay.
// Razorpay signs the RAW request body with the webhook secret
// (set in the Razorpay Dashboard, different from key_secret).
export const verifyWebhookSignature = (rawBody, signature) => {
    if (!rawBody || !signature) return false;

    const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest("hex");

    // Timing-safe compare. Different lengths throw, which means "not equal".
    try {
        return crypto.timingSafeEqual(
            Buffer.from(expectedSignature, "utf8"),
            Buffer.from(signature, "utf8")
        );
    } catch {
        return false;
    }
};

// The controller calls this after the signature is verified
export const handleWebhookEventLogic = async (event, payload) => {
    switch (event) {
        case "payment.captured":
            return handlePaymentCapturedWebhookLogic(payload);

        case "payment.failed":
            return handlePaymentFailedWebhookLogic(payload);

        default:
            // Unknown events get 200 so Razorpay does not keep retrying them
            return { success: true, statusCode: 200, message: `Event "${event}" ignored` };
    }
};

// WEBHOOK: payment.captured (money received)
export const handlePaymentCapturedWebhookLogic = async (payload) => {
    const paymentEntity = payload?.payment?.entity;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    if (!razorpayOrderId) {
        return { success: false, statusCode: 400, message: "Missing order_id in webhook payload" };
    }

    // Find the order from the Razorpay order id
    const detail = await OrderDetail.findOne({ "razorpay.orderId": razorpayOrderId })
        .populate({ path: "order", populate: { path: "user", select: "email" } });
    const order = detail?.order;

    // Unknown order: return 200 so Razorpay stops retrying
    if (!order) {
        return { success: true, statusCode: 200, message: "Order not found for webhook order_id" };
    }

    // Already handled by /verify or an earlier webhook
    if (order.paymentStatus === "paid") {
        return { success: true, statusCode: 200, message: "Order already marked as paid" };
    }

    // Order was cancelled before the money arrived: we do not revive it
    if (order.paymentStatus === "failed" || order.orderStatus === "cancelled") {
        return { success: true, statusCode: 200, message: "Order already cancelled, ignoring captured webhook" };
    }

    order.paymentStatus = "paid";
    detail.razorpay.paymentId = razorpayPaymentId;
    await order.save();
    await detail.save();

    if (order.user?.email) {
        sendEmail(
            order.user.email,
            "Payment Confirmation - E-Store",
            `Your payment for order ${order._id} has been successfully processed. Thank you for shopping with us!`
        ).catch((err) => console.error("Payment confirmation email failed:", err));
    }

    return { success: true, statusCode: 200, message: "Order marked as paid via webhook" };
};

// WEBHOOK: payment.failed
export const handlePaymentFailedWebhookLogic = async (payload) => {
    const razorpayOrderId = payload?.payment?.entity?.order_id;

    if (!razorpayOrderId) {
        return { success: false, statusCode: 400, message: "Missing order_id in webhook payload" };
    }

    // Find the order from the Razorpay order id
    const detail = await OrderDetail.findOne({ "razorpay.orderId": razorpayOrderId })
        .populate({ path: "order", populate: { path: "user", select: "email" } });
    const order = detail?.order;

    if (!order) {
        return { success: true, statusCode: 200, message: "Order not found for webhook order_id" };
    }

    // An old failed event must never undo a payment that already succeeded
    if (order.paymentStatus === "paid") {
        return { success: true, statusCode: 200, message: "Order already paid, ignoring failed webhook" };
    }

    // Duplicate webhook retry: do not restore stock twice
    if (order.paymentStatus === "failed" && order.orderStatus === "cancelled") {
        return { success: true, statusCode: 200, message: "Order already cancelled" };
    }

    order.paymentStatus = "failed";
    order.orderStatus = "cancelled";
    detail.cancelReason = "Payment failed (webhook)";
    await Promise.all([order.save(), detail.save()]);
    await addOrderStatusLog(order._id, "cancelled", "payment");

    await restoreStock(detail.items);

    if (order.user?.email) {
        sendEmail(
            order.user.email,
            "Order Cancelled - E-Store",
            `Your order (ID: ${order._id}) has been cancelled due to payment failure. If you have questions, contact support.\n\n- E-Store Team`
        ).catch((err) => console.error("Order cancellation email failed:", err));
    }

    return { success: true, statusCode: 200, message: "Order marked as failed via webhook" };
};


/* =====================================================
   PROCESS REFUND
   Full refund for an order that was paid online (used when it is cancelled).
   ===================================================== */
export const processRefundService = async (order) => {
    // Only online orders that were paid can be refunded
    if (order.paymentMethod !== "Online" || order.paymentStatus !== "paid") return;

    const detail = await OrderDetail.findById(order.detail);
    if (!detail?.razorpay?.paymentId) return;

    // Ask Razorpay for a full refund (amount in paise)
    const refund = await razorpay.payments.refund(detail.razorpay.paymentId, {
        amount: Math.round(order.totalAmount * 100),
        speed: "normal",
        notes: { reason: detail.cancelReason || "Order cancelled by user" },
    });

    // Save the refund details (amount back in rupees)
    order.paymentStatus = "refunded";
    detail.refund = {
        refundId: refund.id,
        amount: refund.amount / 100,
        status: "initiated",
        initiatedAt: new Date(),
    };
    await order.save();
    await detail.save();
};