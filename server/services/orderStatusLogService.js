import OrderStatusLog from "../models/orderStatusLogModel.js";

export const addOrderStatusLog = (order, status, actor = "system", options = {}) =>
    OrderStatusLog.create({
        order,
        status,
        actor,
        at: options.at || new Date(),
        ...(options.eventId ? { eventId: options.eventId } : {}),
        ...(options.details ? { details: options.details } : {}),
    });

export const attachOrderStatusLogs = async (orders) => {
    const list = Array.isArray(orders) ? orders : [orders];
    const orderIds = list.map((order) => order?._id).filter(Boolean);
    if (!orderIds.length) return orders;

    const logs = await OrderStatusLog.find({ order: { $in: orderIds } })
        .sort({ at: 1, _id: 1 })
        .lean();
    const byOrder = new Map();
    for (const log of logs) {
        const key = String(log.order);
        if (!byOrder.has(key)) byOrder.set(key, []);
        byOrder.get(key).push(log);
    }

    const withLogs = list.map((order) => {
        const data = order.toObject ? order.toObject() : order;
        const history = byOrder.get(String(order._id)) || [];
        return {
            ...data,
            statusHistory: history.map(({ status, actor, at, details }) => ({
            status,
            actor,
            at,
            ...(details ? { details } : {}),
            })),
        };
    });
    return Array.isArray(orders) ? withLogs : withLogs[0];
};
