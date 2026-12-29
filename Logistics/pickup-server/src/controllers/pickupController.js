import bcrypt from "bcryptjs";
import Pickup from "../models/Pickup.js";
import PickupBoy from "../models/PickupBoy.js";
import { notifyLogistics } from "../services/webhook.service.js";

const publicBoy = (boy) => ({
    id: String(boy._id),
    name: boy.name,
    phone: boy.phone,
    city: boy.city,
    isActive: boy.isActive,
    isOnDuty: boy.isOnDuty,
});

const safePickup = (pickup, includeCode = false) => ({
    _id: pickup._id,
    clientReference: pickup.clientReference,
    sender: pickup.sender,
    status: pickup.status,
    statusHistory: pickup.statusHistory,
    ...(includeCode ? { pickupCode: pickup.pickupCode } : {}),
});

export const availableBoys = async (req, res, next) => {
    try {
        const city = String(req.query.city || "").trim().toLowerCase();
        if (!city) return res.status(400).json({ message: "city is required" });
        const boys = await PickupBoy.find({ city, isActive: true, isOnDuty: true }).lean();
        const result = await Promise.all(boys.map(async (boy) => ({
            ...publicBoy(boy),
            openPickups: await Pickup.countDocuments({ pickupBoy: boy._id, status: "assigned" }),
        })));
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const assignPickup = async (req, res, next) => {
    try {
        const { pickupCode, pickupBoyId, sender, reference } = req.body || {};
        if (typeof pickupCode !== "string" || !/^PK-[A-F0-9]{8}$/.test(pickupCode)) {
            return res.status(400).json({ message: "A valid pickupCode is required" });
        }
        if (!sender || typeof reference !== "string" || !reference) {
            return res.status(400).json({ message: "reference and sender are required" });
        }
        const boy = await PickupBoy.findById(pickupBoyId);
        if (!boy || !boy.isActive || !boy.isOnDuty) {
            return res.status(409).json({ message: "Pickup person is unavailable" });
        }
        if (boy.city !== String(sender.city).trim().toLowerCase()) {
            return res.status(400).json({ message: "Pickup person belongs to a different city" });
        }
        let pickup = await Pickup.findOne({ pickupCode });
        if (pickup && pickup.status !== "assigned") {
            return res.status(409).json({ message: "Pickup has already started" });
        }
        if (pickup) {
            pickup.pickupBoy = boy._id;
            await pickup.save();
        } else {
            pickup = await Pickup.create({
                pickupCode,
                clientReference: reference,
                sender,
                pickupBoy: boy._id,
                status: "assigned",
                statusHistory: [{ status: "assigned" }],
            });
        }
        return res.status(200).json({ pickup: safePickup(pickup), boy: publicBoy(boy) });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ message: "Pickup assignment already exists" });
        return next(error);
    }
};

export const cancelPickup = async (req, res, next) => {
    try {
        const pickup = await Pickup.findOne({ pickupCode: req.params.code });
        if (!pickup) return res.status(404).json({ message: "Pickup not found" });
        if (pickup.status === "cancelled") return res.status(200).json({ success: true });
        if (pickup.status !== "assigned") return res.status(409).json({ message: "Pickup has already started" });
        pickup.status = "cancelled";
        pickup.statusHistory.push({ status: "cancelled", at: new Date() });
        await pickup.save();
        return res.status(200).json({ success: true });
    } catch (error) {
        return next(error);
    }
};

export const listBoys = async (req, res, next) => {
    try {
        const filter = req.query.city ? { city: String(req.query.city).trim().toLowerCase() } : {};
        const boys = await PickupBoy.find(filter).sort({ createdAt: -1 });
        const result = await Promise.all(boys.map(async (boy) => ({
            ...publicBoy(boy),
            openPickups: await Pickup.countDocuments({ pickupBoy: boy._id, status: "assigned" }),
        })));
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const createBoy = async (req, res, next) => {
    try {
        const { name, phone, city, password } = req.body || {};
        if ([name, phone, city, password].some((value) => typeof value !== "string" || !value.trim())) {
            return res.status(400).json({ message: "Name, phone, city, and password are required" });
        }
        const boy = await PickupBoy.create({
            name: name.trim(),
            phone: phone.trim(),
            city: city.trim().toLowerCase(),
            password: await bcrypt.hash(password, 12),
        });
        return res.status(201).json(publicBoy(boy));
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ message: "Phone number already exists" });
        return next(error);
    }
};

