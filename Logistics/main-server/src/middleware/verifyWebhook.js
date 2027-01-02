import crypto from "crypto";

// Check that the sender signed the exact raw request body.
const verifyWebhook = (req, res, next) => {
    const signature = req.headers["x-signature"];
    const secret = process.env.WEBHOOK_SECRET;
    const rawBody = req.body;

    if (typeof signature !== "string" || !secret || !Buffer.isBuffer(rawBody)) {
        return res.status(401).json({ message: "Invalid webhook signature" });
    }

    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    const expectedBuffer = Buffer.from(expected, "utf8");
    const signatureBuffer = Buffer.from(signature, "utf8");

    if (
        signatureBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(expectedBuffer, signatureBuffer)
    ) {
        return res.status(401).json({ message: "Invalid webhook signature" });
    }

    return next();
};

export default verifyWebhook;
