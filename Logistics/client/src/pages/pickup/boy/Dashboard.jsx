import BoyHome from "../../../components/BoyHome";
import { getPickupMe, listMyPickups, setPickupDuty } from "../../../services/pickupService";

export default function Dashboard() {
    return (
        <BoyHome
            getMe={getPickupMe}
            setDuty={setPickupDuty}
            listWork={listMyPickups}
            workName="pickups"
            workPath="/pickup/boy/pickups"
            openStatuses={["assigned"]}
        />
    );
}
