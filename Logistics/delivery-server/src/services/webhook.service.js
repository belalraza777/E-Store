import axios from "axios";
import crypto from "crypto";

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// Send webhook to a specific target with retries
const sendToTarget = async (name, url, body, signature, payload) => {
    if (!url) {
        console.error(
            `${name} webhook URL is missing for order ${payload.orderId}, status ${payload.status}`
        );
        return;
    }

    let attempts = 0;
    while (attempts < 3) {
        try {
            await axios.post(url, body, {
                headers: {
                    "Content-Type": "application/json",
                    "x-signature": signature,
                },
                timeout: 5000,
            });
            break;
        } catch (error) {
            attempts += 1;
            if (attempts === 3) {
                console.error(
                    `${name} webhook failed after 3 attempts for order ${payload.orderId}, status ${payload.status}: ${error.message}`
                );
            } else {
                await wait(200);
            }
        }
    }
};

// Send webhook to both E-Store and Courier with retries
export const sendWebhook = async (payload) => {
    const secret = process.env.WEBHOOK_SECRET;
    if (!secret) {
        console.error("Webhook secret is missing");
        return;
    }

    const body = JSON.stringify(payload);
    const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");

    await sendToTarget("E-Store", process.env.ESTORE_WEBHOOK_URL, body, signature, payload);
    await sendToTarget("Courier", process.env.COURIER_WEBHOOK_URL, body, signature, payload);
};

export const sendToLogistics = async (payload) => {
    const url = process.env.LOGISTICS_WEBHOOK_URL;
    const secret = process.env.DELIVERY_WEBHOOK_SECRET;
    if (!url || !secret) throw new Error("Logistics webhook is not configured");

    const body = JSON.stringify(payload);
    const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            await axios.post(url, body, {
                headers: { "Content-Type": "application/json", "x-signature": signature },
                timeout: 3000,
            });
            return;
        } catch (error) {
            lastError = error;
        }
    }
    throw new Error(lastError.response?.data?.message || "Could not notify Logistics");
};
