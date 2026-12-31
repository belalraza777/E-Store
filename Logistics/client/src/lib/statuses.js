// One place for the words and colours of every status in all three services.
// Tones match the badge colours in index.css.

const STATUSES = {
    // shipment (Logistics)
    created: { label: "Created", tone: "gray" },
    pickup_assigned: { label: "Pickup assigned", tone: "blue" },
    picked_up: { label: "Picked up", tone: "blue" },
    at_warehouse: { label: "At warehouse", tone: "purple" },
    packed: { label: "Packed", tone: "purple" },
    delivery_assigned: { label: "Delivery assigned", tone: "amber" },
    out_for_delivery: { label: "Out for delivery", tone: "amber" },
    delivered: { label: "Delivered", tone: "green" },
    failed: { label: "Failed", tone: "red" },
    cancelled: { label: "Cancelled", tone: "gray" },
    // parcels and pickups (Delivery, Pickup)
    assigned: { label: "Assigned", tone: "blue" },
};

export const statusInfo = (status) =>
    STATUSES[status] || { label: String(status || "-"), tone: "gray" };

// For the filter drop-down on the Shipments page
export const SHIPMENT_STATUSES = [
    "created",
    "pickup_assigned",
    "picked_up",
    "at_warehouse",
    "packed",
    "delivery_assigned",
    "out_for_delivery",
    "delivered",
    "failed",
    "cancelled",
];

export const PARCEL_STATUSES = ["assigned", "out_for_delivery", "delivered", "failed"];
