import BoyHome from "../../../components/BoyHome";
import { getDeliveryMe, listMyParcels, setDeliveryDuty } from "../../../services/deliveryService";

export default function Dashboard() {
    return (
        <BoyHome
            getMe={getDeliveryMe}
            setDuty={setDeliveryDuty}
            listWork={listMyParcels}
            workName="deliveries"
            workPath="/delivery/boy/deliveries"
            openStatuses={["assigned", "out_for_delivery"]}
        />
    );
}
