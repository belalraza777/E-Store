import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import app from "./app.js";

const start = async () => {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
    await mongoose.connect(process.env.MONGO_URI);
    const port = Number(process.env.PORT || 3003);
    app.listen(port, () => console.log(`Pickup system running on port ${port}`));
};

start().catch((error) => {
    console.error("Pickup system startup failed:", error.message);
    process.exitCode = 1;
});
