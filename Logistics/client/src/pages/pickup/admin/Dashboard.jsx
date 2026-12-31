import Notice from "../../../components/Notice";
import StatCard from "../../../components/StatCard";
import useFetch from "../../../hooks/useFetch";
import { listPickupBoys } from "../../../services/pickupService";

// A quick look at the pickup boys.
export default function Dashboard() {
    const { data, error } = useFetch(listPickupBoys);
    const boys = data || [];

    const openPickups = boys.reduce((sum, boy) => sum + (boy.openPickups || 0), 0);

    return (
        <div className="page">
            <h1>Pickup dashboard</h1>
            <Notice text={error} />
            <div className="stat-grid">
                <StatCard label="Pickup boys" value={boys.length} />
                <StatCard label="Active accounts" value={boys.filter((boy) => boy.isActive).length} tone="green" />
                <StatCard label="On duty now" value={boys.filter((boy) => boy.isOnDuty).length} tone="blue" />
                <StatCard label="Open pickups" value={openPickups} tone="amber" hint="Not collected yet" />
            </div>
        </div>
    );
}
