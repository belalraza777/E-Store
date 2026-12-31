import { useState } from "react";
import DataTable from "../../../components/DataTable";
import Notice from "../../../components/Notice";
import StatusBadge from "../../../components/StatusBadge";
import useFetch from "../../../hooks/useFetch";
import { cityName, formatMoney, formatTime, humanize } from "../../../lib/format";
import { PARCEL_STATUSES } from "../../../lib/statuses";
import { listParcels } from "../../../services/deliveryService";

// Every parcel in the Delivery service. The delivery code is never shown here.
export default function Parcels() {
    const [draft, setDraft] = useState({ status: "", city: "" });
    const [filters, setFilters] = useState(draft);

    const params = {};
    if (filters.status) params.status = filters.status;
    if (filters.city.trim()) params.city = filters.city.trim();

    const { data, loading, error, reload } = useFetch(() => listParcels(params), JSON.stringify(params));

    return (
        <div className="page">
            <h1>Parcels</h1>
            <Notice text={error} />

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
                        {PARCEL_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {humanize(status)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="field">
                    <span>City</span>
                    <input value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
                </label>
                <button type="submit" className="btn btn--primary">Search</button>
                <button type="button" className="btn btn--ghost" onClick={reload}>Refresh</button>
            </form>

            <section className="card">
                {loading && !data ? (
                    <p className="empty">Loading...</p>
                ) : (
                    <DataTable
                        rows={data || []}
                        empty="No parcels match these filters."
                        columns={[
                            { key: "orderId", label: "Reference" },
                            {
                                key: "customer",
                                label: "Customer",
                                render: (parcel) => `${parcel.customerName} · ${parcel.customerPhone}`,
                            },
                            {
                                key: "address",
                                label: "Address",
                                render: (parcel) => `${parcel.address}, ${cityName(parcel.city)} ${parcel.postalCode}`,
                            },
                            {
                                key: "codAmount",
                                label: "Cash",
                                render: (parcel) =>
                                    parcel.codAmount > 0
                                        ? `${formatMoney(parcel.codAmount)}${parcel.codCollected ? " (collected)" : ""}`
                                        : "-",
                            },
                            { key: "status", label: "Status", render: (parcel) => <StatusBadge status={parcel.status} /> },
                            {
                                key: "boy",
                                label: "Delivery boy",
                                render: (parcel) =>
                                    parcel.deliveryBoy ? `${parcel.deliveryBoy.name} · ${parcel.deliveryBoy.phone}` : "-",
                            },
                            { key: "failReason", label: "Failure", render: (parcel) => parcel.failReason || "-" },
                            { key: "createdAt", label: "Created", render: (parcel) => formatTime(parcel.createdAt) },
                        ]}
                    />
                )}
            </section>
        </div>
    );
}