export const updateBoy = async (req, res, next) => {
    try {
        const updates = {};
        for (const field of ["name", "phone", "city", "isActive"]) {
            if (req.body?.[field] !== undefined) updates[field] = req.body[field];
        }
        if (typeof updates.name === "string") updates.name = updates.name.trim();
        if (typeof updates.phone === "string") updates.phone = updates.phone.trim();
        if (typeof updates.city === "string") updates.city = updates.city.trim().toLowerCase();
        if (req.body?.password) {
            if (typeof req.body.password !== "string" || req.body.password.length < 8) {
                return res.status(400).json({ message: "Password must be at least 8 characters" });
            }
            updates.password = await bcrypt.hash(req.body.password, 12);
        }
        const boy = await PickupBoy.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
        if (!boy) return res.status(404).json({ message: "Pickup person not found" });
        return res.status(200).json(publicBoy(boy));
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ message: "Phone number already exists" });
        return next(error);
    }
};

export const getMe = async (req, res, next) => {
    try {
        const boy = await PickupBoy.findById(req.boy.id);
        if (!boy || !boy.isActive) return res.status(401).json({ message: "Account is inactive" });
        return res.status(200).json(publicBoy(boy));
    } catch (error) {
        return next(error);
    }
};

export const updateDuty = async (req, res, next) => {
    try {
        if (typeof req.body?.isOnDuty !== "boolean") {
            return res.status(400).json({ message: "isOnDuty must be a boolean" });
        }
        const boy = await PickupBoy.findOneAndUpdate(
            { _id: req.boy.id, isActive: true },
            { $set: { isOnDuty: req.body.isOnDuty } },
            { new: true }
        );
        if (!boy) return res.status(401).json({ message: "Account is inactive" });
        return res.status(200).json(publicBoy(boy));
    } catch (error) {
        return next(error);
    }
};

export const listMyPickups = async (req, res, next) => {
    try {
        const pickups = await Pickup.find({ pickupBoy: req.boy.id })
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json(pickups.map((pickup) => safePickup(pickup)));
    } catch (error) {
        return next(error);
    }
};

export const updatePickupStatus = async (req, res, next) => {
    try {
        const { code, status } = req.body || {};
        const pickup = await Pickup.findOne({ _id: req.params.id, pickupBoy: req.boy.id }).select("+pickupCode");
        if (!pickup) return res.status(404).json({ message: "Pickup not found" });
        if (typeof code !== "string" || code.trim().toUpperCase() !== pickup.pickupCode) {
            return res.status(400).json({ message: "Pickup code does not match this parcel" });
        }
        if (status !== "picked_up") return res.status(400).json({ message: "Invalid pickup status" });
        if (pickup.status !== "assigned" && pickup.status !== "picked_up") {
            return res.status(409).json({ message: "Pickup is no longer active" });
        }
        if (pickup.status === "assigned") {
            const at = new Date();
            const updated = await Pickup.findOneAndUpdate(
                { _id: pickup._id, pickupBoy: req.boy.id, status: "assigned" },
                { $set: { status: "picked_up" }, $push: { statusHistory: { status: "picked_up", at } } },
                { new: true }
            );
            if (!updated) return res.status(409).json({ message: "Pickup status has changed" });
            pickup.status = updated.status;
            pickup.statusHistory = updated.statusHistory;
        }
        // The pickup is already durable. Do not turn a temporary Logistics outage
        // into a failed scan response; its notification is retried asynchronously.
        const webhookPayload = {
            reference: pickup.clientReference,
            code: pickup.pickupCode,
            status: "picked_up",
            at: new Date().toISOString(),
            boyId: String(req.boy.id),
            boyName: req.boy.name,
        };
        setImmediate(() => notifyLogistics(webhookPayload).catch((error) =>
            console.error("Pickup webhook failed:", error.message)
        ));
        return res.status(200).json(safePickup(pickup));
    } catch (error) {
        return next(error);
    }
};

