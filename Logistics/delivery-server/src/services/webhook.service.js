import axios from "axios";
import crypto from "crypto";

export const notifyLogistics = async (payload) => {
    const url = process.env.LOGISTICS_WEBHOOK_URL;
    const secret = process.env.WEBHOOK_SECRET;
    if (!url || !secret) throw new Error("Logistics webhook is not configured");

    const body = JSON.stringify(payload);
    const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");
    let lastError;

    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            await axios.post(url, body, {
                headers: {
                    "Content-Type": "application/json",
                    "x-signature": signature,
                },
                timeout: 5000,
            });
            return;
        } catch (error) {
            lastError = error;
        }
    }

    throw new Error(lastError.response?.data?.message || "Could not notify Logistics");
};
