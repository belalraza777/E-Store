import mongoose from "mongoose";

const pickupBoySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 100 },
        phone: { type: String, required: true, unique: true, trim: true },
        city: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
        password: { type: String, required: true, select: false },
        isActive: { type: Boolean, default: true },
        isOnDuty: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export default mongoose.model("PickupBoy", pickupBoySchema);
