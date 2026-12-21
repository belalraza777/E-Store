import Parcel from "../models/parcelModel.js";

const DELIVERY_RANK = {
    none: 0,
    out_for_delivery: 1,
    delivered: 2,
    failed: 2,
};

// Apply a valid delivery update without moving the parcel status backwards.
export const deliveryWebhook = async (req, res, next) => {
    try {
        let payload;
        try {
            payload = JSON.parse(req.body.toString("utf8"));
        } catch {
            return res.status(400).json({ message: "Invalid JSON body" });
        }

        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
            return res.status(400).json({ message: "Invalid JSON body" });
        }

        const { orderId, status } = payload;
        if (!["out_for_delivery", "delivered", "failed"].includes(status)) {
            return res.status(200).json({ message: "Webhook ignored" });
        }
        if (typeof orderId !== "string" || !orderId.trim()) {
            return res.status(404).json({ message: "Parcel not found" });
        }

        const parcel = await Parcel.findOne({ orderId: orderId.trim() });
        if (!parcel) return res.status(404).json({ message: "Parcel not found" });
        if (parcel.status === "cancelled" || parcel.status !== "handed_over") {
            return res.status(200).json({ message: "Webhook ignored" });
        }

        const lowerStatuses = Object.keys(DELIVERY_RANK).filter(
            (deliveryStatus) => DELIVERY_RANK[deliveryStatus] < DELIVERY_RANK[status]
        );
        const suppliedAt = payload.at ? new Date(payload.at) : new Date();
        const at = Number.isNaN(suppliedAt.getTime()) ? new Date() : suppliedAt;

        await Parcel.findOneAndUpdate(
            {
                orderId: parcel.orderId,
                status: "handed_over",
                $or: [
                    { deliveryStatus: { $in: lowerStatuses } },
                    { deliveryStatus: { $exists: false } },
                ],
            },
            {
                $set: {
                    deliveryStatus: status,
                    codCollected: payload.codCollected === true,
                    failReason:
                        status === "failed" && typeof payload.failReason === "string"
                            ? payload.failReason
                            : "",
                    deliveryBoyName:
                        typeof payload.deliveryBoyName === "string"
                            ? payload.deliveryBoyName
                            : parcel.deliveryBoyName || "",
                    deliveryBoyPhone:
                        typeof payload.deliveryBoyPhone === "string"
                            ? payload.deliveryBoyPhone
                            : parcel.deliveryBoyPhone || "",
                },
                $push: { statusHistory: { status, at } },
            },
            { runValidators: true }
        );

        return res.status(200).json({ message: "Webhook processed" });
    } catch (error) {
        return next(error);
    }
};
