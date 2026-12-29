import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import DeliveryBoy from "../models/DeliveryBoy.js";

const hash = (value) => crypto.createHash("sha256").update(String(value ?? "")).digest();

export const adminLogin = (req, res) => {
    const { loginId, password } = req.body;
    const expectedLoginId = process.env.ADMIN_LOGIN_ID;
    const expectedPassword = process.env.ADMIN_PASSWORD;
    const loginMatches = crypto.timingSafeEqual(hash(loginId), hash(expectedLoginId));
    const passwordMatches = crypto.timingSafeEqual(hash(password), hash(expectedPassword));

    if (
        !expectedLoginId ||
        !expectedPassword ||
        typeof loginId !== "string" ||
        typeof password !== "string" ||
        !loginMatches ||
        !passwordMatches
    ) {
        return res.status(401).json({ message: "Invalid credentials" });
    }
    if (!process.env.JWT_SECRET) {
        return res.status(503).json({ message: "Admin login is not configured" });
    }

    const token = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, { expiresIn: "12h" });
    return res.status(200).json({ token });
};

export const boyLogin = async (req, res, next) => {
    try {
        const { phone, password } = req.body;
        const boy = await DeliveryBoy.findOne({ phone }).select("+password");
        const passwordMatches =
            boy && typeof password === "string" && (await bcrypt.compare(password, boy.password));

        if (!boy || !passwordMatches || !boy.isActive) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        if (!process.env.JWT_SECRET) {
            return res.status(503).json({ message: "Boy login is not configured" });
        }

        const token = jwt.sign(
            { role: "boy", id: boy.id },
            process.env.JWT_SECRET,
            { expiresIn: "12h" }
        );
        return res.status(200).json({ token });
    } catch (error) {
        return next(error);
    }
};
