const verifyApiKey = (req, res, next) => {
    if (req.headers["x-api-key"] !== process.env.ESTORE_API_KEY) {
        return res.status(401).json({ message: "Invalid API key" });
    }
    next();
};

export default verifyApiKey;
