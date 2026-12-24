import axios from "axios";

//Send parcel to delivery system and return the delivery boy name
export const sendToDelivery = async (parcel, deliveryBoyId) => {
    if (!process.env.DELIVERY_URL) {
        return null;
    }

    try {
        const response = await axios.post(
            `${process.env.DELIVERY_URL}/parcels`,
            {
                orderId: parcel.orderId,
                customerName: parcel?.customerName,
                customerPhone: parcel?.customerPhone,
                address: parcel.address,
                city: parcel.city,
                postalCode: parcel.postalCode,
                codAmount: parcel.codAmount,
                deliveryBoyId,
            },
            { headers: { "x-api-key": process.env.DELIVERY_API_KEY } }
        );

        return response.data;
    } catch (error) {
        throw new Error(error.response?.data?.message || error.message);
    }
};

export const retryDelivery = async (orderId, deliveryBoyId) => {
    if (!process.env.DELIVERY_URL) {
        throw new Error("Delivery service is unavailable");
    }

    try {
        const response = await axios.post(
            `${process.env.DELIVERY_URL}/parcels/${encodeURIComponent(orderId)}/retry`,
            { deliveryBoyId },
            { headers: { "x-api-key": process.env.DELIVERY_API_KEY } }
        );
        return response.data;
    } catch (error) {
        throw new Error(error.response?.data?.message || error.message);
    }
};
