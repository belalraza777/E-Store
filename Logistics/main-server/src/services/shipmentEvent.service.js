import crypto from "crypto";
import Client from "../models/Client.js";
import { createWebhookEvent } from "./webhook.service.js";

// Queue shipment webhook
export const queueShipmentWebhook = async (
    shipment,
    status,
    actor = "logistics",
    eventId = crypto.randomUUID()
) => {
    const client = await Client.findById(shipment.client)
        .select("+webhookSecret");

    if (!client) {
        throw new Error(`Client not found for shipment ${shipment._id}`);
    }

    if (!client.webhookUrl || !client.webhookSecret) {
        throw new Error(`Webhook configuration missing for client ${client._id}`);
    }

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

    await createWebhookEvent({
        event: `shipment.${status}`,
        eventId,
        url: client.webhookUrl,
        secret: client.webhookSecret,
        payload,
    });

    return eventId;
};

// Update shipment status and queue webhook
export const appendShipmentEvent = async (shipment, status, extra = {}) => {
    const { actor = "logistics", ...updates } = extra;

    shipment.status = status;
    shipment.statusHistory.push({
        status,
        at: new Date(),
    });

    Object.assign(shipment, updates);

    await shipment.save();

    await queueShipmentWebhook(shipment, status, actor);

    return shipment;
};
