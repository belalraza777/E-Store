import crypto from "crypto";
import Client from "../models/Client.js";

const verifyClientApiKey = async (req, res, next) => {
    try {
        const key = req.headers["x-api-key"];
        if (typeof key !== "string" || !key) {
            return res.status(401).json({ message: "Invalid client key" });
        }
        const keyHash = crypto.createHash("sha256").update(key).digest("hex");
        const client = await Client.findOne({ apiKeyHash: keyHash, isActive: true });
        if (!client) return res.status(401).json({ message: "Invalid client key" });
        req.client = client;
        return next();
    } catch (error) {
        return next(error);
    }
};

export default verifyClientApiKey;
