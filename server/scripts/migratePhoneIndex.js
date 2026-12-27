import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/userModel.js";

const migrate = async () => {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
    await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });

    await User.collection.updateMany({ phone: null }, { $unset: { phone: "" } });
    const indexes = await User.collection.indexes();
    const phoneIndex = indexes.find((index) => index.key?.phone === 1);
    if (phoneIndex && (!phoneIndex.sparse || !phoneIndex.unique)) {
        await User.collection.dropIndex(phoneIndex.name);
    }
    await User.collection.createIndex({ phone: 1 }, { unique: true, sparse: true });
    console.log("Optional phone number index is now sparse and unique.");
};

migrate()
    .catch((error) => {
        console.error("Phone index migration failed:", error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
