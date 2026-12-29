const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map();

const loginRateLimit = (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const current = attempts.get(ip);
    if (current && current.resetAt > now && current.count >= MAX_ATTEMPTS) {
        return res.status(429).json({ message: "Too many login attempts. Try again in 15 minutes." });
    }
    if (!current || current.resetAt <= now) {
        attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    } else {
        current.count += 1;
    }
    for (const [key, value] of attempts) {
        if (value.resetAt <= now) attempts.delete(key);
    }
    return next();
};

export default loginRateLimit;
