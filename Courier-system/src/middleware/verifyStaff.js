import jwt from "jsonwebtoken";

const verifyStaff = (req, res, next) => {
    const token = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7)
        : null;

    if (!token || !process.env.JWT_SECRET) return res.status(401).json({ message: "Unauthorized" });

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        if (payload.role !== "staff") return res.status(403).json({ message: "Forbidden" });
        req.staff = payload;
        next();
    } catch {
        return res.status(401).json({ message: "Unauthorized" });
    }
};

export default verifyStaff;
