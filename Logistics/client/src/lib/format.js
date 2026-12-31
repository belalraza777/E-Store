// Small formatting helpers used by many pages.

export const formatTime = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
};

export const formatMoney = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

// "pickup_assigned" -> "Pickup assigned"
export const humanize = (text = "") => {
    const spaced = String(text).replace(/_/g, " ");
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

// The server stores cities in lowercase, so show them nicely.
export const cityName = (city = "") => city.replace(/\b\w/g, (letter) => letter.toUpperCase());
