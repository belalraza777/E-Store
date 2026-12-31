import { createApi } from "./createApi";

const baseURL = import.meta.env.VITE_DELIVERY_URL || "/api/delivery";

// Same server, two logins: the admin and the delivery boy
export const deliveryAdminApi = createApi(baseURL, "delivery-admin");
export const deliveryBoyApi = createApi(baseURL, "delivery-boy");
