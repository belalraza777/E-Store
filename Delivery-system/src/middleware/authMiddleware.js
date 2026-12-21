import jwt from "jsonwebtoken";

const getTokenPayload = (req) => {
    const token = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7)
        : null;

    return token ? jwt.verify(token, process.env.JWT_SECRET) : null;
};

export const requireApiKey = (req, res, next) => {
    if (!process.env.COURIER_API_KEY || req.headers["x-api-key"] !== process.env.COURIER_API_KEY) {
        return res.status(401).json({ message: "Invalid API key" });
    }

    return next();
};

export const requireAdmin = (req, res, next) => {
    try {
        const payload = getTokenPayload(req);
        if (!payload) return res.status(401).json({ message: "Unauthorized" });
        if (payload.role !== "admin") return res.status(403).json({ message: "Forbidden" });
        return next();
    } catch {
        return res.status(401).json({ message: "Unauthorized" });
    }
};

export const requireBoy = (req, res, next) => {
    try {
        const payload = getTokenPayload(req);
        if (!payload) return res.status(401).json({ message: "Unauthorized" });
        if (payload.role !== "boy" || !payload.id) {
            return res.status(403).json({ message: "Forbidden" });
        }
        req.boy = payload;
        return next();
    } catch {
        return res.status(401).json({ message: "Unauthorized" });
    }
};
