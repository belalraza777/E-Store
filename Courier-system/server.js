import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import app from "./app.js";
import { ensureDefaultClient, processOutbox } from "./src/services/shipmentEvent.service.js";

const startServer = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await ensureDefaultClient();
    const outboxTimer = setInterval(() => {
        processOutbox().catch((error) => console.error("Logistics outbox processing failed:", error));
    }, 5000);
    outboxTimer.unref();
    await processOutbox();
    const port = process.env.PORT || 3001;
    app.listen(port, () => console.log(`Courier system running on port ${port}`));
};

startServer().catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
});
