import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 100 },
        phone: { type: String, required: true, trim: true, maxlength: 20 },
        address: { type: String, required: true, trim: true, maxlength: 500 },
        city: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
        postalCode: { type: String, required: true, trim: true, maxlength: 30 },
        country: { type: String, required: true, trim: true, maxlength: 100 },
    },
    { _id: false }
);

const shipmentSchema = new mongoose.Schema(
    {
        client: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
        clientReference: { type: String, required: true, trim: true, maxlength: 100 },// Unique reference for the client
        sender: { type: addressSchema, required: true },
        receiver: { type: addressSchema, required: true },
        codAmount: { type: Number, required: true, min: 0, default: 0 },
        currency: { type: String, required: true, default: "INR", enum: ["INR"] },
        pickupCode: { type: String, required: true, unique: true },
        deliveryCode: { type: String, required: true, unique: true, select: false },
        status: {
            type: String,
            required: true,
            enum: [
                "created",
                "pickup_assigned",
                "picked_up",
                "at_warehouse",
                "packed",
                "delivery_assigned",
                "out_for_delivery",
                "failed",
                "delivered",
                "cancelled",
            ],
            default: "created",
        },
        pickupBoyId: { type: String, trim: true },
        pickupBoyName: { type: String, trim: true },
        deliveryBoyId: { type: String, trim: true },
        deliveryBoyName: { type: String, trim: true },
        deliveryBoyPhone: { type: String, trim: true },
        failReason: { type: String, trim: true, maxlength: 500 },
        codCollected: { type: Boolean, default: false },
        statusHistory: [
            {
                _id: false,
                status: { type: String, required: true },
                at: { type: Date, required: true, default: Date.now },
            },
        ],
    },
    { timestamps: true }
);

shipmentSchema.index({ client: 1, clientReference: 1 }, { unique: true });
shipmentSchema.index({ status: 1, "receiver.city": 1, createdAt: -1 });

export default mongoose.model("Shipment", shipmentSchema);
