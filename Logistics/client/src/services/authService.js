import { logisticsApi } from "./api/logisticsApi";
import { pickupAdminApi, pickupBoyApi } from "./api/pickupApi";
import { deliveryAdminApi, deliveryBoyApi } from "./api/deliveryApi";

// For each area: which API to call and which URL to post the login form to.
const LOGIN = {
    logistics: { api: logisticsApi, path: "/auth/login" },
    "pickup-admin": { api: pickupAdminApi, path: "/admin/login" },
    "pickup-boy": { api: pickupBoyApi, path: "/login" },
    "delivery-admin": { api: deliveryAdminApi, path: "/admin/login" },
    "delivery-boy": { api: deliveryBoyApi, path: "/login" },
};

// Returns the token. The login form passes { loginId, password } or { phone, password }.
export async function login(area, form) {
    const { api, path } = LOGIN[area];
    const result = await api.post(path, form);
    if (!result?.token) throw new Error("Login failed. No token received.");
    return result.token;
}
