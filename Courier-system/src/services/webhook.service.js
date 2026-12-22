import axios from "axios";
import crypto from "crypto";

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

//Send Update to the e-store webhook with orderId, status and timestamp
export const sendWebhook = async (orderId, status, at) => {
    if (!process.env.ESTORE_WEBHOOK_URL) {
        console.error(`Webhook skipped for order ${orderId}, status ${status}: ESTORE_WEBHOOK_URL is missing`);
        return;
    }

    const body = JSON.stringify({ orderId, status, at: at.toISOString() });
    const signature = crypto
        .createHmac("sha256", process.env.WEBHOOK_SECRET)
        .update(body)
        .digest("hex");

    for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
            await axios.post(process.env.ESTORE_WEBHOOK_URL, body, {
                headers: {
                    "Content-Type": "application/json",
                    "x-signature": signature,
                },
            });
            return;
        } catch (error) {
            if (attempt < 3) await wait(200);
        }
    }

    console.error(`Webhook failed after 3 attempts for order ${orderId}, status ${status}`);
};
