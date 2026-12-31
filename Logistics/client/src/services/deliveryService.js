import { deliveryAdminApi, deliveryBoyApi } from "./api/deliveryApi";

// ---- Delivery admin: manage boys and see all parcels
export const listDeliveryBoys = () => deliveryAdminApi.get("/delivery-boys");
export const createDeliveryBoy = (form) => deliveryAdminApi.post("/delivery-boys", form);
export const updateDeliveryBoy = (id, changes) =>
    deliveryAdminApi.patch(`/delivery-boys/${id}`, changes);
export const listParcels = (params) => deliveryAdminApi.get("/parcels", { params });

// ---- Delivery boy
export const getDeliveryMe = () => deliveryBoyApi.get("/me");
export const setDeliveryDuty = (isOnDuty) => deliveryBoyApi.patch("/me/duty", { isOnDuty });
export const listMyParcels = () => deliveryBoyApi.get("/parcels/mine");

// body: { status, code, cashCollected?, failReason? }
// The server wants the delivery code on every change.
export const updateParcelStatus = (parcelId, body) =>
    deliveryBoyApi.patch(`/parcels/${parcelId}/status`, body);
