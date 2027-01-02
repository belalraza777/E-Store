import { useState } from "react";
import StatusBadge from "../../../components/StatusBadge";
import { cityName, formatMoney, formatTime, humanize } from "../../../lib/format";
import { assignDelivery, assignPickup, packShipment } from "../../../services/shipmentService";
import AssignBoy from "./AssignBoy";

// One shipment with everything staff need, and the buttons that fit its status.
//   onChanged(text)           reload the list and show a success message
//   onError(text)             show an error message
//   onShowLabel(code, title)  open the QR label pop-up
export default function ShipmentCard({ shipment, onChanged, onError, onShowLabel }) {
    const [busy, setBusy] = useState(false);
    const { status, sender, receiver } = shipment;

    // Pack the shipment (or just fetch the delivery code again if it is already packed)
    const packAndShowLabel = async () => {
        setBusy(true);
        try {
            const result = await packShipment(shipment._id);
            onShowLabel(result.deliveryCode, "Delivery label");
            onChanged(status === "at_warehouse" ? "Packed. Print the delivery label." : "");
        } catch (err) {
            onError(err.message);
        } finally {
            setBusy(false);
        }
    };

    // The assign buttons call the server, then tell the page to reload
    const pickupAssigner = async (boyId) => {
        await assignPickup(shipment._id, boyId);
        onChanged("Pickup boy assigned.");
    };
    const deliveryAssigner = async (boyId) => {
        await assignDelivery(shipment._id, boyId);
        onChanged("Delivery boy assigned.");
    };

    const canAssignPickup = ["created", "pickup_assigned"].includes(status);
    const canAssignDelivery = ["packed", "delivery_assigned", "failed"].includes(status);

    return (
        <article className="card shipment">
            <div className="shipment__head">
                <h3>{shipment.clientReference}</h3>
                <StatusBadge status={status} />
            </div>

            <div className="shipment__grid">
                <div>
                    <p className="muted">Pickup from</p>
                    <p>{sender.name} · {sender.phone}</p>
                    <p>{sender.address}, {cityName(sender.city)} {sender.postalCode}</p>
                </div>
                <div>
                    <p className="muted">Deliver to</p>
                    <p>{receiver.name} · {receiver.phone}</p>
                    <p>{receiver.address}, {cityName(receiver.city)} {receiver.postalCode}</p>
                </div>
            </div>

            <p>
                Cash to collect: <strong>{formatMoney(shipment.codAmount)}</strong>
                {shipment.codCollected && <span className="badge badge--green">Collected</span>}
            </p>
            <p className="muted">
                Pickup code: {shipment.pickupCode}
                {shipment.pickupBoyName && <> · Pickup boy: {shipment.pickupBoyName}</>}
            </p>
            <p className="muted">
                Delivery code: {shipment.deliveryCode}
                {shipment.deliveryBoyName && (
                    <> · Delivery boy: {shipment.deliveryBoyName}{shipment.deliveryBoyPhone ? ` · ${shipment.deliveryBoyPhone}` : ""}</>
                )}
            </p>
            {shipment.failReason && <p className="notice notice--error">Delivery failed: {shipment.failReason}</p>}

            <details>
                <summary>Timeline</summary>
                <ol className="timeline">
                    {(shipment.statusHistory || []).map((event, index) => (
                        <li key={index}>
                            {humanize(event.status)} · {formatTime(event.at)}
                        </li>
                    ))}
                </ol>
            </details>

            <div className="shipment__actions">
                {canAssignPickup && (
                    <>
                        <AssignBoy
                            kind="pickup"
                            city={sender.city}
                            buttonText={status === "created" ? "Assign pickup boy" : "Change pickup boy"}
                            onAssign={pickupAssigner}
                        />
                        <button
                            type="button"
                            className="btn btn--small btn--ghost"
                            onClick={() => onShowLabel(shipment.pickupCode, "Pickup label")}
                        >
                            Show pickup label
                        </button>
                    </>
                )}

                {status === "at_warehouse" && (
                    <button type="button" className="btn btn--small btn--primary" disabled={busy} onClick={packAndShowLabel}>
                        Pack and print delivery label
                    </button>
                )}

                {canAssignDelivery && (
                    <>
                        <AssignBoy
                            kind="delivery"
                            city={receiver.city}
                            buttonText={status === "packed" ? "Assign delivery boy" : "Change delivery boy"}
                            onAssign={deliveryAssigner}
                        />
                        <button type="button" className="btn btn--small btn--ghost" disabled={busy} onClick={packAndShowLabel}>
                            Print delivery label
                        </button>
                    </>
                )}
            </div>
        </article>
    );
}
