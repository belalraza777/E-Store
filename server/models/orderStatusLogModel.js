import mongoose from "mongoose";

const orderStatusLogSchema = new mongoose.Schema(
    {
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true,
            index: true,
        },
        status: { type: String, required: true, trim: true },
        actor: { type: String, required: true, trim: true, default: "system" },
        at: { type: Date, required: true, default: Date.now },
        eventId: { type: String, trim: true, unique: true, sparse: true },
        details: { type: mongoose.Schema.Types.Mixed },
    },
    { timestamps: true }
);

orderStatusLogSchema.index({ order: 1, at: 1, _id: 1 });

export default mongoose.model("OrderStatusLog", orderStatusLogSchema);
