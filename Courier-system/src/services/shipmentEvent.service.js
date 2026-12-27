import crypto from "crypto";
import axios from "axios";
import Client from "../models/Client.js";
import OutboxMessage from "../models/OutboxMessage.js";
import Shipment from "../models/Shipment.js";

// Append a shipment event, update shipment status, and create an outbox message for webhook delivery
export const appendShipmentEvent = async (shipment, status, extra = {}) => {
    const at = new Date();
    const { actor = "logistics", ...shipmentUpdates } = extra;
    shipment.status = status;
    shipment.statusHistory.push({ status, at });
    Object.assign(shipment, shipmentUpdates);
    await shipment.save();

    const client = await Client.findById(shipment.client).select("+webhookSecret");
    if (!client) throw new Error(`Client not found for shipment ${shipment._id}`);

    const eventId = crypto.randomUUID();
    const payload = {
        eventId,
        reference: shipment.clientReference,
        status,
        at: at.toISOString(),
        actor,
        ...(status === "created" ? { pickupCode: shipment.pickupCode } : {}),
        ...(shipment.deliveryBoyName ? { deliveryBoyName: shipment.deliveryBoyName } : {}),
        ...(shipment.deliveryBoyPhone ? { deliveryBoyPhone: shipment.deliveryBoyPhone } : {}),
        ...(status === "failed" ? { failReason: shipment.failReason } : {}),
        ...(status === "delivered" ? { codCollected: shipment.codCollected } : {}),
    };
    await OutboxMessage.create({
        eventId,
        shipment: shipment._id,
        client: client._id,
        payload,
    });
    // Webhooks must never delay the staff/client response. Try promptly after it returns;
    // the recurring worker keeps retrying if the target is unavailable.
    setImmediate(() => processOutbox().catch((error) => console.error("Logistics outbox processing failed:", error)));
    return shipment;
};

// List outbox messages that have failed to send after 3 attempts
export const listOutboxFailures = async () =>
    OutboxMessage.find({ sentAt: { $exists: false }, attempts: { $gte: 3 } })
        .populate("shipment", "clientReference status")
        .sort({ createdAt: 1 })
        .lean();

// Retry sending an unsent outbox message by resetting its next attempt time and clearing the last error
export const retryOutboxMessage = async (id) => {
    const message = await OutboxMessage.findOneAndUpdate(
        { _id: id, sentAt: { $exists: false } },
        { $set: { nextAttemptAt: new Date(), lastError: "" } },
        { new: true }
    );
    if (!message) {
        const error = new Error("Unsent message not found");
        error.statusCode = 404;
        throw error;
    }
    return message;
};

// Process the next unsent outbox message, sending it to the client's webhook and handling retries on failure
export const processOutbox = async () => {
    const message = await OutboxMessage.findOne({
        sentAt: { $exists: false },
        nextAttemptAt: { $lte: new Date() },
    })
        .sort({ createdAt: 1, _id: 1 })
        .populate("client", "+webhookSecret");
    if (!message) return false;

    const earlier = await OutboxMessage.exists({
        shipment: message.shipment,
        sentAt: { $exists: false },
        _id: { $lt: message._id },
    });
    if (earlier) return false;

    const body = JSON.stringify(message.payload);
    const signature = crypto
        .createHmac("sha256", message.client.webhookSecret)
        .update(body)
        .digest("hex");

    try {
        await axios.post(message.client.webhookUrl, body, {
            headers: { "Content-Type": "application/json", "x-signature": signature },
            timeout: 5000,
        });
        message.sentAt = new Date();
        message.lastError = undefined;
        await message.save();
    } catch (error) {
        message.attempts += 1;
        message.lastError = error.response?.data?.message || error.message;
        message.nextAttemptAt = new Date(Date.now() + Math.min(60_000, 1000 * (2 ** message.attempts)));
        await message.save();
        console.error(`Logistics webhook ${message.eventId} delivery failed:`, message.lastError);
    }
    return true;
};

// Find a client by its API key, returning the client document with the webhook secret if found and active
export const findClientByKey = (apiKey) => {
    const apiKeyHash = crypto.createHash("sha256").update(apiKey).digest("hex");
    return Client.findOne({ apiKeyHash, isActive: true }).select("+webhookSecret");
};
// Ensure that a default client exists with the provided environment variables, creating or updating it as necessary
export const ensureDefaultClient = async () => {
    const apiKey = process.env.ESTORE_API_KEY || process.env.LOGISTICS_ESTORE_CLIENT_KEY;
    const webhookUrl = process.env.ESTORE_WEBHOOK_URL || process.env.LOGISTICS_ESTORE_WEBHOOK_URL;
    const webhookSecret = process.env.ESTORE_WEBHOOK_SECRET || process.env.LOGISTICS_WEBHOOK_SECRET;
    if (!apiKey || !webhookUrl || !webhookSecret) {
        return;
    }
    const apiKeyHash = crypto
        .createHash("sha256")
        .update(apiKey)
        .digest("hex");
    await Client.updateOne(
        { name: "E-Store" },
        {
            $set: {
                apiKeyHash,
                webhookUrl,
                webhookSecret,
                isActive: true,
            },
            $setOnInsert: { name: "E-Store" },
        },
        { upsert: true, runValidators: true }
    );
};
