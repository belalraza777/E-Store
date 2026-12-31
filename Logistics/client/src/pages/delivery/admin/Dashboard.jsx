import Notice from "../../../components/Notice";
import StatCard from "../../../components/StatCard";
import useFetch from "../../../hooks/useFetch";
import { listDeliveryBoys, listParcels } from "../../../services/deliveryService";

// A quick look at the delivery boys and parcels.
export default function Dashboard() {
    const boysResult = useFetch(listDeliveryBoys);
    const parcelsResult = useFetch(() => listParcels({}));

    const boys = boysResult.data || [];
    const parcels = parcelsResult.data || [];
    const count = (status) => parcels.filter((parcel) => parcel.status === status).length;

    return (
        <div className="page">
            <h1>Delivery dashboard</h1>
            <Notice text={boysResult.error || parcelsResult.error} />

            <h2>Delivery boys</h2>
            <div className="stat-grid">
                <StatCard label="Delivery boys" value={boys.length} />
                <StatCard label="Active accounts" value={boys.filter((boy) => boy.isActive).length} tone="green" />
                <StatCard label="On duty now" value={boys.filter((boy) => boy.isOnDuty).length} tone="blue" />
            </div>

            <h2>Parcels</h2>
            <div className="stat-grid">
                <StatCard label="Assigned" value={count("assigned")} tone="blue" />
                <StatCard label="Out for delivery" value={count("out_for_delivery")} tone="amber" />
                <StatCard label="Delivered" value={count("delivered")} tone="green" />
                <StatCard label="Failed" value={count("failed")} tone="red" />
            </div>
        </div>
    );
}
