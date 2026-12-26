import mongoose from "mongoose";

const orderDetailSchema = new mongoose.Schema(
    {
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true,
            unique: true,
        },

        items: [
            {
                product: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Product",
                    required: true,
                },
                quantity: {
                    type: Number,
                    required: true,
                    min: [1, "Quantity must be at least 1"],
                },
                price: {  // The price of the product at the time of the order
                    type: Number,
                    required: true,
                    min: [0, "Price cannot be negative"],
                },
                discount: {  // The discount applied to the product at the time of the order
                    type: Number,
                    default: 0,
                    min: [0, "Discount cannot be negative"],
                },
            },
        ],

        shippingAddress: {
            address: { type: String, trim: true, lowercase: true },
            city: { type: String, trim: true, lowercase: true },
            postalCode: { type: String, trim: true, lowercase: true },
            country: { type: String, trim: true, lowercase: true },
        },

        razorpay: {
            orderId: { type: String, trim: true },
            paymentId: { type: String, trim: true },
            signature: { type: String, trim: true },
        },

        refund: {
            refundId: { type: String, trim: true },
            amount: { type: Number },
            status: {
                type: String,
                enum: ["initiated", "processed", "failed"],
            },
            initiatedAt: { type: Date },
        },

        cancelReason: { type: String, trim: true },

        statusHistory: [//save the status history of the order
            {
                _id: false,
                status: { type: String, required: true },
                at: { type: Date, default: Date.now },
            },
        ],

        courierId: { type: String, trim: true },
        courierStatus: {
            type: String,
            enum: ["none", "received", "packed", "handed_over", "failed"],
            default: "none",
        },
        deliveryBoyName: { type: String, trim: true },
        deliveryBoyPhone: { type: String, trim: true },
        deliveryStatus: {
            type: String,
            enum: ["pending", "out_for_delivery", "delivered", "failed"],
            default: "pending",
        },
    },
    { timestamps: true }
);

orderDetailSchema.index({ "shippingAddress.city": 1 });

export default mongoose.model("OrderDetail", orderDetailSchema);
