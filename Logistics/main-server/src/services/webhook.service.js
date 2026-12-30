// services/webhook.service.js
import crypto from "crypto";
import axios from "axios";
import WebhookEvent from "../models/WebhookEvent.js";

const MAX_ATTEMPTS = 5;
const RETRY_DELAY = 40_000; // 40 seconds interval between retries, exponentially increasing with each attempt
const MAX_RETRY_DELAY = 600_000; // 10 minutes maximum delay between retries
const PROCESSING_TIMEOUT = 30000; // 30 seconds timeout for processing a webhook before it is considered stuck and retried
const SERVICE_TIMEOUT = 5000; // 5 seconds timeout for the webhook service to respond
const BATCH_SIZE = 20; // Number of webhooks to process in each batch

// Create webhook event
export const createWebhookEvent = async ({
    event,
    eventId,
    url,
    secret,
    payload,
    session = null,
}) => {
    const [webhook] = await WebhookEvent.create(
        [{
            event,
            eventId,
            url,
            secret,
            payload,
        }],
        { session }
    );

    return webhook;
};

// Deliver webhook
const sendWebhook = async (id) => {
    const now = new Date();

    const webhook = await WebhookEvent.findOneAndUpdate(
        {
            _id: id,
            status: "pending",
            nextAttemptAt: { $lte: now },
            attempts: { $lt: MAX_ATTEMPTS },
        },
        {
            $set: {
                status: "processing",
                processingUntil: new Date(now.getTime() + PROCESSING_TIMEOUT),
            },
            $inc: { attempts: 1 },
        },
        { new: true }
    ).select("+secret"); // ← needed: secret is select:false, HMAC cannot be signed without it

    if (!webhook) return;

    try {
        const body = JSON.stringify(webhook.payload);

        const signature = crypto
            .createHmac("sha256", webhook.secret)
            .update(body)
            .digest("hex");

        await axios.post(webhook.url, body, {
            headers: {
                "Content-Type": "application/json",
                "x-signature": signature,
            },
            timeout: SERVICE_TIMEOUT,
        });

        await WebhookEvent.updateOne(
            {
                _id: id,
                status: "processing",
            },
            {
                $set: {
                    status: "delivered",
                    sentAt: new Date(),
                },
                $unset: {
                    processingUntil: 1,
                    lastError: 1,
                },
            }
        );
    } catch (error) {
        const failed = webhook.attempts >= MAX_ATTEMPTS;

        const delay = Math.min(
            RETRY_DELAY * (2 ** (webhook.attempts - 1)),
            MAX_RETRY_DELAY
        );

        await WebhookEvent.updateOne(
            {
                _id: id,
                status: "processing",
            },
            {
                $set: {
                    status: failed ? "failed" : "pending",
                    nextAttemptAt: new Date(Date.now() + delay),
                    lastError: String(
                        error.response?.data?.message || error.message
                    ).slice(0, 1000),
                },
                $unset: {
                    processingUntil: 1,
                },
            }
        );
    }
};

// Recover events stuck during a server crash
const recoverProcessingWebhooks = async () => {
    const now = new Date();

    await WebhookEvent.updateMany(
        {
            status: "processing",
            processingUntil: { $lte: now },
        },
        {
            $set: {
                status: "pending",
                nextAttemptAt: now,
            },
            $unset: {
                processingUntil: 1,
            },
        }
    );
};

// Process pending webhooks
export const processWebhooks = async () => {
    await recoverProcessingWebhooks();

    const webhooks = await WebhookEvent.find({
        status: "pending",
        nextAttemptAt: { $lte: new Date() },
        attempts: { $lt: MAX_ATTEMPTS },
    })
        .select("_id")
        .sort({ createdAt: 1 })
        .limit(BATCH_SIZE)
        .lean();

    await Promise.all(
        webhooks.map(({ _id }) => sendWebhook(_id))
    );
};

// Start webhook worker once
export const startWebhookWorker = () => {
    return setInterval(() => {
        processWebhooks().catch((error) => {
            console.error("Webhook worker:", error.message);
        });
    }, 5000);// 5 seconds interval between processing batches
};

// Manually retry failed webhook
export const retryWebhookEvent = async (id) => {
    return WebhookEvent.findOneAndUpdate(
        {
            _id: id,
            status: "failed",
        },
        {
            $set: {
                status: "pending",
                attempts: 0,
                nextAttemptAt: new Date(),
                lastError: null,
            },
            $unset: {
                processingUntil: 1,
            },
        },
        { new: true }
    );
};

// Admin: list failed webhooks (moved here from shipmentEvent.service — generic webhook concern)
export const listOutboxFailures = () =>
    WebhookEvent.find({ status: "failed" })
        .sort({ updatedAt: -1 })
        .limit(100)
        .select("-secret -payload")
        .lean();

// Admin: retry a failed webhook (alias kept for the existing retryWebhookEvent name)
export const retryOutboxMessage = retryWebhookEvent;