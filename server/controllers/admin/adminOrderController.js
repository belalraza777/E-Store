import * as adminOrderService from "../../services/adminOrderService.js";

const getOrderById = async (req, res) => {
    const order = await adminOrderService.getOrderByIdAdminLogic(req.params.id);
    return res.status(200).json({ success: true, data: order });
};

// ADMIN: Update order status/payment status
const updateOrderStatus = async (req, res) => {
    const { id } = req.params;
    const { orderStatus, paymentStatus } = req.body;

    const order = await adminOrderService.updateOrderStatusLogic(id, orderStatus, paymentStatus);
    return res.status(200).json({ success: true, message: "Order updated", data: order });
};

const sendOrderToCourier = async (req, res) => {
    const { id } = req.params;
    const order = await adminOrderService.sendOrderToCourierLogic(id);
    return res.status(200).json({ success: true, message: "Order sent to courier", data: order });
};

// ADMIN: Return one page of orders with list metadata.
const getOrdersPage = async (req, res) => {
    const result = await adminOrderService.filterOrdersLogic(req.query);
    return res.status(200).json({
        success: true,
        data: result.data,
        count: result.pagination.total,
        pagination: result.pagination,
        stats: result.stats,
        cities: result.cities,
    });
};

export default {
    getOrdersPage,
    getOrderById,
    updateOrderStatus,
    sendOrderToCourier,
};
