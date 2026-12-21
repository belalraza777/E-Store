import crypto from "crypto";
import jwt from "jsonwebtoken";

const hash = (value) => crypto.createHash("sha256").update(value || "").digest();

export const login = (req, res) => {
    const { loginId, password } = req.body;
    const loginMatches = crypto.timingSafeEqual(hash(loginId), hash(process.env.STAFF_LOGIN_ID));
    const passwordMatches = crypto.timingSafeEqual(hash(password), hash(process.env.STAFF_PASSWORD));

    if (!loginMatches || !passwordMatches) {
        return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ role: "staff" }, process.env.JWT_SECRET, { expiresIn: "12h" });
    return res.status(200).json({ token });
};
