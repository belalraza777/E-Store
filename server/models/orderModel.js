import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        paymentMethod: {
            type: String,
            enum: ["Online", "COD"],
            required: true,
            trim: true,
            default: "COD",
        },

        paymentStatus: {
            type: String,
            enum: ["pending", "paid", "failed", "refunded"],
            default: "pending",
            trim: true,
        },

        orderStatus: {
            type: String,
            enum: ["placed", "shipped", "delivered", "cancelled"],
            default: "placed",
            trim: true,
        },

        subtotal: {
            type: Number,
            required: true,
        },

        shippingFee: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },

        totalAmount: {
            type: Number,
            required: true,
        },

        detail: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "OrderDetail",
            required: true,
        },

    },
    { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1, _id: -1 });

export default mongoose.model("Order", orderSchema);
