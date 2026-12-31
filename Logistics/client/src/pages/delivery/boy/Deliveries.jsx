import { useState } from "react";
import Notice from "../../../components/Notice";
import QRScanner from "../../../components/QRScanner";
import StatusBadge from "../../../components/StatusBadge";
import useFetch from "../../../hooks/useFetch";
import { cityName, formatMoney } from "../../../lib/format";
import { listMyParcels, updateParcelStatus } from "../../../services/deliveryService";

// The parcels given to this boy.
// The boy scans (or types) the delivery code on the parcel, then taps the next step:
// Out for delivery -> Delivered (or Failed).
export default function Deliveries() {
    const { data, loading, error, reload } = useFetch(listMyParcels);
    const [message, setMessage] = useState({ type: "", text: "" });

    const parcels = data || [];
    const todo = parcels.filter((parcel) => ["assigned", "out_for_delivery"].includes(parcel.status));
    const done = parcels.filter((parcel) => !["assigned", "out_for_delivery"].includes(parcel.status));

    const handleDone = (text) => {
        setMessage({ type: "success", text });
        reload();
    };

    return (
        <div className="page">
            <h1>My deliveries</h1>
            <Notice type={message.type || "error"} text={message.text || error} />
            {loading && !data && <p className="empty">Loading...</p>}

            <h2>To deliver ({todo.length})</h2>
            {data && todo.length === 0 && <p className="empty">Nothing to deliver right now.</p>}
            {todo.map((parcel) => (
                <DeliveryCard key={parcel._id} parcel={parcel} onDone={handleDone} onError={(text) => setMessage({ type: "error", text })} />
            ))}

            {done.length > 0 && <h2>Finished</h2>}
            {done.map((parcel) => (
                <article className="card" key={parcel._id}>
                    <div className="shipment__head">
                        <h3>{parcel.customerName}</h3>
                        <StatusBadge status={parcel.status} />
                    </div>
                    <p className="muted">{parcel.address}, {cityName(parcel.city)}</p>
                    {parcel.failReason && <p className="notice notice--error">{parcel.failReason}</p>}
                </article>
            ))}
        </div>
    );
}

function DeliveryCard({ parcel, onDone, onError }) {
    const [code, setCode] = useState("");
    const [cashTicked, setCashTicked] = useState(false);
    const [failing, setFailing] = useState(false); // is the "failed" reason box open?
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);

    const needsCash = parcel.codAmount > 0;

    // Sends one status change. The server wants the code every time.
    const send = async (body, successText) => {
        setBusy(true);
        try {
            await updateParcelStatus(parcel._id, { ...body, code: code.trim() });
            onDone(successText);
        } catch (err) {
            onError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <article className="card">
            <div className="shipment__head">
                <h3>{parcel.customerName}</h3>
                <StatusBadge status={parcel.status} />
            </div>
            <p>
                <a href={`tel:${parcel.customerPhone}`}>{parcel.customerPhone}</a>
            </p>
            <p>{parcel.address}, {cityName(parcel.city)} {parcel.postalCode}</p>
            {needsCash && (
                <p className="notice notice--warning">Collect cash: <strong>{formatMoney(parcel.codAmount)}</strong></p>
            )}

            <QRScanner prefix="DL" label="Delivery code on the parcel" value={code} onChange={setCode} />

            {parcel.status === "assigned" && (
                <button
                    type="button"
                    className="btn btn--primary btn--block"
                    disabled={!code || busy}
                    onClick={() => send({ status: "out_for_delivery" }, "Marked out for delivery.")}
                >
                    Out for delivery
                </button>
            )}

            {parcel.status === "out_for_delivery" && !failing && (
                <>
                    {needsCash && (
                        <label className="check">
                            <input type="checkbox" checked={cashTicked} onChange={(event) => setCashTicked(event.target.checked)} />
                            I collected {formatMoney(parcel.codAmount)}
                        </label>
                    )}
                    <button
                        type="button"
                        className="btn btn--primary btn--block"
                        disabled={!code || busy || (needsCash && !cashTicked)}
                        onClick={() =>
                            send(
                                needsCash ? { status: "delivered", cashCollected: true } : { status: "delivered" },
                                "Marked as delivered."
                            )
                        }
                    >
                        Delivered
                    </button>
                    <button type="button" className="btn btn--danger btn--block" disabled={busy} onClick={() => setFailing(true)}>
                        Could not deliver
                    </button>
                </>
            )}

            {parcel.status === "out_for_delivery" && failing && (
                <>
                    <label className="field">
                        <span>Why could it not be delivered?</span>
                        <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Customer not at home" />
                    </label>
                    <button
                        type="button"
                        className="btn btn--danger btn--block"
                        disabled={!code || !reason.trim() || busy}
                        onClick={() => send({ status: "failed", failReason: reason.trim() }, "Marked as failed.")}
                    >
                        Confirm failed
                    </button>
                    <button type="button" className="btn btn--ghost btn--block" onClick={() => setFailing(false)}>
                        Back
                    </button>
                </>
            )}
        </article>
    );
}
