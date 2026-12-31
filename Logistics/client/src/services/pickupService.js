import { pickupAdminApi, pickupBoyApi } from "./api/pickupApi";

// ---- Pickup admin: manage the pickup boys
export const listPickupBoys = () => pickupAdminApi.get("/pickup-boys");
export const createPickupBoy = (form) => pickupAdminApi.post("/pickup-boys", form);
export const updatePickupBoy = (id, changes) => pickupAdminApi.patch(`/pickup-boys/${id}`, changes);

// ---- Pickup boy
export const getPickupMe = () => pickupBoyApi.get("/me");
export const setPickupDuty = (isOnDuty) => pickupBoyApi.patch("/me/duty", { isOnDuty });
export const listMyPickups = () => pickupBoyApi.get("/pickups/mine");

// The boy must scan or type the pickup code of the parcel he is holding
export const markPickedUp = (pickupId, code) =>
    pickupBoyApi.patch(`/pickups/${pickupId}/status`, { status: "picked_up", code });
