import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import app from "./app.js";
import { processWebhooks } from "./src/services/webhook.service.js";

const startServer = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    const webhookTimer = setInterval(() => {
        processWebhooks().catch((error) => console.error("Webhook processing failed:", error));
    }, 5000);
    webhookTimer.unref();
    await processWebhooks();
    const port = process.env.PORT || 3001;
    app.listen(port, () => console.log(`Logistics system running on port ${port}`));
};

startServer().catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
});