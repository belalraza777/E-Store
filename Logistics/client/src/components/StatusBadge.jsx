import { statusInfo } from "../lib/statuses";

// A small coloured label for any status (shipment, pickup or parcel).
export default function StatusBadge({ status }) {
    const { label, tone } = statusInfo(status);
    return <span className={`badge badge--${tone}`}>{label}</span>;
}
