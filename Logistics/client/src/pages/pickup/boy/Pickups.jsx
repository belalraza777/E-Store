import { useState } from "react";
import Notice from "../../../components/Notice";
import QRScanner from "../../../components/QRScanner";
import StatusBadge from "../../../components/StatusBadge";
import useFetch from "../../../hooks/useFetch";
import { cityName, formatTime } from "../../../lib/format";
import { listMyPickups, markPickedUp } from "../../../services/pickupService";

// The pickups given to this boy. At the store he scans (or types) the code
// on the parcel, then taps "Picked up".
export default function Pickups() {
    const { data, loading, error, reload } = useFetch(listMyPickups);
    const [message, setMessage] = useState({ type: "", text: "" });

    const pickups = data || [];
    const todo = pickups.filter((pickup) => pickup.status === "assigned");
    const done = pickups.filter((pickup) => pickup.status !== "assigned");

    const handleDone = (text) => {
        setMessage({ type: "success", text });
        reload();
    };

    return (
        <div className="page">
            <h1>My pickups</h1>
            <Notice type={message.type || "error"} text={message.text || error} />
            {loading && !data && <p className="empty">Loading...</p>}

            <h2>To collect ({todo.length})</h2>
            {data && todo.length === 0 && <p className="empty">Nothing to collect right now.</p>}
            {todo.map((pickup) => (
                <PickupCard key={pickup._id} pickup={pickup} onDone={handleDone} onError={(text) => setMessage({ type: "error", text })} />
            ))}

            {done.length > 0 && <h2>Finished</h2>}
            {done.map((pickup) => (
                <article className="card" key={pickup._id}>
                    <div className="shipment__head">
                        <h3>{pickup.sender?.name}</h3>
                        <StatusBadge status={pickup.status} />
                    </div>
                    <p className="muted">{cityName(pickup.sender?.city)} · {formatTime(pickup.updatedAt || pickup.createdAt)}</p>
                </article>
            ))}
        </div>
    );
}

function PickupCard({ pickup, onDone, onError }) {
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const { sender } = pickup;

    const handlePickedUp = async () => {
        setBusy(true);
        try {
            await markPickedUp(pickup._id, code.trim());
            onDone("Marked as picked up.");
        } catch (err) {
            onError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <article className="card">
            <div className="shipment__head">
                <h3>{sender.name}</h3>
                <StatusBadge status={pickup.status} />
            </div>
            <p>
                <a href={`tel:${sender.phone}`}>{sender.phone}</a>
            </p>
            <p>{sender.address}, {cityName(sender.city)} {sender.postalCode}</p>
            <p className="muted">Order: {pickup.clientReference}</p>

            <QRScanner prefix="PK" label="Pickup code on the parcel" value={code} onChange={setCode} />
            <button type="button" className="btn btn--primary btn--block" disabled={!code || busy} onClick={handlePickedUp}>
                {busy ? "Saving..." : "Picked up"}
            </button>
        </article>
    );
}
