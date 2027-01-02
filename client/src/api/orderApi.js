import axiosInstance from './axios';

export const createOrder = async (orderData) => {
    try {
        const response = await axiosInstance.post('/orders', orderData);
        return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
        return { 
            success: false, 
            message: error.response?.data?.message || 'Failed to create order' 
        };
    }
};

export const getMyOrders = async () => {
    try {
        const response = await axiosInstance.get('/orders/my');
        return { success: true, data: response.data.data };
    } catch (error) {
        return { 
            success: false, 
            message: error.response?.data?.message || 'Failed to fetch orders' 
        };
    }
};

export const getOrderById = async (orderId) => {
    try {
        const response = await axiosInstance.get(`/orders/${orderId}`);
        return { success: true, data: response.data.data };
    } catch (error) {
        return { 
            success: false, 
            message: error.response?.data?.message || 'Failed to fetch order details' 
        };
    }
};

export const cancelOrder = async (orderId, reason) => {
    try {
        const response = await axiosInstance.put(`/orders/${orderId}/cancel`, { reason });
        return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
        return { 
            success: false, 
            message: error.response?.data?.message || 'Failed to cancel order' 
        };
    }
};

// Admin APIs
export const filterOrders = async (params) => {
    try {
        const response = await axiosInstance.get('/orders/filter', { params });
        return {
            success: true,
            data: response.data.data,
            count: response.data.count,
            pagination: response.data.pagination,
            stats: response.data.stats,
            cities: response.data.cities,
        };
    } catch (error) {
        return { 
            success: false, 
            message: error.response?.data?.message || 'Failed to filter orders' 
        };
    }
};

export const getAdminOrderById = async (orderId) => {
    try {
        const response = await axiosInstance.get(`/admin/orders/${orderId}`);
        return { success: true, data: response.data.data };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch order details',
        };
    }
};

export const updateOrderStatus = async (orderId, statusData) => {
    try {
        const response = await axiosInstance.put(`/orders/${orderId}/status`, statusData);
        return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
        return { 
            success: false, 
            message: error.response?.data?.message || 'Failed to update order status' 
        };
    }
};

export const sendOrderToCourier = async (orderId) => {
    try {
        const response = await axiosInstance.post(`/orders/${orderId}/send-to-courier`);
        return { success: true, data: response.data.data, message: response.data.message };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to send order to Logistics'
        };
    }
};
