import { createApi } from "./createApi";

const baseURL = import.meta.env.VITE_LOGISTICS_URL || "/api/logistics";

// Logistics has one login area: staff
export const logisticsApi = createApi(baseURL, "logistics");
