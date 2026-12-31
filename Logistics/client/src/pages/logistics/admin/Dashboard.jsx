import { useState } from "react";
import DataTable from "../../../components/DataTable";
import Notice from "../../../components/Notice";
import StatCard from "../../../components/StatCard";
import StatusBadge from "../../../components/StatusBadge";
import useFetch from "../../../hooks/useFetch";
import { formatTime } from "../../../lib/format";
import { listFailedMessages, listShipments, retryMessage } from "../../../services/shipmentService";

// Numbers for the whole operation, and the messages to clients that did not arrive.
export default function Dashboard() {
    const shipments = useFetch(() => listShipments({}));
    const failed = useFetch(listFailedMessages);
    const [message, setMessage] = useState({ type: "", text: "" });

    const all = shipments.data || [];
    const count = (...statuses) => all.filter((item) => statuses.includes(item.status)).length;

    const retry = async (id) => {
        try {
            await retryMessage(id);
            setMessage({ type: "success", text: "Message queued to send again." });
            failed.reload();
        } catch (err) {
            setMessage({ type: "error", text: err.message });
        }
    };

    return (
        <div className="page">
            <h1>Dashboard</h1>
            <Notice type={message.type || "error"} text={message.text || shipments.error} />

            <div className="stat-grid">
                <StatCard label="All shipments" value={all.length} />
                <StatCard label="Need a pickup boy" value={count("created")} tone="amber" />
                <StatCard label="On the way to warehouse" value={count("pickup_assigned", "picked_up")} tone="blue" />
                <StatCard label="At warehouse (to pack)" value={count("at_warehouse")} tone="purple" />
                <StatCard label="Packed (need delivery boy)" value={count("packed")} tone="purple" />
                <StatCard label="With delivery boys" value={count("delivery_assigned", "out_for_delivery")} tone="amber" />
                <StatCard label="Delivered" value={count("delivered")} tone="green" />
                <StatCard label="Failed deliveries" value={count("failed")} tone="red" />
            </div>

            <section className="card">
                <h2>Messages to clients that failed</h2>
                <p className="muted">These are retried automatically. Press Retry to try again now.</p>
                <Notice text={failed.error} />
                <DataTable
                    empty="No failed messages. Everything was delivered."
                    rows={failed.data || []}
                    columns={[
                        { key: "ref", label: "Shipment", render: (item) => item.shipment?.clientReference || "-" },
                        { key: "status", label: "Status in message", render: (item) => <StatusBadge status={item.payload?.status} /> },
                        { key: "attempts", label: "Tries" },
                        { key: "lastError", label: "Last error", render: (item) => item.lastError || "-" },
                        { key: "createdAt", label: "Created", render: (item) => formatTime(item.createdAt) },
                        {
                            key: "retry",
                            label: "",
                            render: (item) => (
                                <button type="button" className="btn btn--small" onClick={() => retry(item._id)}>
                                    Retry
                                </button>
                            ),
                        },
                    ]}
                />
            </section>
        </div>
    );
}
