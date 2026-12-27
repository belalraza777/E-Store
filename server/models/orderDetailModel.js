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
            name: { type: String, trim: true, maxlength: 100 },
            phone: { type: String, trim: true, maxlength: 20 },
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

        shipmentStatus: {
            type: String,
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
            default: null,
        },
        pickupCode: { type: String, trim: true },// Code provided by the courier for pickup verification
        shipmentSendStatus: {
            type: String,
            enum: ["pending", "sent", "failed"],
            default: "pending",
        },
        courierId: { type: String, trim: true },// ID provided by the courier for tracking purposes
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
orderDetailSchema.index({ pickupCode: 1 }, { sparse: true });

export default mongoose.model("OrderDetail", orderDetailSchema);
