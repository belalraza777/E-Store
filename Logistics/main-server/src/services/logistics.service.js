
import axios from "axios";
import crypto from "crypto";
import Shipment from "../models/Shipment.js";
import { appendShipmentEvent, queueShipmentWebhook } from "./shipmentEvent.service.js";

const SERVICE_TIMEOUT = 5000;

const allowedStatuses = [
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
];

const pickupStatuses = ["created", "pickup_assigned"];
const deliveryStatuses = ["packed", "failed", "delivery_assigned"];

const httpError = (statusCode, message) =>
    Object.assign(new Error(message), { statusCode });

const serviceCities = () =>
    (process.env.SERVICE_CITIES || "")
        .split(",")
        .map((city) => city.trim().toLowerCase())
        .filter(Boolean);

// Call pickup or delivery service
const callService = async (kind, url, method, data) => {
    const urlEnv = kind === "pickup" ? "PICKUP_URL" : "DELIVERY_URL";
    const keyEnv = kind === "pickup" ? "PICKUP_API_KEY" : "DELIVERY_API_KEY";

    const baseUrl = process.env[urlEnv]?.replace(/\/+$/, "");
    const apiKey = process.env[keyEnv];

    if (!baseUrl || !apiKey) {
        throw httpError(503, `${kind} service is not configured`);
    }

    try {
        const response = await axios({
            url,
            method,
            data,
            headers: {
                "x-api-key": apiKey,
            },
            timeout: SERVICE_TIMEOUT,
            validateStatus: () => true,
        });

        if (response.status < 200 || response.status >= 300) {
            throw httpError(
                response.status === 409 ? 409 : 502,
                response.data?.message || "Connected service rejected the request"
            );
        }

        return response.data;
    } catch (error) {
        if (error.statusCode) throw error;

        throw httpError(
            502,
            error.response?.data?.message || "Connected service is unavailable"
        );
    }
};

// Validate shipment address
const validateAddress = (address, name) => {
    const fields = [
        "name",
        "phone",
        "address",
        "city",
        "postalCode",
        "country",
    ];

    if (!address || typeof address !== "object" || Array.isArray(address)) {
        throw httpError(400, `${name} address is required`);
    }

    for (const field of fields) {
        if (
            typeof address[field] !== "string" ||
            !address[field].trim() ||
            address[field].trim().length > 500
        ) {
            throw httpError(400, `A valid ${name} ${field} is required`);
        }
    }

    const city = address.city.trim().toLowerCase();

    if (!serviceCities().includes(city)) {
        throw httpError(400, `${city} is not currently served by Logistics`);
    }

    return {
        ...address,
        name: address.name.trim(),
        phone: address.phone.trim(),
        address: address.address.trim(),
        city,
        postalCode: address.postalCode.trim(),
        country: address.country.trim(),
    };
};

// Validate shipment reference
const validateReference = (reference) => {
    if (
        typeof reference !== "string" ||
        !reference.trim() ||
        reference.trim().length > 100
    ) {
        throw httpError(400, "A valid reference is required");
    }

    return reference.trim();
};

// Public shipment response
const publicShipment = (shipment) => ({
    shipmentId: String(shipment._id),
    reference: shipment.clientReference,
    pickupCode: shipment.pickupCode,
    status: shipment.status,
    createdAt: shipment.createdAt,
});

// Find shipment belonging to a client
const findClientShipment = async (client, clientReference) => {
    const reference = validateReference(clientReference);

    const shipment = await Shipment.findOne({
        client: client._id,
        clientReference: reference,
    });

    if (!shipment) throw httpError(404, "Shipment not found");

    return shipment;
};



// Create a new shipment
export const createShipment = async (client, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw httpError(400, "Invalid shipment data");
    }

    const reference = validateReference(input.reference);

    const existing = await Shipment.findOne({
        client: client._id,
        clientReference: reference,
    });

    if (existing) {
        return {
            ...publicShipment(existing),
            duplicate: true,
        };
    }

    const sender = validateAddress(input.sender, "sender");
    const receiver = validateAddress(input.receiver, "receiver");

    const codAmount =
        input.codAmount === undefined ? 0 : Number(input.codAmount);

    if (
        typeof input.codAmount === "boolean" ||
        (typeof input.codAmount === "string" && !input.codAmount.trim()) ||
        !Number.isFinite(codAmount) ||
        codAmount < 0 ||
        codAmount > 1_000_000
    ) {
        throw httpError(400, "codAmount must be a non-negative amount");
    }

    if (input.currency !== undefined && input.currency !== "INR") {
        throw httpError(400, "Only INR shipments are supported");
    }

    const shipment = new Shipment({
        client: client._id,
        clientReference: reference,
        sender,
        receiver,
        codAmount,
        pickupCode: `PK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        deliveryCode: `DL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        status: "created",
        statusHistory: [
            {
                status: "created",
                at: new Date(),
            },
        ],
    });

    try {
        await shipment.save();
    } catch (error) {
        if (error.code !== 11000) throw error;

        const duplicate = await Shipment.findOne({
            client: client._id,
            clientReference: reference,
        });

        if (duplicate) {
            return {
                ...publicShipment(duplicate),
                duplicate: true,
            };
        }

        throw error;
    }

    await queueShipmentWebhook(
        shipment,
        "created",
        "logistics",
        `created:${shipment._id}`
    );

    return {
        ...publicShipment(shipment),
        duplicate: false,
    };
};

