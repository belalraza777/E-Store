import { logisticsApi } from "./api/logisticsApi";

// Clients are the shops that use Logistics (E-Store, and others later).
// The server wraps these replies as { success, data }.

export const listClients = async () => (await logisticsApi.get("/admin/clients")).data;

// Replies with the apiKey and webhookSecret. They are shown only this once.
export const createClient = async (form) =>
    (await logisticsApi.post("/admin/clients", form)).data;

export const setClientActive = async (clientId, isActive) =>
    (await logisticsApi.patch(`/admin/clients/${clientId}/status`, { isActive })).data;
