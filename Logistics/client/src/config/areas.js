// The five places a person can log in.
// "area" is the key used everywhere: login page, token storage, route guard, API calls.
//
//   fields   what the login form asks for
//   persist  "session" = forgotten when the tab closes (staff, admins)
//            "local"   = kept on the phone until the token expires (boys)
//   home     where the user lands after login
//   nav      links shown in the sidebar

export const AREAS = {
    logistics: {
        label: "Logistics",
        role: "Staff",
        fields: ["loginId", "password"],
        persist: "session",
        home: "/logistics",
        nav: [
            { to: "/logistics", label: "Dashboard", end: true },
            { to: "/logistics/shipments", label: "Shipments" },
            { to: "/logistics/clients", label: "Clients" },
        ],
    },
    "pickup-admin": {
        label: "Pickup",
        role: "Admin",
        fields: ["loginId", "password"],
        persist: "session",
        home: "/pickup/admin",
        nav: [
            { to: "/pickup/admin", label: "Dashboard", end: true },
            { to: "/pickup/admin/boys", label: "Pickup boys" },
        ],
    },
    "pickup-boy": {
        label: "Pickup",
        role: "Boy",
        fields: ["phone", "password"],
        persist: "local",
        home: "/pickup/boy",
        nav: [
            { to: "/pickup/boy", label: "Home", end: true },
            { to: "/pickup/boy/pickups", label: "My pickups" },
        ],
    },
    "delivery-admin": {
        label: "Delivery",
        role: "Admin",
        fields: ["loginId", "password"],
        persist: "session",
        home: "/delivery/admin",
        nav: [
            { to: "/delivery/admin", label: "Dashboard", end: true },
            { to: "/delivery/admin/boys", label: "Delivery boys" },
            { to: "/delivery/admin/parcels", label: "Parcels" },
        ],
    },
    "delivery-boy": {
        label: "Delivery",
        role: "Boy",
        fields: ["phone", "password"],
        persist: "local",
        home: "/delivery/boy",
        nav: [
            { to: "/delivery/boy", label: "Home", end: true },
            { to: "/delivery/boy/deliveries", label: "My deliveries" },
        ],
    },
};

export const AREA_KEYS = Object.keys(AREAS);

// Boys use phones, so their screens get bigger buttons.
export const isBoyArea = (area) => area.endsWith("-boy");
