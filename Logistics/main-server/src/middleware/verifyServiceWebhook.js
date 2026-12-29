import crypto from "crypto";

const createVerifier = (secretName) => (req, res, next) => {
    const secret = process.env[secretName];
    const signature = req.headers["x-signature"];
    if (!secret || typeof signature !== "string" || !Buffer.isBuffer(req.body)) {
        return res.status(401).json({ message: "Invalid webhook signature" });
    }
    const expected = crypto.createHmac("sha256", secret).update(req.body).digest("hex");
    const expectedBytes = Buffer.from(expected);
    const signatureBytes = Buffer.from(signature);
    if (
        expectedBytes.length !== signatureBytes.length ||
        !crypto.timingSafeEqual(expectedBytes, signatureBytes)
    ) {
        return res.status(401).json({ message: "Invalid webhook signature" });
    }
    return next();
};

export const verifyPickupWebhook = createVerifier("PICKUP_WEBHOOK_SECRET");
export const verifyDeliveryWebhook = createVerifier("DELIVERY_WEBHOOK_SECRET");
