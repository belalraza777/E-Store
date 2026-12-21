import { create } from 'zustand';
import { createOrder, getMyOrders, getOrderById, getAdminOrderById, cancelOrder, filterOrders, updateOrderStatus, sendOrderToCourier as sendOrderToCourierApi } from '../api/orderApi';

let latestAdminOrdersRequest = 0;

const useOrderStore = create((set, get) => ({
    orders: [],
    orderPagination: null,
    orderStats: null,
    orderCities: [],
    currentOrder: null,
    loading: false,
    error: null,

    // Create new order
    createOrder: async (orderData) => {
        set({ loading: true, error: null });
        const result = await createOrder(orderData);
        if (result.success) {
            set({ currentOrder: result.data, loading: false });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },

    // Fetch user's orders
    fetchMyOrders: async () => {
        set({ loading: true, error: null });
        const result = await getMyOrders();
        if (result.success) {
            set({ orders: result.data, loading: false });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },

    // Fetch single order by ID
    fetchOrderById: async (orderId) => {
        set({ loading: true, error: null });
        const result = await getOrderById(orderId);
        if (result.success) {
            set({ currentOrder: result.data, loading: false });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },

    // Cancel order
    cancelOrder: async (orderId, reason) => {
        set({ loading: true, error: null });
        const result = await cancelOrder(orderId, reason);
        if (result.success) {
            // Update order in the list
            const orders = get().orders.map(order => 
                order._id === orderId ? result.data : order
            );
            set({ orders, loading: false });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },


    fetchAdminOrders: async (params) => {
        const requestId = ++latestAdminOrdersRequest;
        set({ loading: true, error: null });
        const result = await filterOrders(params);
        if (requestId !== latestAdminOrdersRequest) return result;
        if (result.success) {
            set({
                orders: result.data,
                orderPagination: result.pagination,
                orderStats: result.stats,
                orderCities: result.cities,
                loading: false,
            });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },

    fetchAdminOrderById: async (orderId) => getAdminOrderById(orderId),

    // ADMIN: Update order status
    updateOrderStatus: async (orderId, statusData) => {
        set({ loading: true, error: null });
        const result = await updateOrderStatus(orderId, statusData);
        if (result.success) {
            // Update order in the list
            const orders = get().orders.map(order => 
                order._id === orderId ? result.data : order
            );
            set({ orders, loading: false });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },

    sendOrderToCourier: async (orderId) => {
        set({ loading: true, error: null });
        const result = await sendOrderToCourierApi(orderId);
        if (result.success) {
            const orders = get().orders.map(order =>
                order._id === orderId ? result.data : order
            );
            set({ orders, loading: false });
        } else {
            set({ error: result.message, loading: false });
        }
        return result;
    },

    // Clear orders
    clearOrders: () => set({ orders: [] }),

    // Clear current order
    clearCurrentOrder: () => set({ currentOrder: null }),

    // Clear error
    clearError: () => set({ error: null }),
}));

export default useOrderStore;
