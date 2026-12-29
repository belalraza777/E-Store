
import crypto from "crypto";

const verifyLogisticsApiKey = (req, res, next) => {
    const providedKey = req.headers["x-api-key"];
    const configuredKey = process.env.LOGISTICS_API_KEY;

    if (!providedKey || !configuredKey) {
        return res.status(401).json({ message: "Invalid API key" });
    }

    const providedHash = crypto
        .createHash("sha256")
        .update(providedKey)
        .digest();

    const configuredHash = crypto
        .createHash("sha256")
        .update(configuredKey)
        .digest();

    if (!crypto.timingSafeEqual(providedHash, configuredHash)) {
        return res.status(401).json({ message: "Invalid API key" });
    }

    next();
};

export default verifyLogisticsApiKey;
