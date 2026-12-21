import crypto from "crypto";

const verifyWebhook = (req, res, next) => {
    const signature = req.headers["x-signature"];
    const secret = process.env.WEBHOOK_SECRET;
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

export default verifyWebhook;
