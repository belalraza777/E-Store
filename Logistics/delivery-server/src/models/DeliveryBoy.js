import mongoose from "mongoose";

const deliveryBoySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        phone: { type: String, required: true, unique: true, trim: true },
        city: { type: String, required: true, trim: true, lowercase: true },
        password: { type: String, required: true, select: false },
        isActive: { type: Boolean, default: true },
        isOnDuty: { type: Boolean, default: false },
    },
    { timestamps: true }
);

deliveryBoySchema.index({ city: 1, isActive: 1, isOnDuty: 1 });

export default mongoose.model("DeliveryBoy", deliveryBoySchema);
