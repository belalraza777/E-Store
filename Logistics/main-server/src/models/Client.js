import mongoose from "mongoose";

const clientSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        apiKeyHash: { type: String, required: true, unique: true, select: false },
        webhookUrl: { type: String, required: true, trim: true },
        webhookSecret: { type: String, required: true, select: false },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

export default mongoose.model("Client", clientSchema);
