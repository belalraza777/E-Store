import cors from "cors";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./src/routes/authRoutes.js";
import logisticsRoutes from "./src/routes/logisticsRoutes.js";
import clientRoutes from "./src/routes/clientRoutes.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(
    "/webhooks",
    express.raw({
        type: "application/json",
        verify: (req, res, buffer) => {
            req.rawBody = buffer;
        },
    })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
    res.send("Welcome to the Courier System API");
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/auth", authRoutes);
app.use("/admin/clients", clientRoutes);
app.use(logisticsRoutes);

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.statusCode && err.statusCode < 500) {
        return res.status(err.statusCode).json({ message: err.message });
    }
    console.error(err);
    return res.status(err.statusCode || 500).json({
        message: err.statusCode ? err.message : "Internal server error",
    });
});

export default app;
