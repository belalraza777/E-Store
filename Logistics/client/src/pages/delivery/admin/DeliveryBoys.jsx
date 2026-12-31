import BoysManager from "../../../components/BoysManager";
import { createDeliveryBoy, listDeliveryBoys, updateDeliveryBoy } from "../../../services/deliveryService";

export default function DeliveryBoys() {
    return (
        <BoysManager
            title="Delivery boys"
            listBoys={listDeliveryBoys}
            createBoy={createDeliveryBoy}
            updateBoy={updateDeliveryBoy}
            openKey="openParcels"
            openLabel="Open parcels"
        />
    );
}
