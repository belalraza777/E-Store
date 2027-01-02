import { useState } from "react";
import useFetch from "../../../hooks/useFetch";
import { cityName } from "../../../lib/format";
import { getAvailableBoys } from "../../../services/shipmentService";

// Pick an available boy from the right city and assign him to a shipment.
// The boys are loaded only when the panel is opened, so a long list
// of shipments does not call the Pickup and Delivery servers many times.
//
//   kind      "pickup" or "delivery"
//   city      pickup uses the sender's city, delivery uses the receiver's city
//   onAssign  function(boyId) that does the assignment; parent shows the result
export default function AssignBoy({ kind, city, buttonText, onAssign }) {
    const [open, setOpen] = useState(false);

    if (!open) {
        return (
            <button type="button" className="btn btn--small" onClick={() => setOpen(true)}>
                {buttonText}
            </button>
        );
    }
    return <AssignPanel kind={kind} city={city} onAssign={onAssign} onClose={() => setOpen(false)} />;
}

function AssignPanel({ kind, city, onAssign, onClose }) {
    const { data: boys, loading, error } = useFetch(() => getAvailableBoys(kind, city), `${kind}|${city}`);
    const [boyId, setBoyId] = useState("");
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");

    const handleAssign = async () => {
        setBusy(true);
        setProblem("");
        try {
            await onAssign(boyId);
            onClose();
        } catch (err) {
            setProblem(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="assign">
            {loading && <p className="muted">Loading available people...</p>}
            {error && <p className="notice notice--error">{error}</p>}
            {boys && boys.length === 0 && (
                <p className="muted">No {kind} boy is on duty in {cityName(city)}.</p>
            )}
            {boys && boys.length > 0 && (
                <label className="field">
                    <span>Available {kind} boys in {cityName(city)}</span>
                    <select value={boyId} onChange={(event) => setBoyId(event.target.value)}>
                        <option value="">Choose a person</option>
                        {boys.map((boy) => (
                            <option key={boy.id} value={boy.id}>
                                {boy.name} · {boy.phone} · {boy.openPickups ?? boy.openParcels ?? 0} open
                            </option>
                        ))}
                    </select>
                </label>
            )}
            {problem && <p className="notice notice--error">{problem}</p>}
            <div className="row-actions">
                <button type="button" className="btn btn--small btn--primary" disabled={!boyId || busy} onClick={handleAssign}>
                    {busy ? "Assigning..." : "Assign"}
                </button>
                <button type="button" className="btn btn--small btn--ghost" onClick={onClose}>
                    Cancel
                </button>
            </div>
        </div>
    );
}
