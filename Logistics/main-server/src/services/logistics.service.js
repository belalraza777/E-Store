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

const serviceCities = () =>
    (process.env.SERVICE_CITIES || "")
        .split(",")
        .map((city) => city.trim().toLowerCase())
        .filter(Boolean);

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const callService = async (kind, url, method, data) => {
    const urlEnv = kind === "pickup" ? "PICKUP_URL" : "DELIVERY_URL";
    const keyEnv = kind === "pickup" ? "PICKUP_API_KEY" : "DELIVERY_API_KEY";
    const baseUrl = process.env[urlEnv]?.replace(/\/+$/, "");
    if (!baseUrl || !process.env[keyEnv]) throw httpError(503, `${kind} service is not configured`);
    try {
        const response = await axios({
            url,
            method,
            data,
            headers: { "x-api-key": process.env[keyEnv] },
            timeout: SERVICE_TIMEOUT,
            validateStatus: () => true,
        });
        if (response.status < 200 || response.status >= 300) {
            throw httpError(response.status === 409 ? 409 : 502, response.data?.message || "Connected service rejected the request");
        }
        return response.data;
    } catch (error) {
        if (error.statusCode) throw error;
        throw httpError(502, error.response?.data?.message || "Connected service is unavailable");
    }
};

const validateAddress = (address, name) => {
    const fields = ["name", "phone", "address", "city", "postalCode", "country"];
    if (!address || typeof address !== "object" || Array.isArray(address)) {
        throw httpError(400, `${name} address is required`);
    }
    for (const field of fields) {
        if (typeof address[field] !== "string" || !address[field].trim() || address[field].length > 500) {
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

const publicShipment = (shipment) => ({
    shipmentId: String(shipment._id),
    reference: shipment.clientReference,
    pickupCode: shipment.pickupCode,
    status: shipment.status,
    createdAt: shipment.createdAt,
});

// Create a new shipment
export const createShipment = async (client, input) => {
    if (
        !input ||
        typeof input.reference !== "string" ||
        !input.reference.trim() ||
        input.reference.trim().length > 100
    ) {
        throw httpError(400, "A valid reference is required");
    }
    const existing = await Shipment.findOne({
        client: client._id,
        clientReference: input.reference.trim(),
    });
    if (existing) {
        await queueShipmentWebhook(existing, "created", "logistics", `created:${existing._id}`);
        return { ...publicShipment(existing), duplicate: true };
    }

    const sender = validateAddress(input.sender, "sender");
    const receiver = validateAddress(input.receiver, "receiver");
    const codAmount = input.codAmount === undefined ? 0 : Number(input.codAmount);
    if (!Number.isFinite(codAmount) || codAmount < 0 || codAmount > 1_000_000) {
        throw httpError(400, "codAmount must be a non-negative amount");
    }
    if (input.currency !== undefined && input.currency !== "INR") {
        throw httpError(400, "Only INR shipments are supported");
    }

    const shipment = new Shipment({
        client: client._id,
        clientReference: input.reference.trim(),
        sender,
        receiver,
        codAmount,
        pickupCode: `PK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        deliveryCode: `DL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        status: "created",
        statusHistory: [{ status: "created", at: new Date() }],
    });
    try {
        await shipment.save();
    } catch (error) {
        if (error.code !== 11000) throw error;
        const duplicate = await Shipment.findOne({
            client: client._id,
            clientReference: input.reference.trim(),
        });
        if (duplicate) {
            await queueShipmentWebhook(duplicate, "created", "logistics", `created:${duplicate._id}`);
            return { ...publicShipment(duplicate), duplicate: true };
        }
        throw error;
    }
    await queueShipmentWebhook(shipment, "created", "logistics", `created:${shipment._id}`);
    return { ...publicShipment(shipment), duplicate: false };
};

// Get shipment details by client and clientReference
export const getShipment = async (client, clientReference) => {
    const shipment = await Shipment.findOne({ client: client._id, clientReference });
    if (!shipment) throw httpError(404, "Shipment not found");
    return {
        ...publicShipment(shipment),
        sender: shipment.sender,
        receiver: shipment.receiver,
        codAmount: shipment.codAmount,
        statusHistory: shipment.statusHistory,
    };
};

// Cancel a shipment by client and clientReference
export const cancelShipment = async (client, clientReference) => {
    const shipment = await Shipment.findOne({ client: client._id, clientReference });
    if (!shipment) throw httpError(404, "Shipment not found");
    if (shipment.status === "cancelled") return publicShipment(shipment);
    if (!["created", "pickup_assigned"].includes(shipment.status)) {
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

// List shipments with optional filters for status, city, and search term
export const listShipments = async (query = {}) => {
    const filter = {};
    if (query.status) {
        if (!allowedStatuses.includes(query.status)) throw httpError(400, "Invalid shipment status");
        filter.status = query.status;
    }
    if (typeof query.city === "string" && query.city.trim()) {
        filter["receiver.city"] = query.city.trim().toLowerCase();
    }
    if (typeof query.search === "string" && query.search.trim()) {
        const search = query.search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.$or = [
            { clientReference: { $regex: search, $options: "i" } },
            { pickupCode: { $regex: search, $options: "i" } },
            { deliveryCode: { $regex: search, $options: "i" } },
            { "sender.city": { $regex: search, $options: "i" } },
            { "receiver.city": { $regex: search, $options: "i" } },
        ];
    }
    return Shipment.find(filter).sort({ createdAt: -1 }).lean();
};

//Assign a pickup boy to a shipment
export const assignPickupBoy = async (shipmentId, pickupBoyId) => {
    if (typeof pickupBoyId !== "string" || !pickupBoyId.trim()) {
        throw httpError(400, "pickupBoyId is required");
    }
    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) throw httpError(404, "Shipment not found");
    if (!["created", "pickup_assigned"].includes(shipment.status)) {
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
    shipment.pickupBoyId = String(result.boy.id);
    shipment.pickupBoyName = result.boy.name;
    await appendShipmentEvent(shipment, "pickup_assigned");
    return shipment;
};

// Mark a shipment as received at the warehouse
export const receiveAtWarehouse = async (pickupCode) => {
    if (typeof pickupCode !== "string" || !/^PK-[A-F0-9]{8}$/.test(pickupCode.trim())) {
        throw httpError(400, "Invalid pickup code");
    }
    const shipment = await Shipment.findOne({ pickupCode: pickupCode.trim() });
    if (!shipment) throw httpError(404, "Shipment not found");
    if (shipment.status === "at_warehouse") return shipment;
    if (shipment.status !== "picked_up") throw httpError(409, "Shipment has not been picked up");
    await appendShipmentEvent(shipment, "at_warehouse");
    return shipment;
};

// Mark a shipment as packed and ready for delivery
export const packShipment = async (shipmentId) => {
    const shipment = await Shipment.findById(shipmentId).select("+deliveryCode");
    if (!shipment) throw httpError(404, "Shipment not found");
    if (shipment.status === "packed") return { ...publicShipment(shipment), deliveryCode: shipment.deliveryCode };
    if (shipment.status !== "at_warehouse") throw httpError(409, "Shipment must be received before packing");
    await appendShipmentEvent(shipment, "packed");
    return { ...publicShipment(shipment), deliveryCode: shipment.deliveryCode };
};

// Get available pickup or delivery boys for a given city
export const getAvailableBoys = async (kind, city) => {
    if (!["pickup", "delivery"].includes(kind)) throw httpError(400, "kind must be pickup or delivery");
    if (typeof city !== "string" || !city.trim()) throw httpError(400, "city is required");
    const service = kind === "pickup" ? "PICKUP_URL" : "DELIVERY_URL";
    const url = process.env[service]?.replace(/\/+$/, "");
    return callService(
        kind,
        `${url}/${kind === "pickup" ? "pickup-boys" : "delivery-boys"}/available?city=${encodeURIComponent(city.trim().toLowerCase())}`,
        "get"
    );
};

// Assign a delivery boy to a shipment
export const assignDeliveryBoy = async (shipmentId, deliveryBoyId) => {
    if (typeof deliveryBoyId !== "string" || !deliveryBoyId.trim()) {
        throw httpError(400, "deliveryBoyId is required");
    }
    const shipment = await Shipment.findById(shipmentId).select("+deliveryCode");
    if (!shipment) throw httpError(404, "Shipment not found");
    if (!["packed", "failed", "delivery_assigned"].includes(shipment.status)) {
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
    shipment.deliveryBoyId = String(result.boy.id);
    shipment.deliveryBoyName = result.boy.name;
    shipment.deliveryBoyPhone = result.boy.phone;
    shipment.failReason = "";
    await appendShipmentEvent(shipment, "delivery_assigned");
    return shipment;
};

// Process webhook updates from pickup or delivery services
export const processServiceWebhook = async (kind, payload) => {
    if (
        !payload ||
        typeof payload.reference !== "string" ||
        typeof payload.status !== "string" ||
        typeof payload.code !== "string"
    ) {
        throw httpError(400, "Invalid status update");
    }
    const shipment = await Shipment.findOne({
        clientReference: payload.reference,
        ...(kind === "pickup" ? { pickupCode: payload.code } : { deliveryCode: payload.code }),
    }).select("+deliveryCode");
    if (!shipment) throw httpError(404, "Shipment not found");

    if (kind === "pickup") {
        if (payload.status !== "picked_up" || shipment.status !== "pickup_assigned") {
            return { ignored: true };
        }
        await appendShipmentEvent(shipment, "picked_up", {
            actor: `pickup:${payload.boyName || payload.boyId || "boy"}`,
            pickupBoyId: String(payload.boyId || shipment.pickupBoyId || ""),
            pickupBoyName: payload.boyName || shipment.pickupBoyName,
        });
    } else {
        const transitions = {
            out_for_delivery: ["delivery_assigned"],
            delivered: ["out_for_delivery"],
            failed: ["out_for_delivery"],
        };
        if (!transitions[payload.status]?.includes(shipment.status)) return { ignored: true };
        if (
            payload.status === "delivered" &&
            shipment.codAmount > 0 &&
            payload.codCollected !== true
        ) {
            throw httpError(400, "COD delivery must confirm cash collection");
        }
        await appendShipmentEvent(shipment, payload.status, {
            actor: `delivery:${payload.boyName || payload.boyId || "boy"}`,
            deliveryBoyName: payload.boyName || shipment.deliveryBoyName,
            deliveryBoyPhone: payload.boyPhone || shipment.deliveryBoyPhone,
            ...(payload.status === "failed" ? { failReason: String(payload.failReason || "").slice(0, 500) } : {}),
            ...(payload.status === "delivered" ? { codCollected: payload.codCollected === true } : {}),
        });
    }
    return { ignored: false };
};

export const listShipmentStatuses = () => allowedStatuses;
