import { create } from "zustand";
import { AREAS, AREA_KEYS } from "../config/areas";

// Tokens live in the browser storage so a refresh does not log you out.
// Each area has its own token, so being logged in to Logistics
// never logs you out of Delivery or Pickup.

const storageFor = (area) =>
    AREAS[area].persist === "local" ? window.localStorage : window.sessionStorage;

const keyFor = (area) => `ops.${area}`;

// Storage can be blocked in some browsers, so never let it crash the app.
const readToken = (area) => {
    try {
        return storageFor(area).getItem(keyFor(area)) || "";
    } catch {
        return "";
    }
};

const saveToken = (area, token) => {
    try {
        if (token) storageFor(area).setItem(keyFor(area), token);
        else storageFor(area).removeItem(keyFor(area));
    } catch {
        // ignore: the token still works for this page load
    }
};

const loadAllTokens = () => {
    const tokens = {};
    for (const area of AREA_KEYS) tokens[area] = readToken(area);
    return tokens;
};

export const useAuthStore = create((set) => ({
    tokens: loadAllTokens(),

    setToken: (area, token) => {
        saveToken(area, token);
        set((state) => ({ tokens: { ...state.tokens, [area]: token } }));
    },

    clearToken: (area) => {
        saveToken(area, "");
        set((state) => ({ tokens: { ...state.tokens, [area]: "" } }));
    },
}));
