import mongoose from "mongoose";

const pickupSchema = new mongoose.Schema(
    {
        pickupCode: { type: String, required: true, unique: true, select: false },
        clientReference: { type: String, required: true, trim: true },
        sender: {
            name: { type: String, required: true },
            phone: { type: String, required: true },
            address: { type: String, required: true },
            city: { type: String, required: true, lowercase: true },
            postalCode: { type: String, required: true },
            country: { type: String, required: true },
        },
        pickupBoy: { type: mongoose.Schema.Types.ObjectId, ref: "PickupBoy", required: true },
        status: {
            type: String,
            required: true,
            enum: ["assigned", "picked_up", "cancelled"],
            default: "assigned",
        },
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

pickupSchema.index({ pickupBoy: 1, status: 1 });

export default mongoose.model("Pickup", pickupSchema);
