import cors from "cors";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./src/routes/authRoutes.js";
import deliveryBoyRoutes from "./src/routes/deliveryBoyRoutes.js";
import parcelRoutes from "./src/routes/parcelRoutes.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.use(authRoutes);
app.use(deliveryBoyRoutes);
app.use(parcelRoutes);

app.get("/", (req, res) => res.json({ message: "Delivery system API is running" }));

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error?.name === "ValidationError" || error?.name === "CastError") {
        return res.status(400).json({ message: error.message });
    }
    if (error?.code === 11000) {
        return res.status(409).json({ message: "Record already exists" });
    }
    console.error(error);
    return res.status(error.statusCode || 500).json({
        message: error.statusCode ? error.message : "Internal server error",
    });
});

export default app;