// Get shipment details
export const getShipment = async (client, clientReference) => {
    const shipment = await findClientShipment(client, clientReference);

    return {
        ...publicShipment(shipment),
        sender: shipment.sender,
        receiver: shipment.receiver,
        codAmount: shipment.codAmount,
        statusHistory: shipment.statusHistory,
    };
};

// Cancel a shipment
export const cancelShipment = async (client, clientReference) => {
    const shipment = await findClientShipment(client, clientReference);

    if (shipment.status === "cancelled") {
        return publicShipment(shipment);
    }

    if (!pickupStatuses.includes(shipment.status)) {
        throw httpError(409, "Shipment cannot be cancelled after pickup");
    }

    if (shipment.status === "pickup_assigned") {
        await callService(
            "pickup",
            `${process.env.PICKUP_URL?.replace(/\/+$/, "")}/pickups/${encodeURIComponent(shipment.pickupCode)}/cancel`,
            "post",
            {}
        );
    }

    await appendShipmentEvent(shipment, "cancelled");

    return publicShipment(shipment);
};

// List shipments with optional filters
export const listShipments = async (query = {}) => {
    const filter = {};

    if (query.status) {
        if (!allowedStatuses.includes(query.status)) {
            throw httpError(400, "Invalid shipment status");
        }

        filter.status = query.status;
    }

    if (typeof query.city === "string" && query.city.trim()) {
        filter["receiver.city"] = query.city.trim().toLowerCase();
    }

    if (typeof query.search === "string" && query.search.trim()) {
        const search = query.search
            .trim()
            .slice(0, 100)
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        filter.$or = [
            { clientReference: { $regex: search, $options: "i" } },
            { pickupCode: { $regex: search, $options: "i" } },
            { deliveryCode: { $regex: search, $options: "i" } },
            { "sender.city": { $regex: search, $options: "i" } },
            { "receiver.city": { $regex: search, $options: "i" } },
        ];
    }

    return Shipment.find(filter)
        .select("+deliveryCode")
        .sort({ createdAt: -1 })
        .lean();
};

// Assign a pickup boy
export const assignPickupBoy = async (shipmentId, pickupBoyId) => {
    if (typeof pickupBoyId !== "string" || !pickupBoyId.trim()) {
        throw httpError(400, "pickupBoyId is required");
    }

    const shipment = await Shipment.findById(shipmentId);

    if (!shipment) throw httpError(404, "Shipment not found");

    if (!pickupStatuses.includes(shipment.status)) {
        throw httpError(409, "Pickup assignment is locked after collection");
    }

    const result = await callService(
        "pickup",
        `${process.env.PICKUP_URL?.replace(/\/+$/, "")}/pickups`,
        "post",
        {
            pickupCode: shipment.pickupCode,
            reference: shipment.clientReference,
            pickupBoyId: pickupBoyId.trim(),
            sender: shipment.sender,
        }
    );

    if (!result?.boy?.id || !result?.boy?.name) {
        throw httpError(502, "Invalid response from pickup service");
    }

    shipment.pickupBoyId = String(result.boy.id);
    shipment.pickupBoyName = result.boy.name;

    await appendShipmentEvent(shipment, "pickup_assigned");

    return shipment;
};

// Mark shipment as received at warehouse
export const receiveAtWarehouse = async (pickupCode) => {
    if (
        typeof pickupCode !== "string" ||
        !/^PK-[A-F0-9]{8}$/.test(pickupCode.trim())
    ) {
        throw httpError(400, "Invalid pickup code");
    }

    const shipment = await Shipment.findOne({
        pickupCode: pickupCode.trim(),
    });

    if (!shipment) throw httpError(404, "Shipment not found");

    if (shipment.status === "at_warehouse") {
        return shipment;
    }

    if (shipment.status !== "picked_up") {
        throw httpError(409, "Shipment has not been picked up");
    }

    await appendShipmentEvent(shipment, "at_warehouse");

    return shipment;
};

// Mark shipment as packed
export const packShipment = async (shipmentId) => {
    const shipment = await Shipment.findById(shipmentId).select("+deliveryCode");

    if (!shipment) throw httpError(404, "Shipment not found");

    if (["packed", "delivery_assigned", "failed"].includes(shipment.status)) {
        return {
            ...publicShipment(shipment),
            deliveryCode: shipment.deliveryCode,
        };
    }

    if (shipment.status !== "at_warehouse") {
        throw httpError(409, "Shipment must be received before packing");
    }

    await appendShipmentEvent(shipment, "packed");

    return {
        ...publicShipment(shipment),
        deliveryCode: shipment.deliveryCode,
    };
};

