import axios from "axios";
import Parcel from "../models/parcelModel.js";
import { retryDelivery, sendToDelivery } from "../services/delivery.service.js";
import { sendWebhook } from "../services/webhook.service.js";

// Create a new parcel and send by e-store admin
export const createParcel = async (req, res, next) => {
    try {
        const existing = await Parcel.findOne({ orderId: req.body.orderId });
        if (existing) return res.status(200).json(existing);

        const parcel = await Parcel.create({
            ...req.body,
            statusHistory: [{ status: "received" }],
        });
        return res.status(201).json(parcel);
    } catch (error) {
        if (error?.code === 11000) {
            const existing = await Parcel.findOne({ orderId: req.body.orderId });
            return res.status(200).json(existing);
        }
        return next(error);
    }
};

// Cancel a parcel if it is in "received" or "packed" status
export const cancelParcel = async (req, res, next) => {
    try {
        const parcel = await Parcel.findOneAndUpdate(
            { orderId: req.params.orderId, status: { $in: ["received", "packed"] } },
            {
                $set: { status: "cancelled" },
                $push: { statusHistory: { status: "cancelled", at: new Date() } },
            },
            { new: true }
        );

        if (parcel) return res.status(200).json(parcel);

        const existing = await Parcel.findOne({ orderId: req.params.orderId });
        if (!existing) return res.status(404).json({ message: "Parcel not found" });
        if (existing.status === "cancelled") return res.status(200).json(existing);
        return res.status(409).json({ message: "Cannot cancel, already handed over" });
    } catch (error) {
        return next(error);
    }
};

//Get a list of parcels, optionally filtered by status
export const listParcels = async (req, res, next) => {
    try {
        const filter = req.query.status ? { status: req.query.status } : {};
        const parcels = await Parcel.find(filter).sort({ createdAt: -1 });
        return res.status(200).json(parcels);
    } catch (error) {
        return next(error);
    }
};

//Get all available delivery boys from the delivery service, optionally filtered by city
export const getAvailableDeliveryBoys = async (req, res, next) => {
    try {
        if (!process.env.DELIVERY_URL) return res.status(200).json([]);

        const response = await axios.get(
            `${process.env.DELIVERY_URL}/delivery-boys/available?city=${encodeURIComponent(req.query.city || "")}`,
            { headers: { "x-api-key": process.env.DELIVERY_API_KEY } }
        );
        return res.status(200).json(response.data);
    } catch (error) {
        return res.status(error.response?.status || 502).json({
            message: error.response?.data?.message || error.message,
        });
    }
};

// Update the status of a parcel, ensuring valid transitions and notifying the delivery service when necessary
//Or Assign a delivery boy to a parcel when changing status to "handed_over"
export const updateParcelStatus = async (req, res, next) => {
    try {
        const { status, deliveryBoyId } = req.body;
        const parcel = await Parcel.findById(req.params.id);
        if (!parcel) return res.status(404).json({ message: "Parcel not found" });

        if (parcel.status === "received" && status === "packed") {
            const at = new Date();
            const updated = await Parcel.findOneAndUpdate(
                { _id: parcel._id, status: "received" },
                { $set: { status: "packed" }, $push: { statusHistory: { status: "packed", at } } },
                { new: true }
            );
            if (!updated) return res.status(409).json({ message: "Status already changed" });
            await sendWebhook(updated.orderId, "packed", at);
            return res.status(200).json(updated);
        }

        if (parcel.status === "packed" && status === "handed_over") {
            if (!deliveryBoyId) return res.status(400).json({ message: "deliveryBoyId is required" });

            const at = new Date();
            const claimed = await Parcel.findOneAndUpdate(
                { _id: parcel._id, status: "packed" },
                {
                    $set: { status: "handed_over", deliveryBoyId },
                    $push: { statusHistory: { status: "handed_over", at } },
                },
                { new: true }
            );
            if (!claimed) return res.status(409).json({ message: "Status already changed" });

            try {
                const delivery = await sendToDelivery(claimed, deliveryBoyId);
                const updated = await Parcel.findByIdAndUpdate(
                    claimed._id,
                    { $set: { deliveryBoyName: delivery.deliveryBoyName } },
                    { new: true }
                );
                await sendWebhook(updated.orderId, "handed_over", at);
                return res.status(200).json(updated);
            } catch (error) {
                await Parcel.findOneAndUpdate(
                    { _id: claimed._id, status: "handed_over" },
                    {
                        $set: { status: "packed" },
                        $unset: { deliveryBoyId: 1, deliveryBoyName: 1 },
                        $pull: { statusHistory: { status: "handed_over" } },
                    }
                );
                return res.status(502).json({ message: error.message });
            }
        }

        return res.status(400).json({ message: "Invalid status change" });
    } catch (error) {
        return next(error);
    }
};

export const retryFailedDelivery = async (req, res, next) => {
    try {
        const { deliveryBoyId } = req.body;
        if (!deliveryBoyId) {
            return res.status(400).json({ message: "deliveryBoyId is required" });
        }

        const parcel = await Parcel.findById(req.params.id);
        if (!parcel) return res.status(404).json({ message: "Parcel not found" });
        if (parcel.status !== "handed_over" || parcel.deliveryStatus !== "failed") {
            return res.status(409).json({ message: "Only failed deliveries can be retried" });
        }

        const delivery = await retryDelivery(parcel.orderId, deliveryBoyId);
        const at = new Date();
        const updated = await Parcel.findOneAndUpdate(
            {
                _id: parcel._id,
                status: "handed_over",
                deliveryStatus: "failed",
            },
            {
                $set: {
                    deliveryBoyId,
                    deliveryBoyName: delivery.deliveryBoyName,
                    deliveryBoyPhone: delivery.deliveryBoyPhone,
                    deliveryStatus: "pending",
                    failReason: "",
                },
                $push: { statusHistory: { status: "delivery_retry_assigned", at } },
            },
            { new: true }
        );

        if (!updated) {
            const latest = await Parcel.findById(parcel._id);
            if (!latest || latest.status !== "handed_over" || latest.deliveryStatus === "failed") {
                return res.status(409).json({ message: "Delivery state changed; refresh and try again" });
            }
            return res.status(200).json(latest);
        }

        return res.status(200).json(updated);
    } catch (error) {
        return next(error);
    }
};
