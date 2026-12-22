import { DateTime } from "luxon";
import Order from "../models/orderModel.js";
import Product from "../models/productModel.js";
import { serializeOrder } from "./orderService.js";

// Admin dashboard: order numbers, revenue, recent orders and low stock.
// Periods (today / month / year) follow Indian time.

const TIME_ZONE = "Asia/Kolkata";
const PENDING_STATUSES = ["placed", "shipped"]; // open orders
const LOW_STOCK_LIMIT = 10;

const ITEM_POPULATE = {
    path: "detail",
    populate: { path: "items.product", select: "title slug price discount" },
};

// Start and end of this period, and of the one before it.
// Example: "month" in March -> current = Mar 1 to Apr 1, previous = Feb 1 to Mar 1
const getPeriodRanges = (period) => {
    const unit = period === "today" ? "day" : period; // Luxon calls "today" a "day"

    const start = DateTime.now().setZone(TIME_ZONE).startOf(unit);
    const end = start.plus({ [unit]: 1 });
    const previousStart = start.minus({ [unit]: 1 });

    return {
        current: { start: start.toJSDate(), end: end.toJSDate() },
        previous: { start: previousStart.toJSDate(), end: start.toJSDate() },
    };
};

// Count orders and add up revenue for one date range
const getOrderSummary = async ({ start, end }) => {
    const [summary = {}] = await Order.aggregate([
        { $match: { createdAt: { $gte: start, $lt: end } } },
        {
            $group: {
                _id: null,
                orders: { $sum: 1 },
                pendingOrders: {
                    $sum: { $cond: [{ $in: ["$orderStatus", PENDING_STATUSES] }, 1, 0] },
                },
                // Revenue = paid orders that are not cancelled
                revenue: {
                    $sum: {
                        $cond: [
                            {
                                $and: [
                                    { $eq: ["$paymentStatus", "paid"] },
                                    { $ne: ["$orderStatus", "cancelled"] },

                                ],
                            },
                            "$totalAmount",
                            0,
                        ],
                    },
                },
            },
        },
    ]);

    // No orders in the range -> zeros
    return {
        orders: summary.orders || 0,
        pendingOrders: summary.pendingOrders || 0,
        revenue: summary.revenue || 0,
    };
};

export const getDashboardLogic = async (requestedPeriod = "month") => {
    // Check the period
    const period = requestedPeriod || "month";
    if (!["today", "month", "year"].includes(period)) {
        const error = new Error("Period must be today, month, or year");
        error.statusCode = 400;
        throw error;
    }

    const { current, previous } = getPeriodRanges(period);

    // Load everything together
    const [
        currentSummary,
        previousSummary,
        pendingOrders,
        totalProducts,
        lowStockProductsCount,
        recentOrders,
        lowStockProducts,
    ] = await Promise.all([
        getOrderSummary(current),
        getOrderSummary(previous),
        Order.countDocuments({ orderStatus: { $in: PENDING_STATUSES } }),
        Product.countDocuments(),
        Product.countDocuments({ stock: { $lt: LOW_STOCK_LIMIT } }),
        Order.find({ createdAt: { $gte: current.start, $lt: current.end } })
            .populate(ITEM_POPULATE)
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .limit(5),
        Product.find({ stock: { $lt: LOW_STOCK_LIMIT } })
            .select("title slug category stock images")
            .sort({ stock: 1, createdAt: -1 })
            .limit(5)
            .lean(),
    ]);

    // Revenue growth in %. If last period had no revenue, show 0.
    let revenueGrowth = 0;
    if (previousSummary.revenue > 0) {
        revenueGrowth =
            ((currentSummary.revenue - previousSummary.revenue) / previousSummary.revenue) * 100;
    }

    return {
        period,
        stats: {
            orders: currentSummary.orders,
            revenue: currentSummary.revenue,
            periodPendingOrders: currentSummary.pendingOrders, // open orders of this period
            pendingOrders, // all open orders now
            totalProducts,
            lowStockProducts: lowStockProductsCount,
            revenueGrowth,
        },
        recentOrders: recentOrders.map(serializeOrder),
        lowStockProducts,
    };
};