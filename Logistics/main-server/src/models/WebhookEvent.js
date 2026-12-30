
import mongoose from "mongoose";

const webhookSchema = new mongoose.Schema(
    {
        event: {
            type: String,
            required: true,
        },

        eventId: {
            type: String,
            required: true,
            unique: true,
        },

        url: {
            type: String,
            required: true,
        },

        secret: {
            type: String,
            required: true,
            select: false,
        },

        payload: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },

        status: {
            type: String,
            enum: ["pending", "processing", "delivered", "failed"],
            default: "pending",
        },

        attempts: {
            type: Number,
            default: 0,
        },

        nextAttemptAt: {
            type: Date,
            default: Date.now,
        },

        processingUntil: Date,
        lastError: String,
        sentAt: Date,
    },
    { timestamps: true }
);

webhookSchema.index({
    status: 1,
    nextAttemptAt: 1,
});

webhookSchema.index({
    status: 1,
    processingUntil: 1,
});

export default mongoose.model("WebhookEvent", webhookSchema);
