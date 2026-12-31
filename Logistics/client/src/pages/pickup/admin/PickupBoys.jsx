import BoysManager from "../../../components/BoysManager";
import { createPickupBoy, listPickupBoys, updatePickupBoy } from "../../../services/pickupService";

export default function PickupBoys() {
    return (
        <BoysManager
            title="Pickup boys"
            listBoys={listPickupBoys}
            createBoy={createPickupBoy}
            updateBoy={updatePickupBoy}
            openKey="openPickups"
            openLabel="Open pickups"
        />
    );
}
