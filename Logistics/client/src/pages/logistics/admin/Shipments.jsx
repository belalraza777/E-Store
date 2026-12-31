import { useState } from "react";
import Notice from "../../../components/Notice";
import QRLabel from "../../../components/QRLabel";
import QRScanner from "../../../components/QRScanner";
import useFetch from "../../../hooks/useFetch";
import { humanize } from "../../../lib/format";
import { SHIPMENT_STATUSES } from "../../../lib/statuses";
import { listShipments, receiveShipment } from "../../../services/shipmentService";
import ShipmentCard from "./ShipmentCard";

// All shipments, with filters, the warehouse "receive" box, and one card per shipment.
export default function Shipments() {
    const [draft, setDraft] = useState({ status: "", city: "", search: "" }); // what is typed
    const [filters, setFilters] = useState(draft); // what is applied
    const [message, setMessage] = useState({ type: "", text: "" });
    const [label, setLabel] = useState(null); // { code, title } when the QR pop-up is open
    const [pickupCode, setPickupCode] = useState("");
    const [receiving, setReceiving] = useState(false);

    // Send only the filters that have a value
    const params = {};
    for (const [key, value] of Object.entries(filters)) {
        if (value.trim()) params[key] = value.trim();
    }
    const { data: shipments, loading, error, reload } = useFetch(
        () => listShipments(params),
        JSON.stringify(params)
    );

    const handleChanged = (text) => {
        if (text) setMessage({ type: "success", text });
        reload();
    };
    const handleError = (text) => setMessage({ type: "error", text });

    // Warehouse: the parcel arrives with the pickup QR on it
    const handleReceive = async () => {
        setReceiving(true);
        setMessage({ type: "", text: "" });
        try {
            await receiveShipment(pickupCode.trim());
            setPickupCode("");
            handleChanged("Shipment received at the warehouse.");
        } catch (err) {
            handleError(err.message);
        } finally {
            setReceiving(false);
        }
    };

    return (
        <div className="page">
            <h1>Shipments</h1>
            <Notice type={message.type || "error"} text={message.text || error} />

            <section className="card">
                <h2>Receive at warehouse</h2>
                <p className="muted">Scan or type the pickup code on the parcel.</p>
                <QRScanner prefix="PK" label="Pickup code" value={pickupCode} onChange={setPickupCode} />
                <button type="button" className="btn btn--primary" disabled={!pickupCode || receiving} onClick={handleReceive}>
                    {receiving ? "Receiving..." : "Receive"}
                </button>
            </section>

            <form
                className="card filters"
                onSubmit={(event) => {
                    event.preventDefault();
                    setFilters(draft);
                }}
            >
                <label className="field">
                    <span>Status</span>
                    <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
                        <option value="">All</option>
                        {SHIPMENT_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {humanize(status)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>Delivery city</span>
                    <input value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
                </label>
                <label className="field">
                    <span>Search (reference, code, city)</span>
                    <input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} />
                </label>
                <button type="submit" className="btn btn--primary">Search</button>
                <button type="button" className="btn btn--ghost" onClick={reload}>Refresh</button>
            </form>

            {loading && !shipments && <p className="empty">Loading...</p>}
            {shipments && shipments.length === 0 && <p className="empty">No shipments match these filters.</p>}
            {(shipments || []).map((shipment) => (
                <ShipmentCard
                    key={shipment._id}
                    shipment={shipment}
                    onChanged={handleChanged}
                    onError={handleError}
                    onShowLabel={(code, title) => setLabel({ code, title })}
                />
            ))}

            {label && <QRLabel code={label.code} title={label.title} onClose={() => setLabel(null)} />}
        </div>
    );
}
