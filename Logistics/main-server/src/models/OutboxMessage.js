import mongoose from "mongoose";

// OutboxMessage Schema for storing shipment events that need to be sent to clients via webhooks
const outboxMessageSchema = new mongoose.Schema(
    {
        eventId: { type: String, required: true, unique: true },
        shipment: { type: mongoose.Schema.Types.ObjectId, ref: "Shipment", required: true },
        client: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
        payload: { type: mongoose.Schema.Types.Mixed, required: true },
        attempts: { type: Number, default: 0, min: 0 },
        nextAttemptAt: { type: Date, default: Date.now },
        lastError: { type: String, maxlength: 1000 },
        sentAt: { type: Date },
    },
    { timestamps: true }
);

outboxMessageSchema.index({ sentAt: 1, nextAttemptAt: 1, createdAt: 1 });

export default mongoose.model("OutboxMessage", outboxMessageSchema);
