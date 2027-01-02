import { createApi } from "./createApi";

const baseURL = import.meta.env.VITE_PICKUP_URL || "/api/pickup";

// Same server, two logins: the admin and the pickup boy
export const pickupAdminApi = createApi(baseURL, "pickup-admin");
export const pickupBoyApi = createApi(baseURL, "pickup-boy");
