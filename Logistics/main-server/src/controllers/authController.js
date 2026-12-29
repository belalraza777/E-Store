import crypto from "crypto";
import jwt from "jsonwebtoken";

const hash = (value) => crypto.createHash("sha256").update(value || "").digest();

export const login = (req, res) => {
    const { loginId, password } = req.body;
    const expectedLoginId = process.env.STAFF_LOGIN_ID;
    const expectedPassword = process.env.STAFF_PASSWORD;
    const secret = process.env.JWT_SECRET;
    if (!expectedLoginId || !expectedPassword || !secret) {
        return res.status(503).json({ message: "Staff login is not configured" });
    }
    if (typeof loginId !== "string" || typeof password !== "string") {
        return res.status(400).json({ message: "Login ID and password are required" });
    }
    const loginMatches = crypto.timingSafeEqual(hash(loginId), hash(expectedLoginId));
    const passwordMatches = crypto.timingSafeEqual(hash(password), hash(expectedPassword));

    if (!loginMatches || !passwordMatches) {
        return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ role: "staff" }, secret, { expiresIn: "12h" });
    return res.status(200).json({ token });
};
