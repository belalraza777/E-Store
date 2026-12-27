import crypto from "crypto";

const createWebhookVerifier = (secretName) => (req, res, next) => {
    const signature = req.headers["x-signature"];
    const secret = process.env[secretName];
    const rawBody = req.rawBody;

    if (typeof signature !== "string" || !secret || !Buffer.isBuffer(rawBody)) {
        return res.status(401).json({ success: false, message: "Invalid webhook signature" });
    }

    const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex");
    const expectedBuffer = Buffer.from(expectedSignature);
    const signatureBuffer = Buffer.from(signature);

    // timingSafeEqual requires equal-length buffers; reject other lengths first.
    if (
        signatureBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(expectedBuffer, signatureBuffer)
    ) {
        return res.status(401).json({ success: false, message: "Invalid webhook signature" });
    }

    next();
};

const verifyWebhook = createWebhookVerifier("WEBHOOK_SECRET");
export const verifyLogisticsWebhook = createWebhookVerifier("LOGISTICS_WEBHOOK_SECRET");

export default verifyWebhook;