// Get available pickup or delivery boys
export const getAvailableBoys = async (kind, city) => {
    if (!["pickup", "delivery"].includes(kind)) {
        throw httpError(400, "kind must be pickup or delivery");
    }

    if (typeof city !== "string" || !city.trim()) {
        throw httpError(400, "city is required");
    }

    const serviceUrl =
        kind === "pickup"
            ? process.env.PICKUP_URL?.replace(/\/+$/, "")
            : process.env.DELIVERY_URL?.replace(/\/+$/, "");

    if (!serviceUrl) {
        throw httpError(503, `${kind} service is not configured`);
    }

    const endpoint =
        kind === "pickup" ? "pickup-boys" : "delivery-boys";

    return callService(
        kind,
        `${serviceUrl}/${endpoint}/available?city=${encodeURIComponent(city.trim().toLowerCase())}`,
        "get"
    );
};

// Assign a delivery boy
export const assignDeliveryBoy = async (shipmentId, deliveryBoyId) => {
    if (typeof deliveryBoyId !== "string" || !deliveryBoyId.trim()) {
        throw httpError(400, "deliveryBoyId is required");
    }

    const shipment = await Shipment.findById(shipmentId).select("+deliveryCode");

    if (!shipment) throw httpError(404, "Shipment not found");

    if (!deliveryStatuses.includes(shipment.status)) {
        throw httpError(409, "Shipment is not ready for delivery assignment");
    }

    const baseUrl = process.env.DELIVERY_URL?.replace(/\/+$/, "");

    const result = await callService(
        "delivery",
        `${baseUrl}/parcels`,
        "post",
        {
            reference: shipment.clientReference,
            deliveryBoyId: deliveryBoyId.trim(),
            deliveryCode: shipment.deliveryCode,
            receiver: shipment.receiver,
            codAmount: shipment.codAmount,
        }
    );

    if (!result?.boy?.id || !result?.boy?.name) {
        throw httpError(502, "Invalid response from delivery service");
    }

    shipment.deliveryBoyId = String(result.boy.id);
    shipment.deliveryBoyName = result.boy.name;
    shipment.deliveryBoyPhone = result.boy.phone || "";
    shipment.failReason = "";

    await appendShipmentEvent(shipment, "delivery_assigned");

    return shipment;
};

// Process pickup or delivery service webhook
export const processServiceWebhook = async (kind, payload) => {
    if (!["pickup", "delivery"].includes(kind)) {
        throw httpError(400, "Invalid service type");
    }

    if (
        !payload ||
        typeof payload !== "object" ||
        typeof payload.reference !== "string" ||
        !payload.reference.trim() ||
        typeof payload.status !== "string" ||
        typeof payload.code !== "string"
    ) {
        throw httpError(400, "Invalid status update");
    }

    const code = payload.code.trim();
    const reference = payload.reference.trim();

    const shipment = await Shipment.findOne({
        clientReference: reference,
        ...(kind === "pickup"
            ? { pickupCode: code }
            : { deliveryCode: code }),
    }).select("+deliveryCode");

    if (!shipment) throw httpError(404, "Shipment not found");

    if (kind === "pickup") {
        if (
            payload.status !== "picked_up" ||
            shipment.status !== "pickup_assigned"
        ) {
            return { ignored: true };
        }

        await appendShipmentEvent(shipment, "picked_up", {
            actor: `pickup:${payload.boyName || payload.boyId || "boy"}`,
            pickupBoyId: String(
                payload.boyId || shipment.pickupBoyId || ""
            ),
            pickupBoyName: payload.boyName || shipment.pickupBoyName,
        });
    } else {
        const transitions = {
            out_for_delivery: ["delivery_assigned"],
            delivered: ["out_for_delivery"],
            failed: ["out_for_delivery"],
        };

        if (!transitions[payload.status]?.includes(shipment.status)) {
            return { ignored: true };
        }

        if (
            payload.status === "delivered" &&
            shipment.codAmount > 0 &&
            payload.codCollected !== true
        ) {
            throw httpError(400, "COD delivery must confirm cash collection");
        }

        await appendShipmentEvent(shipment, payload.status, {
            actor: `delivery:${payload.boyName || payload.boyId || "boy"}`,
            deliveryBoyName:
                payload.boyName || shipment.deliveryBoyName,
            deliveryBoyPhone:
                payload.boyPhone || shipment.deliveryBoyPhone,

            ...(payload.status === "failed"
                ? {
                    failReason: String(payload.failReason || "").slice(0, 500),
                }
                : {}),

            ...(payload.status === "delivered"
                ? {
                    codCollected: payload.codCollected === true,
                }
                : {}),
        });
    }

    return { ignored: false };
};

// Get available shipment statuses
export const listShipmentStatuses = () => allowedStatuses;
