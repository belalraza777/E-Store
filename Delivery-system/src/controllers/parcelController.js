import mongoose from "mongoose";
import DeliveryBoy from "../models/DeliveryBoy.js";
import Parcel from "../models/Parcel.js";
import { sendWebhook } from "../services/webhook.service.js";

const OPEN_STATUSES = ["assigned", "out_for_delivery"];
const PARCEL_STATUSES = ["assigned", ...OPEN_STATUSES.slice(1), "delivered", "failed"];

const parcelResponse = (parcel) => ({
    orderId: parcel.orderId,
    status: parcel.status,
    deliveryBoyName: parcel.deliveryBoy?.name || null,
    deliveryBoyPhone: parcel.deliveryBoy?.phone || null,
});

export const createParcel = async (req, res, next) => {
    try {
        const { orderId, deliveryBoyId } = req.body;
        if (typeof orderId === "string" && orderId.trim()) {
            const existing = await Parcel.findOne({ orderId: orderId.trim() }).populate(
                "deliveryBoy",
                "name"
            );
            if (existing) return res.status(200).json(parcelResponse(existing));
        }

        if (!mongoose.isValidObjectId(deliveryBoyId)) {
            return res.status(400).json({ message: "Delivery boy not found" });
        }

        const boy = await DeliveryBoy.findById(deliveryBoyId).select("name city isActive isOnDuty");
        if (!boy) return res.status(400).json({ message: "Delivery boy not found" });
        if (!boy.isActive) return res.status(400).json({ message: "Delivery boy is inactive" });
        if (!boy.isOnDuty) return res.status(400).json({ message: "Delivery boy is not on duty" });

        const city = typeof req.body.city === "string" ? req.body.city.trim().toLowerCase() : "";
        if (city !== boy.city) {
            return res.status(400).json({ message: "Delivery boy belongs to a different city" });
        }

        const parcel = await Parcel.create({
            orderId,
            customerName: req.body.customerName,
            customerPhone: req.body.customerPhone,
            address: req.body.address,
            city,
            postalCode: req.body.postalCode,
            codAmount: req.body.codAmount,
            deliveryBoy: boy._id,
            status: "assigned",
            statusHistory: [{ status: "assigned" }],
        });
        await parcel.populate("deliveryBoy", "name");
        return res.status(201).json(parcelResponse(parcel));
    } catch (error) {
        if (error?.code === 11000 && typeof req.body.orderId === "string") {
            try {
                const existing = await Parcel.findOne({ orderId: req.body.orderId.trim() }).populate(
                    "deliveryBoy",
                    "name"
                );
                if (existing) return res.status(200).json(parcelResponse(existing));
            } catch (lookupError) {
                return next(lookupError);
            }
        }
        return next(error);
    }
};

export const retryFailedParcel = async (req, res, next) => {
    try {
        const { deliveryBoyId } = req.body;
        if (!mongoose.isValidObjectId(deliveryBoyId)) {
            return res.status(400).json({ message: "Delivery person not found" });
        }

        const parcel = await Parcel.findOne({ orderId: req.params.orderId });
        if (!parcel) return res.status(404).json({ message: "Parcel not found" });
        if (parcel.status !== "failed") {
            return res.status(409).json({ message: "Only failed deliveries can be retried" });
        }

        const boy = await DeliveryBoy.findById(deliveryBoyId).select(
            "name phone city isActive isOnDuty"
        );
        if (!boy) return res.status(400).json({ message: "Delivery person not found" });
        if (!boy.isActive) return res.status(400).json({ message: "Delivery person is inactive" });
        if (!boy.isOnDuty) return res.status(400).json({ message: "Delivery person is off duty" });
        if (boy.city !== parcel.city) {
            return res.status(400).json({ message: "Delivery person belongs to a different city" });
        }

        const at = new Date();
        const updated = await Parcel.findOneAndUpdate(
            { _id: parcel._id, status: "failed" },
            {
                $set: {
                    status: "assigned",
                    deliveryBoy: boy._id,
                    failReason: "",
                },
                $push: { statusHistory: { status: "retry_assigned", at } },
            },
            { new: true }
        ).populate("deliveryBoy", "name phone");

        if (!updated) {
            return res.status(409).json({ message: "Delivery state changed; refresh and try again" });
        }

        await sendWebhook({
            orderId: updated.orderId,
            status: "retry_assigned",
            at: at.toISOString(),
            deliveryBoyName: boy.name,
            deliveryBoyPhone: boy.phone,
        });
        return res.status(200).json(parcelResponse(updated));
    } catch (error) {
        return next(error);
    }
};

export const listParcels = async (req, res, next) => {
    try {
        const filter = {};
        if (req.query.status) {
            if (!PARCEL_STATUSES.includes(req.query.status)) {
                return res.status(400).json({ message: "Invalid parcel status" });
            }
            filter.status = req.query.status;
        }
        if (typeof req.query.city === "string" && req.query.city.trim()) {
            filter.city = req.query.city.trim().toLowerCase();
        }

        const parcels = await Parcel.find(filter)
            .populate("deliveryBoy", "name phone")
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json(parcels);
    } catch (error) {
        return next(error);
    }
};

export const listMyParcels = async (req, res, next) => {
    try {
        const filter = { deliveryBoy: req.boy.id };
        if (req.query.status) {
            if (!PARCEL_STATUSES.includes(req.query.status)) {
                return res.status(400).json({ message: "Invalid parcel status" });
            }
            filter.status = req.query.status;
        }

        const parcels = await Parcel.find(filter).sort({ createdAt: -1 }).lean();
        return res.status(200).json(parcels);
    } catch (error) {
        return next(error);
    }
};

export const updateParcelStatus = async (req, res, next) => {
    try {
        const { status, cashCollected, failReason } = req.body;
        const parcel = await Parcel.findOne({
            _id: req.params.id,
            deliveryBoy: req.boy.id,
        });
        if (!parcel) return res.status(404).json({ message: "Parcel not found" });

        const validMove =
            (parcel.status === "assigned" && status === "out_for_delivery") ||
            (parcel.status === "out_for_delivery" && ["delivered", "failed"].includes(status));
        if (!validMove) return res.status(400).json({ message: "Invalid status change" });
        if (status === "failed" && (typeof failReason !== "string" || !failReason.trim())) {
            return res.status(400).json({ message: "Fail reason is required" });
        }
        if (status === "delivered" && parcel.codAmount > 0 && cashCollected !== true) {
            return res.status(400).json({ message: "Collect cash before marking delivered" });
        }

        const at = new Date();
        const update = {
            $set: { status },
            $push: { statusHistory: { status, at } },
        };
        if (status === "failed") update.$set.failReason = failReason.trim();
        if (status === "delivered" && parcel.codAmount > 0) {
            update.$set.codCollected = true;
            update.$set.codCollectedAt = at;
        }

        const updated = await Parcel.findOneAndUpdate(
            { _id: parcel._id, deliveryBoy: req.boy.id, status: parcel.status },
            update,
            { new: true }
        ).populate("deliveryBoy", "name phone");

        if (!updated) return res.status(409).json({ message: "Status already changed" });

        await sendWebhook({
            orderId: updated.orderId,
            status,
            at: at.toISOString(),
            codCollected: updated.codCollected,
            deliveryBoyName: updated.deliveryBoy.name,
            deliveryBoyPhone: updated.deliveryBoy.phone,
            ...(status === "failed" ? { failReason: updated.failReason } : {}),
        });
        return res.status(200).json(updated);
    } catch (error) {
        return next(error);
    }
};
