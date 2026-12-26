import dotenv from "dotenv";
dotenv.config();

export const getShippingFee = () => {
    const value = process.env.SHIPPING_FEE ?? "30";
    if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
        throw new Error("SHIPPING_FEE must be a non-negative amount with up to two decimal places");
    }

    return Number(value);
};
