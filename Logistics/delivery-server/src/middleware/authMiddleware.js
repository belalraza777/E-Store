import jwt from "jsonwebtoken";

const payloadFromRequest = (req) => {
    const header = req.headers.authorization;
    if (typeof header !== "string" || !header.startsWith("Bearer ")) return null;
    return jwt.verify(header.slice(7), process.env.JWT_SECRET);
};

export const requireApiKey = (req, res, next) => {
    const apiKey = req.headers["x-api-key"];
    if (!process.env.LOGISTICS_API_KEY || apiKey !== process.env.LOGISTICS_API_KEY) {
        return res.status(401).json({ message: "Invalid API key" });
    }
    return next();
};

export const requireAdmin = (req, res, next) => {
    try {
        const payload = payloadFromRequest(req);
        if (!payload || payload.role !== "admin") {
            return res.status(401).json({ message: "Unauthorized" });
        }
        return next();
    } catch {
        return res.status(401).json({ message: "Unauthorized" });
    }
};

export const requireBoy = (req, res, next) => {
    try {
        const payload = payloadFromRequest(req);
        if (!payload || payload.role !== "boy" || !payload.id) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        req.boy = payload;
        return next();
    } catch {
        return res.status(401).json({ message: "Unauthorized" });
    }
};
