import axiosInstance from './axios';

export const getAdminDashboard = async (period, signal) => {
    try {
        const response = await axiosInstance.get('/admin/dashboard', {
            params: { period },
            signal,
        });
        return { success: true, data: response.data.data };
    } catch (error) {
        if (error.code === 'ERR_CANCELED') {
            return { success: false, cancelled: true };
        }
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to load dashboard data',
        };
    }
};
