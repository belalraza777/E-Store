import axios from "axios";
import Order from "../models/orderModel.js";

const COURIER_TIMEOUT = 5000;

const courierError = (message) => {
    const error = new Error(message);
    error.statusCode = 502;
    return error;
};

const courierUrl = (path) => `${process.env.COURIER_URL?.replace(/\/+$/, "")}${path}`;

// Send order details to courier service for pickup and delivery
export const sendToCourier = async (orderId) => {
    const order = await Order.findById(orderId)
        .populate("detail")
        .populate("user", "name phone");

    if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
    }

    const address = order.detail.shippingAddress;
    const payload = {
        orderId: String(order._id),
        customerName: order.user.name,
        customerPhone: order.user.phone,
        address: address.address,
        city: address.city.toLowerCase(),
        postalCode: address.postalCode,
        codAmount: order.paymentMethod === "COD" ? order.totalAmount : 0,
    };

    try {
        const response = await axios.post(
            courierUrl("/parcels"),
            payload,
            {
                headers: { "x-api-key": process.env.COURIER_API_KEY },
                timeout: COURIER_TIMEOUT,
                validateStatus: () => true,
            }
        );

        // The courier confirms parcel creation with either 200 or 201.
        if (![200, 201].includes(response.status)) {
            throw courierError("Could not reach courier, try again");
        }
    } catch (error) {
        if (error.statusCode === 502) throw error;
        throw courierError("Could not reach courier, try again");
    }
};

// Cancel an order with the courier service
export const cancelCourier = async (orderId) => {
    try {
        const response = await axios.post(
            courierUrl(`/parcels/${orderId}/cancel`),
            {},
            {
                headers: { "x-api-key": process.env.COURIER_API_KEY },
                timeout: COURIER_TIMEOUT,
                validateStatus: () => true,
            }
        );

        // A missing parcel is already cancelled; a conflict means delivery has begun.
        if ([200, 404].includes(response.status)) return;
        if (response.status === 409) {
            const error = new Error("Order is already with delivery and cannot be cancelled");
            error.statusCode = 409;
            throw error;
        }
        throw courierError("Could not reach courier, try again");
    } catch (error) {
        if (error.statusCode === 409 || error.statusCode === 502) throw error;
        throw courierError("Could not reach courier, try again");
    }
};
