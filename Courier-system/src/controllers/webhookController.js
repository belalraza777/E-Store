import Parcel from "../models/parcelModel.js";

const DELIVERY_TRANSITIONS = {
    retry_assigned: { from: ["failed"], to: "pending", historyStatus: "delivery_retry_assigned" },
    out_for_delivery: { from: ["none", "pending"], to: "out_for_delivery" },
    delivered: { from: ["none", "pending", "out_for_delivery"], to: "delivered" },
    failed: { from: ["none", "pending", "out_for_delivery"], to: "failed" },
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
        const transition = DELIVERY_TRANSITIONS[status];
        if (!transition) {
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

        const suppliedAt = payload.at ? new Date(payload.at) : new Date();
        const at = Number.isNaN(suppliedAt.getTime()) ? new Date() : suppliedAt;

        await Parcel.findOneAndUpdate(
            {
                orderId: parcel.orderId,
                status: "handed_over",
                deliveryStatus: { $in: transition.from },
            },
            {
                $set: {
                    deliveryStatus: transition.to,
                    ...(status === "retry_assigned" ? { failReason: "" } : {}),
                    ...(status === "failed" && typeof payload.failReason === "string"
                        ? { failReason: payload.failReason }
                        : {}),
                    deliveryBoyName:
                        typeof payload.deliveryBoyName === "string"
                            ? payload.deliveryBoyName
                            : parcel.deliveryBoyName || "",
                    deliveryBoyPhone:
                        typeof payload.deliveryBoyPhone === "string"
                            ? payload.deliveryBoyPhone
                            : parcel.deliveryBoyPhone || "",
                    ...(status === "delivered" ? { codCollected: payload.codCollected === true } : {}),
                },
                $push: {
                    statusHistory: {
                        status: transition.historyStatus || status,
                        at,
                    },
                },
            },
            { runValidators: true }
        );

        return res.status(200).json({ message: "Webhook processed" });
    } catch (error) {
        return next(error);
    }
};
