import {
    assignDeliveryBoy,
    assignPickupBoy,
    cancelShipment,
    createShipment,
    getAvailableBoys,
    getShipment,
    listShipments,
    packShipment,
    processServiceWebhook,
    receiveAtWarehouse,
} from "../services/logistics.service.js";
import { listOutboxFailures, retryOutboxMessage } from "../services/shipmentEvent.service.js";


export const createClientShipment = async (req, res, next) => {
    try {
        const result = await createShipment(req.client, req.body);
        return res.status(result.duplicate ? 200 : 201).json({ success: true, data: result });
    } catch (error) {
        return next(error);
    }
};

export const getClientShipment = async (req, res, next) => {
    try {
        const result = await getShipment(req.client, req.params.reference);
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return next(error);
    }
};

export const cancelClientShipment = async (req, res, next) => {
    try {
        const result = await cancelShipment(req.client, req.params.reference);
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return next(error);
    }
};

export const adminListShipments = async (req, res, next) => {
    try {
        const result = await listShipments(req.query);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const adminAvailableBoys = async (req, res, next) => {
    try {
        const result = await getAvailableBoys(req.query.kind, req.query.city);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const adminAssignPickup = async (req, res, next) => {
    try {
        const result = await assignPickupBoy(req.params.id, req.body.pickupBoyId);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const adminReceiveShipment = async (req, res, next) => {
    try {
        const result = await receiveAtWarehouse(req.body.pickupCode);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const adminPackShipment = async (req, res, next) => {
    try {
        const result = await packShipment(req.params.id);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const adminAssignDelivery = async (req, res, next) => {
    try {
        const result = await assignDeliveryBoy(req.params.id, req.body.deliveryBoyId);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const adminOutboxFailures = async (req, res, next) => {
    try {
        return res.status(200).json(await listOutboxFailures());
    } catch (error) {
        return next(error);
    }
};

export const adminRetryOutbox = async (req, res, next) => {
    try {
        return res.status(200).json(await retryOutboxMessage(req.params.id));
    } catch (error) {
        return next(error);
    }
};

export const pickupServiceWebhook = async (req, res, next) => {
    try {
        const payload = JSON.parse(req.body.toString("utf8"));
        return res.status(200).json(await processServiceWebhook("pickup", payload));
    } catch (error) {
        if (error instanceof SyntaxError) error.statusCode = 400;
        return next(error);
    }
};

export const deliveryServiceWebhook = async (req, res, next) => {
    try {
        const payload = JSON.parse(req.body.toString("utf8"));
        return res.status(200).json(await processServiceWebhook("delivery", payload));
    } catch (error) {
        if (error instanceof SyntaxError) error.statusCode = 400;
        return next(error);
    }
};
