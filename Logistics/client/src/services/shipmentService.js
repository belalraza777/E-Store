import { logisticsApi } from "./api/logisticsApi";

// Everything the Logistics staff do with shipments.

export const listShipments = (params) => logisticsApi.get("/admin/shipments", { params });

// kind is "pickup" or "delivery"
export const getAvailableBoys = (kind, city) =>
    logisticsApi.get("/admin/available-boys", { params: { kind, city } });

export const assignPickup = (shipmentId, pickupBoyId) =>
    logisticsApi.put(`/admin/shipments/${shipmentId}/pickup-assignment`, { pickupBoyId });

export const assignDelivery = (shipmentId, deliveryBoyId) =>
    logisticsApi.put(`/admin/shipments/${shipmentId}/delivery-assignment`, { deliveryBoyId });

export const receiveShipment = (pickupCode) =>
    logisticsApi.post("/admin/warehouse/receive", { pickupCode });

// Replies with the shipment plus its deliveryCode (to print the delivery label)
export const packShipment = (shipmentId) =>
    logisticsApi.post(`/admin/shipments/${shipmentId}/pack`, {});

// Messages to clients that could not be delivered yet
export const listFailedMessages = () => logisticsApi.get("/admin/outbox");

export const retryMessage = (messageId) =>
    logisticsApi.post(`/admin/outbox/${messageId}/retry`, {});
