import axios from "axios";
import { useAuthStore } from "../../store/authStore";

// Makes one axios instance for one service and one login area.
//  - adds the area's token to every request
//  - turns server errors into a plain Error with the server's message
//  - on 401 forgets that area's token (the route guard then shows the login page)
export function createApi(baseURL, area) {
    const api = axios.create({ baseURL, timeout: 15000 });

    api.interceptors.request.use((config) => {
        const token = useAuthStore.getState().tokens[area];
        if (token) config.headers.Authorization = `Bearer ${token}`;
        return config;
    });

    api.interceptors.response.use(
        (response) => response.data,
        (error) => {
            const status = error.response?.status;

            if (status === 401 && useAuthStore.getState().tokens[area]) {
                useAuthStore.getState().clearToken(area);
            }

            let message = error.response?.data?.message;
            if (!message) {
                message = error.response
                    ? "Something went wrong. Please try again."
                    : "Cannot reach the server. Check your connection.";
            }
            const friendly = new Error(message);
            friendly.status = status;
            return Promise.reject(friendly);
        }
    );

    return api;
}
