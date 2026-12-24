import mongoose from "mongoose";

const parcelSchema = new mongoose.Schema(
    {
        orderId: { type: String, required: true, unique: true, trim: true },
        customerName: { type: String, required: true, trim: true },
        customerPhone: { type: String, required: true, trim: true },
        address: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true, lowercase: true },
        postalCode: { type: String, required: true, trim: true },
        codAmount: { type: Number, default: 0 },
        status: {
            type: String,
            enum: ["received", "packed", "handed_over", "cancelled"],
            default: "received",
        },
        deliveryBoyId: { type: String, trim: true },
        deliveryBoyName: { type: String, trim: true },
        deliveryBoyPhone: { type: String, trim: true },
        deliveryStatus: {
            type: String,
            enum: ["none", "pending", "out_for_delivery", "delivered", "failed"],
            default: "none",
        },
        codCollected: { type: Boolean, default: false },
        failReason: { type: String, trim: true },
        statusHistory: [
            {
                _id: false,
                status: { type: String, required: true },
                at: { type: Date, default: Date.now },
            },
        ],
    },
    { timestamps: true }
);

parcelSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("Parcel", parcelSchema);
