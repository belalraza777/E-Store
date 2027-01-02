import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import DeliveryBoy from "../models/DeliveryBoy.js";

const sameSecret = (provided, expected) => {
    if (typeof provided !== "string" || typeof expected !== "string") return false;
    return crypto.timingSafeEqual(
        crypto.createHash("sha256").update(provided).digest(),
        crypto.createHash("sha256").update(expected).digest()
    );
};

export const adminLogin = (req, res) => {
    const { loginId, password } = req.body || {};
    const expectedId = process.env.ADMIN_LOGIN_ID;
    const expectedPassword = process.env.ADMIN_PASSWORD;
    const secret = process.env.JWT_SECRET;

    if (!expectedId || !expectedPassword || !secret) {
        return res.status(503).json({ message: "Admin login is not configured" });
    }
    if (!sameSecret(loginId, expectedId) || !sameSecret(password, expectedPassword)) {
        return res.status(401).json({ message: "Invalid credentials" });
    }

    return res.status(200).json({
        token: jwt.sign({ role: "admin" }, secret, { expiresIn: "12h" }),
    });
};

export const boyLogin = async (req, res, next) => {
    try {
        const { phone, password } = req.body || {};
        const boy = typeof phone === "string"
            ? await DeliveryBoy.findOne({ phone: phone.trim() }).select("+password")
            : null;

        if (
            !boy ||
            !boy.isActive ||
            typeof password !== "string" ||
            !(await bcrypt.compare(password, boy.password))
        ) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        if (!process.env.JWT_SECRET) {
            return res.status(503).json({ message: "Login is not configured" });
        }

        return res.status(200).json({
            token: jwt.sign(
                { role: "boy", id: boy.id, name: boy.name },
                process.env.JWT_SECRET,
                { expiresIn: "12h" }
            ),
        });
    } catch (error) {
        return next(error);
    }
};
