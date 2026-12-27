import mongoose from "mongoose";

const parcelSchema = new mongoose.Schema(
    {
        orderId: { type: String, required: true, unique: true, trim: true },
        deliveryCode: { type: String, trim: true, select: false },
        customerName: { type: String, required: true, trim: true },
        customerPhone: { type: String, required: true, trim: true },
        address: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true, lowercase: true },
        postalCode: { type: String, required: true, trim: true },
        codAmount: { type: Number, default: 0 },
        deliveryBoy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "DeliveryBoy",
            required: true,
        },
        status: {
            type: String,
            enum: ["assigned", "out_for_delivery", "delivered", "failed"],
            default: "assigned",
        },
        failReason: { type: String, trim: true },
        codCollected: { type: Boolean, default: false },
        codCollectedAt: { type: Date },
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

parcelSchema.index({ deliveryBoy: 1, status: 1 });
parcelSchema.index({ deliveryCode: 1 }, { unique: true, sparse: true });

export default mongoose.model("Parcel", parcelSchema);
