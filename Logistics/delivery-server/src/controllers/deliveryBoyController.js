import bcrypt from "bcryptjs";
import DeliveryBoy from "../models/DeliveryBoy.js";
import Parcel from "../models/Parcel.js";

const OPEN_STATUSES = ["assigned", "out_for_delivery"];

const getOpenParcelCounts = async (boyIds) => {
    const counts = await Parcel.aggregate([
        { $match: { deliveryBoy: { $in: boyIds }, status: { $in: OPEN_STATUSES } } },
        { $group: { _id: "$deliveryBoy", count: { $sum: 1 } } },
    ]);

    return new Map(counts.map(({ _id, count }) => [_id.toString(), count]));
};

const publicBoy = (boy) => ({
    id: boy._id.toString(),
    name: boy.name,
    phone: boy.phone,
    city: boy.city,
    isActive: boy.isActive,
    isOnDuty: boy.isOnDuty,
});

export const getAvailableDeliveryBoys = async (req, res, next) => {
    try {
        const city = typeof req.query.city === "string" ? req.query.city.trim().toLowerCase() : "";
        if (!city) return res.status(400).json({ message: "City is required" });

        const boys = await DeliveryBoy.find({ city, isActive: true, isOnDuty: true })
            .select("name phone")
            .sort({ name: 1 })
            .lean();
        const counts = await getOpenParcelCounts(boys.map((boy) => boy._id));

        return res.status(200).json(
            boys.map((boy) => ({
                id: boy._id.toString(),
                name: boy.name,
                phone: boy.phone,
                openParcels: counts.get(boy._id.toString()) || 0,
            }))
        );
    } catch (error) {
        return next(error);
    }
};

export const createDeliveryBoy = async (req, res, next) => {
    try {
        const { name, phone, city, password } = req.body;
        if (typeof password !== "string" || !password) {
            return res.status(400).json({ message: "Password is required" });
        }

        const boy = await DeliveryBoy.create({
            name,
            phone,
            city: typeof city === "string" ? city.trim().toLowerCase() : city,
            password: await bcrypt.hash(password, 10),
        });

        return res.status(201).json(publicBoy(boy));
    } catch (error) {
        return next(error);
    }
};

export const listDeliveryBoys = async (req, res, next) => {
    try {
        const filter = {};
        if (typeof req.query.city === "string" && req.query.city.trim()) {
            filter.city = req.query.city.trim().toLowerCase();
        }

        const boys = await DeliveryBoy.find(filter)
            .select("name phone city isActive isOnDuty createdAt")
            .sort({ createdAt: -1 })
            .lean();
        const counts = await getOpenParcelCounts(boys.map((boy) => boy._id));

        return res.status(200).json(
            boys.map((boy) => ({
                ...publicBoy(boy),
                openParcels: counts.get(boy._id.toString()) || 0,
            }))
        );
    } catch (error) {
        return next(error);
    }
};

export const updateDeliveryBoy = async (req, res, next) => {
    try {
        const boy = await DeliveryBoy.findById(req.params.id);
        if (!boy) return res.status(404).json({ message: "Delivery boy not found" });

        const allowedFields = ["name", "phone", "city", "password", "isActive"];
        const suppliedFields = Object.keys(req.body);
        if (
            !suppliedFields.length ||
            suppliedFields.some((field) => !allowedFields.includes(field))
        ) {
            return res.status(400).json({ message: "Invalid update fields" });
        }

        for (const field of ["name", "phone", "city"]) {
            if (field in req.body && typeof req.body[field] !== "string") {
                return res.status(400).json({ message: `${field} must be a string` });
            }
        }
        if ("password" in req.body && (typeof req.body.password !== "string" || !req.body.password)) {
            return res.status(400).json({ message: "Password must be a non-empty string" });
        }
        if ("isActive" in req.body && typeof req.body.isActive !== "boolean") {
            return res.status(400).json({ message: "isActive must be a boolean" });
        }

        const nextCity =
            typeof req.body.city === "string" ? req.body.city.trim().toLowerCase() : boy.city;
        const cityChanged = nextCity !== boy.city;
        const deactivating = req.body.isActive === false;

        if (cityChanged || deactivating) {
            const openParcels = await Parcel.countDocuments({
                deliveryBoy: boy._id,
                status: { $in: OPEN_STATUSES },
            });
            if (openParcels) return res.status(409).json({ message: "Boy has open parcels" });
        }

        for (const field of ["name", "phone"]) {
            if (field in req.body) boy[field] = req.body[field];
        }
        if ("city" in req.body) boy.city = nextCity;
        if ("password" in req.body) boy.password = await bcrypt.hash(req.body.password, 10);
        if ("isActive" in req.body) {
            boy.isActive = req.body.isActive;
            if (deactivating) boy.isOnDuty = false;
        }

        await boy.save();
        return res.status(200).json(publicBoy(boy));
    } catch (error) {
        return next(error);
    }
};

export const getMe = async (req, res, next) => {
    try {
        const boy = await DeliveryBoy.findById(req.boy.id).select("name phone city isOnDuty").lean();
        if (!boy) return res.status(404).json({ message: "Delivery boy not found" });

        return res.status(200).json({
            name: boy.name,
            phone: boy.phone,
            city: boy.city,
            isOnDuty: boy.isOnDuty,
        });
    } catch (error) {
        return next(error);
    }
};

export const updateDuty = async (req, res, next) => {
    try {
        if (typeof req.body.isOnDuty !== "boolean") {
            return res.status(400).json({ message: "isOnDuty must be a boolean" });
        }

        const boy = await DeliveryBoy.findByIdAndUpdate(
            req.boy.id,
            { $set: { isOnDuty: req.body.isOnDuty } },
            { new: true, runValidators: true }
        ).select("name phone city isOnDuty");
        if (!boy) return res.status(404).json({ message: "Delivery boy not found" });

        return res.status(200).json({
            name: boy.name,
            phone: boy.phone,
            city: boy.city,
            isOnDuty: boy.isOnDuty,
        });
    } catch (error) {
        return next(error);
    }
};
