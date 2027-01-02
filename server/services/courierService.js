import axios from "axios";
import Order from "../models/orderModel.js";

const LOGISTICS_TIMEOUT = 5000;
const LOGISTICS_SHIPMENT_STATUSES = new Set([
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

const logisticsConfig = () => {
    const baseUrl = (process.env.LOGISTICS_URL || "").replace(/\/+$/, "");
    const clientKey = process.env.LOGISTICS_CLIENT_KEY;

    if (!baseUrl || !clientKey) {
        const error = new Error("Logistics service is not configured");
        error.statusCode = 503;
        throw error;
    }

    return { baseUrl, clientKey };
};

const serviceError = (error) => {
    const failure = new Error(
        error.response?.data?.message || "Could not reach Logistics. Please try again."
    );

    const remoteStatus = error.response?.status;
    failure.statusCode = remoteStatus >= 400 && remoteStatus < 500 ? remoteStatus : 502;

    return failure;
};

const storeAddress = () => {
    const address = {
        name: process.env.LOGISTICS_SENDER_NAME,
        phone: process.env.LOGISTICS_SENDER_PHONE,
        address: process.env.LOGISTICS_SENDER_ADDRESS,
        city: process.env.LOGISTICS_SENDER_CITY,
        postalCode: process.env.LOGISTICS_SENDER_POSTAL_CODE,
        country: process.env.LOGISTICS_SENDER_COUNTRY || "India",
    };

    if (Object.entries(address).some(([key, value]) => key !== "country" && !value?.trim())) {
        const error = new Error("Store sender address is not configured for Logistics");
        error.statusCode = 503;
        throw error;
    }

    return address;
};

export const sendToCourier = async (orderId) => {
    const order = await Order.findById(orderId)
        .populate("detail")
        .populate("user", "name phone");

    if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
    }

    if (!order.detail?.shippingAddress) {
        const error = new Error("Order shipping address not found");
        error.statusCode = 400;
        throw error;
    }

    const { baseUrl, clientKey } = logisticsConfig();
    const address = order.detail.shippingAddress;

    const payload = {
        reference: String(order._id),
        sender: storeAddress(),
        receiver: {
            name: address.name || order.user?.name,
            phone: address.phone || order.user?.phone,
            address: address.address,
            city: address.city,
            postalCode: address.postalCode,
            country: address.country || "India",
        },
        codAmount: order.paymentMethod === "COD" ? order.totalAmount : 0,
        currency: "INR",
    };

    if (!payload.receiver.name || !payload.receiver.phone) {
        const error = new Error("Customer name and phone are required for courier shipment");
        error.statusCode = 400;
        throw error;
    }

    try {
        const response = await axios.post(`${baseUrl}/shipments`, payload, {
            headers: { "x-api-key": clientKey },
            timeout: LOGISTICS_TIMEOUT,
            validateStatus: () => true,
        });

        const shipment = response.data?.data || response.data;

        if (
            ![200, 201].includes(response.status) ||
            !shipment?.shipmentId ||
            shipment.reference !== String(order._id) ||
            !shipment.pickupCode ||
            !LOGISTICS_SHIPMENT_STATUSES.has(shipment.status)
        ) {
            const statusCode = response.status >= 400 && response.status < 500
                ? response.status
                : 502;

            throw Object.assign(
                new Error(response.data?.message || "Logistics did not confirm the shipment"),
                { statusCode }
            );
        }

        return shipment;
    } catch (error) {
        if (error.statusCode) throw error;
        throw serviceError(error);
    }
};

export const cancelCourier = async (orderId) => {
    const { baseUrl, clientKey } = logisticsConfig();

    try {
        const response = await axios.post(
            `${baseUrl}/shipments/${encodeURIComponent(String(orderId))}/cancel`,
            {},
            {
                headers: { "x-api-key": clientKey },
                timeout: LOGISTICS_TIMEOUT,
                validateStatus: () => true,
            }
        );

        // A missing shipment is already absent from Logistics.
        if ([200, 404].includes(response.status)) return;

        const error = new Error(
            response.data?.message || "Could not cancel shipment through Logistics"
        );

        error.statusCode = response.status === 409 ? 409 : 502;
        throw error;
    } catch (error) {
        if (error.statusCode) throw error;
        throw serviceError(error);
    }
};