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

app.get("/", (req, res) => {
    res.json({ message: "Delivery system API is running" });
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/auth", authRoutes);
app.use(deliveryBoyRoutes);
app.use(parcelRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    if (error?.code === 11000) {
        return res.status(409).json({ message: "A record with that value already exists" });
    }

    if (error?.name === "ValidationError" || error?.name === "CastError" || error?.status === 400) {
        return res.status(400).json({ message: error.message });
    }

    console.error(error);
    return res.status(500).json({ message: "Internal server error" });
});

export default app;
