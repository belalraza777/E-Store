import dotenv from  "dotenv";
dotenv.config();

import mongoose from "mongoose";
import app from "./app.js";

const startServer = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    const port = process.env.PORT || 3002;
    app.listen(port, () => console.log(`Delivery system running on port ${port}`));
};

startServer().catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
});
