import "dotenv/config";
import mongoose from "mongoose";
import OrderStatusLog from "../models/orderStatusLogModel.js";

const migrate = async () => {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
    await mongoose.connect(process.env.MONGO_URI);

    const details = mongoose.connection.collection("orderdetails");
    const cursor = details.find(
        { statusHistory: { $exists: true, $ne: [] } },
        { projection: { order: 1, statusHistory: 1 } }
    );
    let migrated = 0;

    for await (const detail of cursor) {
        if (!detail.order || !Array.isArray(detail.statusHistory)) continue;
        const operations = detail.statusHistory
            .filter((entry) => entry?.status)
            .map((entry, index) => ({
                updateOne: {
                    filter: { eventId: `legacy:${detail.order}:${index}` },
                    update: {
                        $setOnInsert: {
                            order: detail.order,
                            status: entry.status,
                            actor: "legacy",
                            at: entry.at ? new Date(entry.at) : new Date(),
                            eventId: `legacy:${detail.order}:${index}`,
                        },
                    },
                    upsert: true,
                },
            }));
        if (operations.length) {
            await OrderStatusLog.bulkWrite(operations, { ordered: false });
            migrated += operations.length;
        }
    }

    console.log(`Migrated ${migrated} legacy order status entries.`);
};

migrate()
    .catch((error) => {
        console.error("Order status log migration failed:", error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
