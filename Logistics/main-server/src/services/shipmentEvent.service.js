import crypto from "crypto";
import axios from "axios";
import Client from "../models/Client.js";
import OutboxMessage from "../models/OutboxMessage.js";
import Shipment from "../models/Shipment.js";

// Queue a webhook for the platform that owns this shipment.
export const queueShipmentWebhook = async (
    shipment,
    status,
    actor = "logistics",
    eventId = crypto.randomUUID()
) => {
    const client = await Client.findById(shipment.client).select("_id");
    if (!client) throw new Error(`Client not found for shipment ${shipment._id}`);

    const payload = {
        eventId,
        reference: shipment.clientReference,
        status,
        at: new Date().toISOString(),
        actor,
        ...(status === "created" ? { pickupCode: shipment.pickupCode } : {}),
        ...(shipment.deliveryBoyName ? { deliveryBoyName: shipment.deliveryBoyName } : {}),
        ...(shipment.deliveryBoyPhone ? { deliveryBoyPhone: shipment.deliveryBoyPhone } : {}),
        ...(status === "failed" ? { failReason: shipment.failReason } : {}),
        ...(status === "delivered" ? { codCollected: shipment.codCollected } : {}),
    };

    await OutboxMessage.updateOne(
        { eventId },
        {
            $setOnInsert: {
                eventId,
                shipment: shipment._id,
                client: client._id,
                payload,
            },
        },
        { upsert: true }
    );

    setImmediate(() => processOutbox().catch((error) =>
        console.error("Logistics outbox processing failed:", error)
    ));

    return eventId;
};

// Append a shipment event, update shipment status, and queue its webhook.
export const appendShipmentEvent = async (shipment, status, extra = {}) => {
    const at = new Date();
    const { actor = "logistics", ...shipmentUpdates } = extra;

    shipment.status = status;
    shipment.statusHistory.push({ status, at });
    Object.assign(shipment, shipmentUpdates);
    await shipment.save();

    await queueShipmentWebhook(shipment, status, actor);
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

// Send every due message. Only the oldest unsent message of each shipment may go,
// so one failing shipment never blocks the others.
let running = false;

const sendMessage = async (id) => {
    const message = await OutboxMessage.findById(id).populate("client", "+webhookSecret");
    if (!message || message.sentAt) return;

    try {
        const body = JSON.stringify(message.payload);
        const signature = crypto
            .createHmac("sha256", message.client.webhookSecret)
            .update(body)
            .digest("hex");
        await axios.post(message.client.webhookUrl, body, {
            headers: { "Content-Type": "application/json", "x-signature": signature },
            timeout: 5000,
        });
        message.sentAt = new Date();
        message.lastError = undefined;
    } catch (error) {
        message.attempts += 1;
        message.lastError = String(error.response?.data?.message || error.message).slice(0, 1000);
        message.nextAttemptAt = new Date(Date.now() + Math.min(60_000, 1000 * (2 ** message.attempts)));
        console.error(`Logistics webhook ${message.eventId} delivery failed:`, message.lastError);
    }
    await message.save();
};

export const processOutbox = async () => {
    if (running) return;
    running = true;
    try {
        const pending = await OutboxMessage.find({ sentAt: { $exists: false } })
            .sort({ createdAt: 1, _id: 1 })
            .select("shipment nextAttemptAt")
            .lean();
        const seen = new Set();
        for (const item of pending) {
            const key = String(item.shipment);
            if (seen.has(key)) continue;
            seen.add(key);
            if (item.nextAttemptAt <= new Date()) await sendMessage(item._id);
        }
    } finally {
        running = false;
    }
};